import { DISTRICTS, type Tile } from '@lanternport/shared';

export function tileColor(tile: Tile): string {
  if (tile.kind === 'property') return DISTRICTS[tile.district].color;
  if (tile.kind === 'transit') return '#8fa7b3';
  if (tile.kind === 'utility') return '#c9b27c';
  return 'transparent';
}

export type Side = 'left' | 'top' | 'right' | 'bottom';

/** The loop starts in the bottom right corner and runs clockwise: along the bottom to the left, then up. */
export function tilePlace(index: number): { row: number; column: number; side: Side } {
  if (index <= 10) return { row: 11, column: 11 - index, side: 'bottom' };
  if (index <= 20) return { row: 21 - index, column: 1, side: 'left' };
  if (index <= 30) return { row: 1, column: index - 19, side: 'top' };
  return { row: index - 29, column: 11, side: 'right' };
}

/** Corners are this many times as wide as the other tiles. */
export const CORNER = 1.7;
const SPAN = 9 + 2 * CORNER;

function center(cell: number): number {
  if (cell === 1) return CORNER / 2 / SPAN;
  if (cell === 11) return 1 - CORNER / 2 / SPAN;
  return (CORNER + cell - 1.5) / SPAN;
}

/** How far tokens stand from the middle of a tile, in tile widths, so that they cover the picture and not the words. */
const TOKEN_SHIFT: Record<Side, [x: number, y: number]> = {
  left: [-0.2, -0.24],
  right: [0.2, -0.24],
  top: [0, 0.2],
  bottom: [0, -0.2],
};

/** Where tokens stand on a tile, in percent of the board. */
export function tokenSpot(index: number): { left: number; top: number } {
  const { row, column, side } = tilePlace(index);
  const [x, y] = index % 10 === 0 ? [0, -0.2] : TOKEN_SHIFT[side];
  return { left: (center(column) + x / SPAN) * 100, top: (center(row) + y / SPAN) * 100 };
}
