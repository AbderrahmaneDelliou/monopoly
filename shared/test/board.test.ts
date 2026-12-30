import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZE,
  EDITIONS,
  GO_TO_LOCKUP_INDEX,
  JACKPOT_INDEX,
  LOCKUP_INDEX,
  START_INDEX,
  TRANSIT_INDEXES,
  getTile,
  isOwnable,
  tilesInDistrict,
} from '../src/index.ts';
describe.each(Object.values(EDITIONS))('$id board', ({ id: edition, board: BOARD, districts, cards }) => {
  const count = (kind: string) => BOARD.filter((tile) => tile.kind === kind).length;
  const game = { rules: { edition } };

  it('has 40 tiles whose index matches their position', () => {
    expect(BOARD).toHaveLength(BOARD_SIZE);
    BOARD.forEach((tile, position) => expect(tile.index).toBe(position));
  });

  it('puts the special tiles on the corners', () => {
    expect(getTile(game, START_INDEX).kind).toBe('start');
    expect(getTile(game, LOCKUP_INDEX).kind).toBe('lockup');
    expect(getTile(game, JACKPOT_INDEX).kind).toBe('jackpot');
    expect(getTile(game, GO_TO_LOCKUP_INDEX).kind).toBe('goToLockup');
  });

  it('puts one transit stop in the middle of every side', () => {
    expect(BOARD.filter((tile) => tile.kind === 'transit').map(({ index }) => index)).toEqual(TRANSIT_INDEXES);
  });

  it('has the full mix of tile types', () => {
    expect(count('property')).toBe(22);
    expect(count('transit')).toBe(4);
    expect(count('utility')).toBe(2);
    expect(count('card')).toBe(6);
    expect(count('tax')).toBe(2);
  });

  it('gives every district two or three properties', () => {
    for (const { id } of Object.values(districts)) {
      expect([2, 3]).toContain(tilesInDistrict(id).length);
    }
  });

  it('gives every ownable tile a unique name and a whole-dollar mortgage', () => {
    const ownable = BOARD.filter(isOwnable);
    expect(new Set(ownable.map((tile) => tile.name)).size).toBe(28);
    for (const tile of ownable) expect(tile.mortgage).toBe(tile.price / 2);
    for (const tile of ownable) expect(Number.isInteger(tile.mortgage)).toBe(true);
  });

  it('raises rent with every building, and never lowers prices along the board', () => {
    const properties = BOARD.filter((tile) => tile.kind === 'property');
    for (const { rent } of properties) {
      for (let level = 1; level < rent.length; level++) {
        expect(rent[level]!).toBeGreaterThan(rent[level - 1]!);
      }
    }
    const prices = properties.map((tile) => tile.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('has 16 cards per deck, one of them a release pass', () => {
    for (const deck of Object.values(cards)) {
      expect(new Set(deck.map((card) => card.id)).size).toBe(16);
      expect(deck.filter((card) => card.effect.type === 'releasePass')).toHaveLength(1);
    }
  });

  it('rejects positions that are off the board', () => {
    expect(() => getTile(game, BOARD_SIZE)).toThrow(RangeError);
  });
});

it('never uses a district or card id in two editions', () => {
  const editions = Object.values(EDITIONS);
  const ids = editions.flatMap(({ districts, cards }) => [
    ...Object.keys(districts),
    ...Object.values(cards).flat().map((card) => card.id),
  ]);
  expect(new Set(ids).size).toBe(ids.length);
});
