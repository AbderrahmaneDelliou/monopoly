import {
  getPlayer,
  landValue,
  isEmptySide,
  tilesOwnedBy,
  tradeBlocker,
  tradeTileBlocker,
  type Message,
  type OwnableTile,
  type PublicGameState,
  type TradeOffer,
  type TradeSide,
} from '@lanternport/shared';
import { useState } from 'react';
import { tileColor } from '../board/tiles.ts';
import { spotlight } from '../lib/spotlight.ts';
import { act } from '../lib/client.ts';
import { Button } from '../ui/Button.tsx';
import { Modal } from '../ui/Modal.tsx';
import { TradeCheck } from '../ui/TradeCheck.tsx';
import { TokenDisc } from '../ui/TokenDisc.tsx';
import { useT } from '../lib/language.ts';

const EMPTY: TradeSide = { cash: 0, tiles: [], releasePasses: 0 };

interface Props {
  game: PublicGameState;
  playerId: string;
  /** Set when answering an offer with a different one. */
  counterTo: TradeOffer | null;
  /** Set when the offer is about buying this land from its owner. */
  wanted?: OwnableTile;
  onClose: () => void;
}

export function TradeModal({ game, playerId, counterTo, wanted, onClose }: Props) {
  const t = useT();
  const partners = game.players.filter((player) => player.id !== playerId && !player.bankrupt);
  const [partnerId, setPartnerId] = useState(
    counterTo?.fromId ?? (wanted && game.properties[wanted.index]?.ownerId) ?? partners[0]?.id ?? '',
  );
  const [give, setGive] = useState(
    counterTo?.receive ?? (wanted ? { ...EMPTY, cash: Math.min(landValue(game, wanted), getPlayer(game, playerId).cash) } : EMPTY),
  );
  const [receive, setReceive] = useState(counterTo?.give ?? (wanted ? { ...EMPTY, tiles: [wanted.index] } : EMPTY));
  const [pending, setPending] = useState(false);

  const partner = partners.find((player) => player.id === partnerId);
  if (!partner) {
    return (
      <Modal title={t('trade')} onClose={onClose}>
        <p>{t('partnerGone')}</p>
      </Modal>
    );
  }

  const problem =
    isEmptySide(give) && isEmptySide(receive)
      ? ({ key: 'pickSwap' } satisfies Message)
      : tradeBlocker(game, { fromId: playerId, toId: partnerId, give, receive });

  const send = async () => {
    setPending(true);
    const sent = await act(
      counterTo
        ? { type: 'counterTrade', tradeId: counterTo.id, give, receive }
        : { type: 'proposeTrade', toId: partnerId, give, receive },
    );
    setPending(false);
    if (sent) onClose();
  };

  return (
    <Modal title={counterTo ? t('counterTo', { player: partner.name }) : t('offerTrade')} wide onClose={onClose}>
      {!counterTo && (
        <div role="group" aria-label={t('chooseTradePartner')} className="mb-4 flex flex-wrap gap-2">
          {partners.map((player) => (
            <button
              key={player.id}
              type="button"
              aria-pressed={player.id === partnerId}
              onClick={() => {
                setPartnerId(player.id);
                setReceive(EMPTY);
              }}
              className="flex cursor-pointer items-center gap-2 rounded-full bg-black/25 py-1 pe-4 ps-1 font-semibold aria-pressed:bg-paper aria-pressed:text-ink"
            >
              <TokenDisc color={player.color} token={player.token} className="size-8" />
              {player.name}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <SideEditor title={t('youGive')} game={game} ownerId={playerId} side={give} onChange={setGive} />
        <SideEditor title={t('playerGives', { player: partner.name })} game={game} ownerId={partnerId} side={receive} onChange={setReceive} />
      </div>
      {!(isEmptySide(give) && isEmptySide(receive)) && (
        <TradeCheck game={game} trade={{ fromId: playerId, toId: partnerId, give, receive }} playerId={playerId} className="mt-4" />
      )}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        {problem && <p className="text-sm text-mist">{t.message(problem)}</p>}
        <Button tone="primary" disabled={pending || problem !== null} onClick={send}>
          {t('sendOffer')}
        </Button>
      </div>
    </Modal>
  );
}

interface EditorProps {
  title: string;
  game: PublicGameState;
  ownerId: string;
  side: TradeSide;
  onChange: (side: TradeSide) => void;
}

function SideEditor({ title, game, ownerId, side, onChange }: EditorProps) {
  const t = useT();
  const owner = getPlayer(game, ownerId);
  const tiles = tilesOwnedBy(game, ownerId);

  const toggle = (index: number) =>
    onChange({
      ...side,
      tiles: side.tiles.includes(index)
        ? side.tiles.filter((other) => other !== index)
        : [...side.tiles, index],
    });

  return (
    <section className="rounded-xl bg-black/25 p-4">
      <h3 className="font-display text-lg font-bold">{title}</h3>
      <label className="mt-2 flex items-center justify-between gap-3">
        <span>
          {t('cash')} <span className="text-sm text-mist tabular-nums">{t('ofAmount', { amount: { money: owner.cash } })}</span>
        </span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={owner.cash}
          step={10}
          value={side.cash || ''}
          placeholder="0"
          onChange={(event) =>
            onChange({ ...side, cash: Math.max(0, Math.floor(Number(event.target.value)) || 0) })
          }
          className="h-10 w-28 rounded-lg px-3 text-end font-semibold tabular-nums"
        />
      </label>
      {owner.releasePasses.length > 0 && (
        <label className="mt-2 flex cursor-pointer items-center justify-between gap-3">
          {t('releasePass')}
          <input
            type="checkbox"
            checked={side.releasePasses > 0}
            onChange={(event) => onChange({ ...side, releasePasses: event.target.checked ? 1 : 0 })}
            className="size-5 accent-lamp"
          />
        </label>
      )}
      <ul className="mt-3 max-h-60 space-y-1 overflow-y-auto">
        {tiles.length === 0 && <li className="text-sm text-mist">{t('noProperties')}</li>}
        {tiles.map((tile) => {
          const blocker = tradeTileBlocker(game, ownerId, tile.index);
          const { mortgaged } = game.properties[tile.index]!;
          return (
            <li key={tile.index}>
              <label
                {...spotlight(tile.index)}
                title={blocker ? t.message(blocker) : undefined}
                className={`flex items-center gap-2.5 rounded-lg bg-paper py-1.5 pe-3 ps-1.5 text-ink ${blocker ? 'opacity-40' : 'cursor-pointer'}`}
              >
                <span aria-hidden className="h-7 w-3 rounded-sm" style={{ backgroundColor: tileColor(tile) }} />
                <span className="flex-1 leading-tight font-medium">
                  {t.tile(tile.index)}
                  {mortgaged && <span className="text-sm text-ink/65"> {t('mortgaged')}</span>}
                </span>
                <input
                  type="checkbox"
                  disabled={blocker !== null}
                  checked={side.tiles.includes(tile.index)}
                  onChange={() => toggle(tile.index)}
                  className="size-5 accent-ink"
                />
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
