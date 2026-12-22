import {
  DISTRICTS,
  HOTEL_LEVEL,
  type EditionId,
  type Player,
  type PropertyState,
  type Tile,
} from '@lanternport/shared';
import { memo } from 'react';
import { motion } from 'framer-motion';
import { Hotel, House } from '../art/Building.tsx';
import { Picture } from '../art/Picture.tsx';
import { PLAYER_HEX, TOKEN_ICON } from '../ui/theme.ts';
import { tileColor, tilePlace, type Side } from './tiles.ts';
import { spotlight, useSpotlit } from '../lib/spotlight.ts';
import { useT } from '../lib/language.ts';

/** The colour strip always faces the middle of the board. */
const DIRECTION: Record<Side, string> = {
  left: 'flex-row-reverse',
  right: 'flex-row',
  top: 'flex-col-reverse',
  bottom: 'flex-col',
};

/** Lit lands grow towards the middle, so they stay on the board. */
const ORIGIN: Record<Side, string> = {
  left: 'origin-left',
  right: 'origin-right',
  top: 'origin-top',
  bottom: 'origin-bottom',
};
const LIT_EASE = 'transition-transform duration-150';
const SPOTLIT = `${LIT_EASE} z-10 scale-150 shadow-[0_0_0_0.45cqw_var(--color-lamp),0_1cqw_2.5cqw_rgb(0_0_0/0.6)]`;

/** Words longer than this need smaller letters on the narrow tiles along the top and bottom. */
const NARROW_TILE_LETTERS = 9;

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
  const spotlit = useSpotlit(tile.index);
  const { row, column, side } = tilePlace(tile.index);
  const isCorner = tile.index % 10 === 0;
  const isSideways = side === 'left' || side === 'right';
  const hasLongWord = t.tile(tile.index).split(' ').some((word) => word.length > NARROW_TILE_LETTERS);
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
        {...spotlight(tile.index)}
        onClick={() => onOpen(tile.index)}
        style={{ gridRow: row, gridColumn: column }}
        className={`board-light flex cursor-pointer flex-col items-center justify-center gap-[4%] rounded-[6%] bg-felt-light p-[4%] text-center font-display leading-tight font-bold text-paper ${ORIGIN[side]} ${spotlit ? SPOTLIT : LIT_EASE}`}
      >
        <Picture edition={edition} index={tile.index} className="min-h-0 w-[86%] flex-1" />
        <span className="hidden text-[1.6cqw] @2xl:block">{t.tile(tile.index)}</span>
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
      {...spotlight(tile.index)}
      onClick={() => onOpen(tile.index)}
      style={{
        gridRow: row,
        gridColumn: column,
        backgroundColor: owner && `color-mix(in srgb, ${PLAYER_HEX[owner.color]} 30%, var(--color-paper))`,
      }}
      className={`relative flex min-h-0 min-w-0 cursor-pointer overflow-hidden rounded-[5%] bg-paper text-ink ${DIRECTION[side]} ${ORIGIN[side]} ${spotlit ? SPOTLIT : LIT_EASE}`}
    >
      {'price' in tile && (
        <span
          className={`flex shrink-0 items-center justify-center ${isSideways ? 'h-full w-[21%] flex-col' : 'h-[21%] w-full'}`}
          style={{ backgroundColor: tileColor(tile) }}
        >
          <StripContent tile={tile} buildings={property?.buildings ?? 0} />
        </span>
      )}
      <span
        className={`flex min-h-0 min-w-0 flex-1 items-center gap-[3%] text-center ${side === 'top' ? 'flex-col-reverse' : 'flex-col'}`}
      >
        <span
          className={`flex min-h-0 w-full flex-1 items-center gap-[4%] px-[2%] py-[3%] ${side === 'top' ? 'flex-col-reverse' : 'flex-col'} ${property?.mortgaged ? 'opacity-35' : ''}`}
        >
          <Picture edition={edition} index={tile.index} className="min-h-0 w-full flex-1" />
          <span
            className={`hidden leading-none font-bold tracking-[-0.01em] wrap-anywhere hyphens-auto @2xl:block ${hasLongWord && !isSideways ? 'text-[max(9.5px,1.2cqw)]' : 'text-[max(10px,1.4cqw)]'}`}
          >
            {t.tile(tile.index)}
          </span>
          {price !== null && !owner && (
            <span className="text-[max(9px,1.45cqw)] leading-none font-bold tabular-nums">{t.money(price)}</span>
          )}
        </span>
        {owner && <OwnerPlate owner={owner} />}
      </span>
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

/** Who bought this place. It takes the spot of the price, which no longer matters. */
function OwnerPlate({ owner }: { owner: Player }) {
  const Token = TOKEN_ICON[owner.token];
  return (
    <span
      className="flex w-full shrink-0 items-center justify-center gap-[3%] px-[2%] py-[max(1px,0.2cqw)] text-[max(9.5px,1.25cqw)] leading-[1.25] tracking-[-0.02em] font-extrabold text-ink"
      style={{ backgroundColor: PLAYER_HEX[owner.color] }}
    >
      <Token aria-hidden strokeWidth={2.6} className="size-[1.15em] shrink-0" />
      <bdi className="hidden truncate @2xl:block">{owner.name}</bdi>
    </span>
  );
}

function StripContent({ tile, buildings }: { tile: Tile; buildings: number }) {
  if (tile.kind !== 'property') return null;
  if (buildings === 0) {
    return (
      <span aria-hidden className="text-[max(8px,1.4cqw)] leading-none text-ink/80">
        {DISTRICTS[tile.district].glyph}
      </span>
    );
  }
  const isHotel = buildings === HOTEL_LEVEL;
  return Array.from({ length: isHotel ? 1 : buildings }, (_, i) => (
    // The key changes with the kind, so that a new hotel pops up too.
    <motion.span key={`${isHotel}${i}`} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }}>
      {isHotel ? <Hotel className="size-[max(10px,2.5cqw)]" /> : <House className="size-[max(6px,1.55cqw)]" />}
    </motion.span>
  ));
}
