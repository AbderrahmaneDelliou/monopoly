import {
  HOTEL_LEVEL,
  buildBlocker,
  getPlayer,
  getProperty,
  houseCost,
  mortgageBlocker,
  ownsFullDistrict,
  saleOutcome,
  sellBlocker,
  tilesOwnedBy,
  unmortgageBlocker,
  unmortgageCost,
  type GameAction,
  type Message,
  type OwnableTile,
  type PublicGameState,
} from '@lanternport/shared';
import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { Picture } from '../art/Picture.tsx';
import { tileColor } from '../board/tiles.ts';
import { spotlight } from '../lib/spotlight.ts';
import { act } from '../lib/client.ts';
import { Button } from '../ui/Button.tsx';
import { Modal } from '../ui/Modal.tsx';
import { useT } from '../lib/language.ts';

interface Props {
  game: PublicGameState;
  playerId: string;
  onClose: () => void;
}

export function ManageDrawer({ game, playerId, onClose }: Props) {
  const t = useT();
  const player = getPlayer(game, playerId);
  const owned = tilesOwnedBy(game, playerId);
  const groups = Map.groupBy(owned, (tile) =>
    tile.kind === 'property' ? t.district(tile.district) : t(tile.kind === 'transit' ? 'transitLines' : 'utilities'),
  );

  return (
    <Modal title={t('yourProperties')} variant="drawer" onClose={onClose}>
      <div className="sticky top-0 z-10 mb-4 flex items-baseline justify-between rounded-lg bg-night px-4 py-2.5">
        <span className="font-display text-2xl font-extrabold tabular-nums">{t.money(player.cash)}</span>
        <span className="text-sm text-mist">
          {t('bankStock', { houses: game.bank.houses, hotels: game.bank.hotels })}
        </span>
      </div>
      {owned.length === 0 && (
        <p className="text-mist">{t('ownNothing')}</p>
      )}
      <div className="space-y-5">
        {[...groups].map(([name, tiles]) => {
          const first = tiles[0]!;
          const isFull = first.kind === 'property' && ownsFullDistrict(game, playerId, first.district);
          return (
            <section key={name}>
              <h3 className="mb-1.5 flex items-baseline justify-between font-display font-bold">
                {name}
                {isFull && <span className="font-sans text-sm font-semibold text-lamp">{t('fullDistrict')}</span>}
              </h3>
              <ul className="space-y-1.5">
                {tiles.map((tile) => (
                  <PropertyRow key={tile.index} game={game} playerId={playerId} tile={tile} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Modal>
  );
}

function PropertyRow({ game, playerId, tile }: { game: PublicGameState; playerId: string; tile: OwnableTile }) {
  const t = useT();
  const [pending, setPending] = useState(false);
  const { index } = tile;
  const { buildings, mortgaged } = getProperty(game, index);
  const canEverBuild = tile.kind === 'property' && ownsFullDistrict(game, playerId, tile.district);
  const cannotBuild = buildBlocker(game, playerId, index);
  const cannotSell = sellBlocker(game, playerId, index);
  const cannotMortgage = mortgaged
    ? unmortgageBlocker(game, playerId, index)
    : mortgageBlocker(game, playerId, index);
  const why = (blocker: Message | null) => (blocker ? t.message(blocker) : undefined);
  // Buttons are disabled for a reason, so say the most useful one.
  const hint = canEverBuild && buildings < HOTEL_LEVEL ? cannotBuild : mortgaged ? cannotMortgage : null;

  const send = async (action: GameAction) => {
    setPending(true);
    await act(action);
    setPending(false);
  };

  return (
    <li {...spotlight(index)} className="overflow-hidden rounded-lg bg-paper text-ink">
      <div className="flex">
        <span aria-hidden className="w-2.5 shrink-0" style={{ backgroundColor: tileColor(tile) }} />
        <Picture edition={game.rules.edition} index={index} className="ms-2 h-11 shrink-0 self-center" />
        <div className="min-w-0 flex-1 px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <p className={`truncate font-semibold ${mortgaged ? 'line-through opacity-60' : ''}`}>{t.tile(tile.index)}</p>
            <Button
              size="sm"
              className="bg-ink/10! text-ink! hover:bg-ink/20!"
              disabled={pending || cannotMortgage !== null}
              title={why(cannotMortgage)}
              onClick={() => send({ type: mortgaged ? 'unmortgage' : 'mortgage', tileIndex: index })}
            >
              {mortgaged
                ? t('unmortgageFor', { amount: { money: unmortgageCost(tile) } })
                : t('mortgageFor', { amount: { money: tile.mortgage } })}
            </Button>
          </div>
          {canEverBuild && (
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-sm">
                {buildings === HOTEL_LEVEL ? t('hotel') : t('houses', { count: buildings })}
              </span>
              <span className="flex gap-1.5">
                <Button
                  size="sm"
                  className="bg-ink/10! text-ink! hover:bg-ink/20!"
                  aria-label={t('sellOn', { tile: { tile: index } })}
                  disabled={pending || cannotSell !== null}
                  title={why(cannotSell)}
                  onClick={() => send({ type: 'sellBuilding', tileIndex: index })}
                >
                  <Minus size={15} aria-hidden />
                  {t.money(buildings > 0 ? saleOutcome(game, tile).refund : houseCost(tile) / 2)}
                </Button>
                <Button
                  size="sm"
                  tone="primary"
                  aria-label={t('buildOn', { tile: { tile: index } })}
                  disabled={pending || cannotBuild !== null}
                  title={why(cannotBuild)}
                  onClick={() => send({ type: 'build', tileIndex: index })}
                >
                  <Plus size={15} aria-hidden />
                  {t.money(houseCost(tile))}
                </Button>
              </span>
            </div>
          )}
          {hint && <p className="mt-1 text-sm text-ink/70">{t.message(hint)}</p>}
        </div>
      </div>
    </li>
  );
}
