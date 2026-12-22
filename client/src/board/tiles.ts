import { DISTRICTS, type DeckId, type EditionId, type Tile } from '@lanternport/shared';
import {
  Banknote,
  BusFront,
  CableCar,
  CircleParking,
  Droplets,
  Flag,
  LockKeyhole,
  Mail,
  Megaphone,
  Newspaper,
  PartyPopper,
  Plane,
  PlugZap,
  Receipt,
  ReceiptText,
  Router,
  ScrollText,
  Ship,
  Siren,
  TrainFront,
  TramFront,
  Trees,
  Waves,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export const TILE_ICON: Partial<Record<Tile['kind'], LucideIcon>> = {
  start: Flag,
  lockup: LockKeyhole,
  jackpot: PartyPopper,
  goToLockup: Siren,
  tax: Receipt,
  transit: TramFront,
  utility: Zap,
};

/** Tiles that deserve their own picture, by board index. */
const OWN_ICON: Record<EditionId, Record<number, LucideIcon>> = {
  harbour: { 5: Ship, 25: CableCar, 27: Droplets, 35: Mail },
  city: { 0: Banknote, 5: CircleParking, 13: TrainFront, 15: PlugZap, 20: Trees, 25: Router, 27: Plane, 34: BusFront, 36: ReceiptText },
};

export const DECK_ICON: Record<EditionId, Record<DeckId, LucideIcon>> = {
  harbour: { tide: Waves, town: ScrollText },
  city: { tide: Megaphone, town: Newspaper },
};

export function tileIcon(tile: Tile, edition: EditionId): LucideIcon | undefined {
  if (tile.kind === 'card') return DECK_ICON[edition][tile.deck];
  return OWN_ICON[edition][tile.index] ?? TILE_ICON[tile.kind];
}

export function tileColor(tile: Tile): string {
  if (tile.kind === 'property') return DISTRICTS[tile.district].color;
  if (tile.kind === 'transit') return '#8fa7b3';
  if (tile.kind === 'utility') return '#c9b27c';
  return 'transparent';
}

export type Side = 'left' | 'top' | 'right' | 'bottom';

/** The loop starts in the bottom left corner and runs clockwise. */
export function tilePlace(index: number): { row: number; column: number; side: Side } {
  if (index <= 10) return { row: 11 - index, column: 1, side: 'left' };
  if (index <= 20) return { row: 1, column: index - 9, side: 'top' };
  if (index <= 30) return { row: index - 19, column: 11, side: 'right' };
  return { row: 11, column: 41 - index, side: 'bottom' };
}

/** Corners are this many times as wide as the other tiles. */
export const CORNER = 1.6;
const SPAN = 9 + 2 * CORNER;

function center(cell: number): number {
  if (cell === 1) return CORNER / 2 / SPAN;
  if (cell === 11) return 1 - CORNER / 2 / SPAN;
  return (CORNER + cell - 1.5) / SPAN;
}

/** Middle of a tile, in percent of the board. */
export function tileCenter(index: number): { left: number; top: number } {
  const { row, column } = tilePlace(index);
  return { left: center(column) * 100, top: center(row) * 100 };
}
