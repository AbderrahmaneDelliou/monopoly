import {
  LOCKUP_FEE,
  MAX_LOCKUP_TURNS,
  actingPlayerId,
  getPlayer,
  getTile,
  isOwnable,
  type GameAction,
  type PublicGameState,
  type Translator,
} from '@lanternport/shared';
import { useState } from 'react';
import { act } from '../lib/client.ts';
import { shakeDice, stopShaking } from '../lib/playback.ts';
import { useStore } from '../lib/store.ts';
import { turnAlertStore } from '../lib/turnAlert.ts';
import { Button } from '../ui/Button.tsx';
import { Modal } from '../ui/Modal.tsx';
import { Countdown } from './Countdown.tsx';
import { useT } from '../lib/language.ts';

interface Props {
  game: PublicGameState;
  playerId: string | null;
  busy: boolean;
  onManage: () => void;
  onOpenTile: (index: number) => void;
}

/** What is happening now, and the buttons for whoever has to act. */
export function ActionPanel({ game, playerId, busy, onManage, onOpenTile }: Props) {
  const t = useT();
  const flashing = useStore(turnAlertStore, (state) => state.flashing);
  const actingId = actingPlayerId(game);
  if (!actingId) return null;
  const acting = getPlayer(game, actingId);
  const isMine = actingId === playerId;

  return (
    <div className="flex w-full flex-col items-center gap-[2.2cqmin] text-center">
      <div className="flex items-center gap-2">
        <h2 className={`rounded-xl font-display text-[clamp(1.05rem,3.6cqmin,2rem)] leading-tight font-extrabold text-balance ${isMine && flashing ? 'turn-banner' : ''}`}>
          {isMine ? t('yourTurn') : t('playersTurn', { player: acting.name })}
        </h2>
        {!busy && <Countdown deadline={game.turn.deadline} />}
      </div>
      {/* Keeps its height while dice and tokens move, so nothing jumps. */}
      <div className="flex min-h-22 flex-col items-center justify-start gap-2">
        {!busy &&
          (isMine ? (
            <OwnActions game={game} playerId={actingId} onManage={onManage} onOpenTile={onOpenTile} />
          ) : (
            <p className="text-mist">{describeWait(game, t)}</p>
          ))}
      </div>
    </div>
  );
}

function describeWait(game: PublicGameState, t: Translator): string {
  const { phase, playerId } = game.turn;
  switch (phase.type) {
    case 'awaitingRoll':
      return getPlayer(game, playerId).lockupTurns === null ? t('waitRoll') : t('waitLockup');
    case 'awaitingPurchase':
      return t('waitPurchase', { tile: { tile: phase.tileIndex } });
    case 'awaitingDebt':
      return t('waitDebt', { amount: { money: game.debts[0]?.amount ?? 0 } });
    default:
      return t('waitEnd');
  }
}

function OwnActions({ game, playerId, onManage, onOpenTile }: Omit<Props, 'busy' | 'playerId'> & { playerId: string }) {
  const t = useT();
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const player = getPlayer(game, playerId);
  const { phase, doublesCount } = game.turn;

  const send = async (action: GameAction) => {
    setPending(true);
    if (action.type === 'roll') shakeDice();
    const accepted = await act(action);
    if (!accepted) stopShaking();
    setPending(false);
  };

  switch (phase.type) {
    case 'awaitingRoll':
      if (player.lockupTurns !== null) {
        return (
          <>
            <div className="flex flex-wrap justify-center gap-2">
              <Button tone="primary" disabled={pending} onClick={() => send({ type: 'roll' })}>
                {t('rollForDouble')}
              </Button>
              <Button disabled={pending || player.cash < LOCKUP_FEE} onClick={() => send({ type: 'payLockupFee' })}>
                {t('pay', { amount: { money: LOCKUP_FEE } })}
              </Button>
              {player.releasePasses.length > 0 && (
                <Button disabled={pending} onClick={() => send({ type: 'useReleasePass' })}>
                  {t('usePass')}
                </Button>
              )}
            </div>
            <p className="text-sm text-mist">{t('attempt', { count: player.lockupTurns + 1, max: MAX_LOCKUP_TURNS })}</p>
          </>
        );
      }
      return (
        <>
          <Button tone="primary" size="lg" disabled={pending} onClick={() => send({ type: 'roll' })}>
            {doublesCount > 0 ? t('rollAgain') : t('rollDice')}
          </Button>
          {doublesCount > 0 && <p className="text-sm text-mist">{t('rolledDouble')}</p>}
        </>
      );

    case 'awaitingPurchase': {
      const tile = getTile(game, phase.tileIndex);
      if (!isOwnable(tile)) return null;
      const short = tile.price - player.cash;
      return (
        <>
          <button
            type="button"
            onClick={() => onOpenTile(tile.index)}
            className="cursor-pointer font-semibold underline decoration-lamp decoration-2 underline-offset-4"
          >
            {t.tile(tile.index)}
          </button>
          <div className="flex flex-wrap justify-center gap-2">
            <Button tone="primary" disabled={pending || short > 0} onClick={() => send({ type: 'buy' })}>
              {t('buyFor', { amount: { money: tile.price } })}
            </Button>
            <Button disabled={pending} onClick={() => send({ type: 'decline' })}>
              {game.rules.auctions ? t('sendToAuction') : t('skip')}
            </Button>
          </div>
          {short > 0 && (
            <button type="button" onClick={onManage} className="cursor-pointer text-sm text-lamp underline">
              {t('shortBy', { amount: { money: short } })}
            </button>
          )}
        </>
      );
    }

    case 'awaitingDebt': {
      const debt = game.debts[0];
      if (!debt) return null;
      const short = debt.amount - player.cash;
      const creditor = debt.creditorId && getPlayer(game, debt.creditorId).name;
      const terms = { amount: { money: debt.amount }, reason: debt.reason };
      return (
        <>
          <p>
            {creditor ? t('youOwe', { ...terms, other: creditor }) : t('youOweBank', terms)}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button tone="primary" disabled={pending || short > 0} onClick={() => send({ type: 'settleDebt' })}>
              {t('pay', { amount: { money: debt.amount } })}
            </Button>
            <Button onClick={onManage}>{t('raiseCash')}</Button>
            <Button tone="ghost" onClick={() => setConfirming(true)}>
              {t('giveUp')}
            </Button>
          </div>
          {short > 0 && <p className="text-sm text-alarm">{t('stillNeed', { amount: { money: short } })}</p>}
          {confirming && (
            <Modal title={t('bankruptTitle')} onClose={() => setConfirming(false)}>
              <p>
                {creditor ? t('bankruptTo', { other: creditor }) : t('bankruptBank')} {t('bankruptHint')}
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button onClick={() => setConfirming(false)}>{t('keepPlaying')}</Button>
                <Button tone="danger" onClick={() => send({ type: 'declareBankruptcy' })}>
                  {t('declareBankruptcy')}
                </Button>
              </div>
            </Modal>
          )}
        </>
      );
    }

    case 'awaitingEndTurn':
      return (
        <Button tone="primary" size="lg" disabled={pending} onClick={() => send({ type: 'endTurn' })}>
          {t('endTurn')}
        </Button>
      );
    default:
      return null;
  }
}
