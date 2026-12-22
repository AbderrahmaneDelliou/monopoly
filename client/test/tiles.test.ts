import { BOARD_SIZE } from '@lanternport/shared';
import { describe, expect, it } from 'vitest';
import { tilePlace, tokenSpot } from '../src/board/tiles.ts';

describe('the loop', () => {
  it('starts bottom right and goes left, up, right and down', () => {
    expect([0, 10, 20, 30].map((index) => tilePlace(index))).toMatchObject([
      { row: 11, column: 11 },
      { row: 11, column: 1 },
      { row: 1, column: 1 },
      { row: 1, column: 11 },
    ]);
  });

  it('never skips: each tile touches the next', () => {
    for (let index = 0; index < BOARD_SIZE; index++) {
      const [here, next] = [tilePlace(index), tilePlace((index + 1) % BOARD_SIZE)];
      expect(Math.abs(here.row - next.row) + Math.abs(here.column - next.column), String(index)).toBe(1);
    }
  });

  it('keeps every token on the board', () => {
    for (let index = 0; index < BOARD_SIZE; index++) {
      for (const value of Object.values(tokenSpot(index))) {
        expect(value).toBeGreaterThan(2);
        expect(value).toBeLessThan(98);
      }
    }
  });
});
