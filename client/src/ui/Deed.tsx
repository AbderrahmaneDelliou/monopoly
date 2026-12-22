import {
  DISTRICTS,
  HOTEL_LEVEL,
  houseCost,
  rentFor,
  unmortgageCost,
  type OwnableTile,
  type PublicGameState,
} from '@lanternport/shared';
import { Star, hasStars } from '../art/Level.tsx';
import { Picture } from '../art/Picture.tsx';
import { tileColor } from '../board/tiles.ts';
import { useT } from '../lib/language.ts';

/** The title card of something you can own: everything it costs and earns. */
export function Deed({ tile, game }: { tile: OwnableTile; game?: PublicGameState }) {
  const t = useT();
  const property = game?.properties[tile.index];
  const heading = tile.kind === 'property' ? t.district(tile.district) : t(tile.kind === 'transit' ? 'transitLine' : 'utility');

  const levelName = (level: number) =>
    level === 0 ? t('rent') : level === HOTEL_LEVEL ? t('hotel') : t('houses', { count: level });

  const rows: [string, string][] =
    tile.kind === 'property'
      ? tile.rent.map((rent, level) => [levelName(level), t.money(rent)])
      : tile.kind === 'transit'
        ? tile.rent.map((rent, i) => [t('linesOwned', { count: i + 1 }), t.money(rent)])
        : [
            [t('oneUtility'), t('timesDice', { count: tile.diceMultiplier[0] })],
            [t('bothUtilities'), t('timesDice', { count: tile.diceMultiplier[1] })],
          ];
  // Bold the line that applies right now.
  const owned = game && property?.ownerId ? rentFor(game, tile, 1) : 0;
  const activeRow = !property?.ownerId || property.mortgaged
    ? -1
    : tile.kind === 'property'
      ? property.buildings
      : tile.kind === 'transit'
        ? tile.rent.indexOf(owned as never)
        : tile.diceMultiplier.indexOf(owned as never);

  const showStars = tile.kind === 'property' && game !== undefined && hasStars(game.rules.edition);

  return (
    <div className="overflow-hidden rounded-xl bg-paper text-ink shadow-[0_10px_30px_rgb(0_0_0/0.4)]">
      <div className="px-4 pt-3 pb-3" style={{ backgroundColor: tileColor(tile) }}>
        <div className="flex items-center justify-between text-sm font-semibold">
          {heading}
          {tile.kind === 'property' && (
            <span aria-hidden className="text-lg leading-none">{DISTRICTS[tile.district].glyph}</span>
          )}
        </div>
        <p className="mt-1 font-display text-2xl leading-tight font-extrabold">{t.tile(tile.index)}</p>
      </div>
      <Picture edition={game?.rules.edition ?? 'harbour'} index={tile.index} className="mt-4 h-16 w-full" />
      <dl className="px-4 py-3 text-[0.95rem] tabular-nums">
        {rows.map(([label, value], row) => (
          <div
            key={label}
            className={`flex justify-between rounded px-1.5 py-0.5 ${row === activeRow ? 'bg-lamp/60 font-bold' : ''}`}
          >
            <dt className="flex items-center gap-2">
              {label}
              {showStars && (
                <span aria-hidden className="flex">
                  {Array.from({ length: row }, (_, i) => <Star key={i} className="size-4" />)}
                </span>
              )}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
        <div className="mt-2 border-t border-ink/15 px-1.5 pt-2 text-sm text-ink/75">
          <div className="flex justify-between"><dt>{t('price')}</dt><dd>{t.money(tile.price)}</dd></div>
          {tile.kind === 'property' && (
            <div className="flex justify-between"><dt>{t('houseCost')}</dt><dd>{t.money(houseCost(tile))}</dd></div>
          )}
          <div className="flex justify-between"><dt>{t('mortgagePays')}</dt><dd>{t.money(tile.mortgage)}</dd></div>
          <div className="flex justify-between"><dt>{t('liftingCosts')}</dt><dd>{t.money(unmortgageCost(tile))}</dd></div>
        </div>
      </dl>
    </div>
  );
}
