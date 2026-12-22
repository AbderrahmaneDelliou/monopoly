import { getPlayer, getTile, isOwnable, rentFor, type PublicGameState } from '@lanternport/shared';
import { Picture } from '../art/Picture.tsx';
import { tileColor } from '../board/tiles.ts';
import { useT } from '../lib/language.ts';
import { PLAYER_HEX } from '../ui/theme.ts';

interface Props {
  game: PublicGameState;
  index: number;
  onOpen: (index: number) => void;
}

/** The land that matters right now, in large type: names do not fit on the board of a small screen. */
export function LandBar({ game, index, onOpen }: Props) {
  const t = useT();
  const tile = getTile(game, index);
  const ownerId = game.properties[index]?.ownerId;
  const owner = ownerId ? getPlayer(game, ownerId) : null;
  const canOwn = isOwnable(tile);
  return (
    <button
      type="button"
      onClick={() => onOpen(index)}
      className="flex w-full cursor-pointer items-stretch overflow-hidden rounded-2xl bg-paper text-start text-ink lg:hidden"
    >
      <span aria-hidden className="w-3 shrink-0" style={{ backgroundColor: tileColor(tile) }} />
      <Picture edition={game.rules.edition} index={index} className="my-2 ms-2 h-14 shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-3 py-2 leading-tight">
        <span className="truncate font-display text-lg font-extrabold">{t.tile(index)}</span>
        {owner ? (
          <span className="w-fit max-w-full truncate rounded px-1.5 font-bold" style={{ backgroundColor: PLAYER_HEX[owner.color] }}>
            {t('ownedBy', { player: owner.name })}
          </span>
        ) : (
          canOwn && <span className="text-ink/75">{t('notOwned')}</span>
        )}
      </span>
      {canOwn && (
        <span className="flex flex-col items-end justify-center pe-4 text-sm leading-tight whitespace-nowrap text-ink/75">
          {owner && tile.kind !== 'utility' ? t('rent') : t('price')}
          <span className="font-display text-xl font-extrabold text-ink tabular-nums">
            {t.money(owner && tile.kind !== 'utility' ? rentFor(game, tile, 0) : tile.price)}
          </span>
        </span>
      )}
    </button>
  );
}
