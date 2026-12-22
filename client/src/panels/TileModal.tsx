import {
  LOCKUP_FEE,
  START_SALARY,
  getPlayer,
  getTile,
  isOwnable,
  tradeTileBlocker,
  type OwnableTile,
  type PublicGameState,
  type Tile,
  type Translator,
} from '@lanternport/shared';
import { Tag } from 'lucide-react';
import { Picture } from '../art/Picture.tsx';
import { Button } from '../ui/Button.tsx';
import { LandActions } from './LandActions.tsx';
import { Deed } from '../ui/Deed.tsx';
import { Modal } from '../ui/Modal.tsx';
import { TokenDisc } from '../ui/TokenDisc.tsx';
import { PLAYER_HEX } from '../ui/theme.ts';
import { useT } from '../lib/language.ts';

function explain(tile: Tile, game: PublicGameState, t: Translator): string {
  switch (tile.kind) {
    case 'start':
      return t('aboutStart', { amount: { money: START_SALARY } });
    case 'lockup':
      return t('aboutLockup', { amount: { money: LOCKUP_FEE } });
    case 'jackpot':
      return game.rules.jackpot
        ? t('aboutJackpot', { amount: { money: game.bank.jackpot } })
        : t('aboutSquare');
    case 'goToLockup':
      return t('aboutWatch');
    case 'tax':
      return t('aboutTax', { amount: { money: tile.amount } });
    case 'card':
      return t(tile.deck === 'tide' ? 'aboutTide' : 'aboutTown');
    default:
      return '';
  }
}

interface Props {
  index: number;
  game: PublicGameState;
  /** `null` for someone who watches. */
  playerId: string | null;
  onOffer: (tile: OwnableTile) => void;
  onClose: () => void;
}

export function TileModal({ index, game, playerId, onOffer, onClose }: Props) {
  const t = useT();
  const tile = getTile(game, index);
  if (!isOwnable(tile)) {
    return (
      <Modal title={t.tile(index)} onClose={onClose}>
        <Picture edition={game.rules.edition} index={index} className="mb-4 h-24 w-full" />
        <p className="text-lg">{explain(tile, game, t)}</p>
      </Modal>
    );
  }
  const { ownerId, mortgaged } = game.properties[index]!;
  const owner = ownerId ? getPlayer(game, ownerId) : null;
  const me = playerId ? getPlayer(game, playerId) : null;
  const canOffer = owner !== null && me !== null && owner.id !== me.id && !me.bankrupt && game.status === 'active';
  const isMine = me !== null && owner?.id === me.id && game.status === 'active';
  const blocker = canOffer ? tradeTileBlocker(game, owner.id, index) : null;
  return (
    <Modal title={t.tile(index)} onClose={onClose}>
      {owner ? (
        <p
          className="mb-3 flex items-center gap-3 rounded-xl px-3 py-2 font-semibold text-ink"
          style={{ backgroundColor: PLAYER_HEX[owner.color] }}
        >
          <TokenDisc color={owner.color} token={owner.token} className="size-9" />
          {t(mortgaged ? 'ownedMortgaged' : 'ownedBy', { player: owner.name })}
        </p>
      ) : (
        <p className="mb-3 rounded-xl bg-black/25 px-3 py-2 font-semibold">{t('notOwned')}</p>
      )}
      <Deed tile={tile} game={game} />
      {isMine && <LandActions tile={tile} game={game} playerId={me.id} />}
      {canOffer && (
        <div className="mt-4 text-center">
          <Button tone="primary" size="lg" className="w-full" disabled={blocker !== null} onClick={() => onOffer(tile)}>
            <Tag size={18} aria-hidden />
            {t('makeOffer')}
          </Button>
          {blocker && <p className="mt-1.5 text-sm text-mist">{t.message(blocker)}</p>}
        </div>
      )}
    </Modal>
  );
}
