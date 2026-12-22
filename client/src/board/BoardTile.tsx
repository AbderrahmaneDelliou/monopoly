import {
  DISTRICTS,
  HOTEL_LEVEL,
  type EditionId,
  type Player,
  type PropertyState,
  type Tile,
} from '@lanternport/shared';
import { memo } from 'react';
import { PLAYER_HEX } from '../ui/theme.ts';
import { tileColor, tileIcon, tilePlace, type Side } from './tiles.ts';
import { useT } from '../lib/language.ts';

/** The colour strip always faces the middle of the board, and the owner's band faces out. */
const DIRECTION: Record<Side, string> = {
  left: 'flex-row-reverse',
  right: 'flex-row',
  top: 'flex-col-reverse',
  bottom: 'flex-col',
};

interface Props {
  tile: Tile;
  edition: EditionId;
  property?: PropertyState;
  owner?: Player;
  jackpot: number | null;
  onOpen: (index: number) => void;
}

export const BoardTile = memo(function BoardTile({ tile, edition, property, owner, jackpot, onOpen }: Props) {
  const t = useT();
  const { row, column, side } = tilePlace(tile.index);
  const isCorner = tile.index % 10 === 0;
  const isSideways = side === 'left' || side === 'right';
  const Icon = tileIcon(tile, edition);
  const price = 'price' in tile ? tile.price : tile.kind === 'tax' ? tile.amount : null;

  const label = [
    t.tile(tile.index),
    price !== null && t.money(price),
    owner && t('ownedBy', { player: owner.name }),
    property?.mortgaged && t('mortgaged'),
  ]
    .filter(Boolean)
    .join(', ');

  if (isCorner) {
    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => onOpen(tile.index)}
        style={{ gridRow: row, gridColumn: column }}
        className="flex cursor-pointer flex-col items-center justify-center gap-[4%] board-light rounded-[6%] bg-felt-light p-[5%] text-center font-display leading-tight font-bold text-paper hover:brightness-125"
      >
        {Icon && <Icon aria-hidden className="size-[34%] text-lamp" />}
        <span className="hidden text-[1.35cqw] @2xl:block">{t.tile(tile.index)}</span>
        {tile.kind === 'jackpot' && jackpot !== null && (
          <span className="text-[max(9px,1.4cqw)] text-lamp tabular-nums">{t.money(jackpot)}</span>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => onOpen(tile.index)}
      style={{ gridRow: row, gridColumn: column }}
      className={`relative flex min-h-0 min-w-0 cursor-pointer overflow-hidden rounded-[5%] bg-paper text-ink hover:brightness-108 ${DIRECTION[side]}`}
    >
      {'price' in tile && (
        <span
          className={`flex shrink-0 items-center justify-center gap-[6%] ${isSideways ? 'h-full w-[24%] flex-col' : 'h-[24%] w-full'}`}
          style={{ backgroundColor: tileColor(tile) }}
        >
          <StripContent tile={tile} buildings={property?.buildings ?? 0} />
        </span>
      )}
      <span
        className={`flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-[3%] px-[3%] text-center ${property?.mortgaged ? 'opacity-35' : ''}`}
      >
        {Icon && <Icon aria-hidden className={`shrink-0 opacity-75 ${isSideways ? 'h-[36%] w-auto' : 'h-auto w-[36%]'}`} />}
        <span className="hidden text-[max(9.5px,1.18cqw)] leading-[1.08] font-semibold wrap-anywhere hyphens-auto @2xl:block">
          {t.tile(tile.index)}
        </span>
        {price !== null && (
          <span className="text-[max(7.5px,1.15cqw)] leading-none tabular-nums opacity-75">{t.money(price)}</span>
        )}
      </span>
      {owner && (
        <span
          className={`shrink-0 ${isSideways ? 'h-full w-[9%]' : 'h-[9%] w-full'}`}
          style={{ backgroundColor: PLAYER_HEX[owner.color], boxShadow: '0 0 0 1px rgb(0 0 0 / 0.35)' }}
        />
      )}
      {property?.mortgaged && (
        <span className="absolute inset-0 grid place-items-center">
          <span className="-rotate-12 rounded bg-ink px-[0.5cqw] text-[max(7px,1cqw)] font-bold text-paper">
            <span className="hidden @2xl:inline">{t('mortgaged')}</span>
            <span className="@2xl:hidden">{t('mortgagedShort')}</span>
          </span>
        </span>
      )}
    </button>
  );
});

function StripContent({ tile, buildings }: { tile: Tile; buildings: number }) {
  if (tile.kind !== 'property') return null;
  if (buildings === 0) {
    return (
      <span aria-hidden className="text-[max(8px,1.4cqw)] leading-none text-ink/80">
        {DISTRICTS[tile.district].glyph}
      </span>
    );
  }
  if (buildings === HOTEL_LEVEL) {
    return <span className="size-[1.7cqw] rounded-[0.25cqw] border-[0.18cqw] border-lamp bg-ink" />;
  }
  return Array.from({ length: buildings }, (_, i) => (
    <span key={i} className="size-[1.05cqw] rounded-[0.2cqw] bg-ink" />
  ));
}
