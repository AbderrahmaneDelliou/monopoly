import {
  LOCKUP_FEE,
  START_SALARY,
  getPlayer,
  getTile,
  isOwnable,
  type PublicGameState,
  type Tile,
  type Translator,
} from '@lanternport/shared';
import { Deed } from '../ui/Deed.tsx';
import { Modal } from '../ui/Modal.tsx';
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

export function TileModal({ index, game, onClose }: { index: number; game: PublicGameState; onClose: () => void }) {
  const t = useT();
  const tile = getTile(game, index);
  if (!isOwnable(tile)) {
    return (
      <Modal title={t.tile(index)} onClose={onClose}>
        <p className="text-lg">{explain(tile, game, t)}</p>
      </Modal>
    );
  }
  const { ownerId, mortgaged } = game.properties[index]!;
  const status = ownerId
    ? t(mortgaged ? 'ownedMortgaged' : 'ownedBy', { player: getPlayer(game, ownerId).name })
    : t('notOwned');
  return (
    <Modal title={status} onClose={onClose}>
      <Deed tile={tile} game={game} />
    </Modal>
  );
}
