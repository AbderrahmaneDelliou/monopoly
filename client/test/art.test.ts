import { BOARD_SIZE, EDITIONS, TRANSIT_INDEXES } from '@lanternport/shared';
import { describe, expect, it } from 'vitest';
import { BRIDGES_PICTURES } from '../src/art/bridges.ts';
import { CITY_PICTURES } from '../src/art/city.ts';
import { HARBOUR_PICTURES } from '../src/art/harbour.ts';
import { VALLEY_PICTURES } from '../src/art/valley.ts';

const PICTURES = { harbour: HARBOUR_PICTURES, city: CITY_PICTURES, valley: VALLEY_PICTURES, bridges: BRIDGES_PICTURES };

describe.each(Object.values(EDITIONS))('pictures of $id', ({ id, board }) => {
  it('has one for every tile', () => {
    expect(Object.keys(PICTURES[id])).toHaveLength(BOARD_SIZE);
    for (const { index, name } of board) expect(PICTURES[id][index]?.length, name).toBeGreaterThan(0);
  });

  it('gives all four transit stops the same one', () => {
    expect(new Set(TRANSIT_INDEXES.map((index) => PICTURES[id][index])).size).toBe(1);
  });

  it('gives every deck one picture of its own', () => {
    for (const deck of ['tide', 'town']) {
      const tiles = board.filter((tile) => tile.kind === 'card' && tile.deck === deck);
      expect(new Set(tiles.map(({ index }) => PICTURES[id][index])).size).toBe(1);
    }
  });
});
