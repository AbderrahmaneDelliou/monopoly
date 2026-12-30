import { EDITIONS } from './editions/index.ts';
import type { DistrictId, HouseRules, OwnableTile, PropertyTile, Tile } from './types.ts';

export const BOARD_SIZE = 40;
export const START_INDEX = 0;
export const LOCKUP_INDEX = 10;
export const JACKPOT_INDEX = 20;
/** The four transit stops, in the middle of every side in every edition, so that they read as one set. */
export const TRANSIT_INDEXES = [5, 15, 25, 35] as const;
export const GO_TO_LOCKUP_INDEX = 30;

/** Anything that knows its edition, such as a room or a game. */
interface InEdition {
  rules: Pick<HouseRules, 'edition'>;
}

export function boardOf({ rules }: InEdition): readonly Tile[] {
  return EDITIONS[rules.edition].board;
}

export function getTile(game: InEdition, index: number): Tile {
  const tile = boardOf(game)[index];
  if (!tile) throw new RangeError(`No tile at index ${index}`);
  return tile;
}

export function isOwnable(tile: Tile): tile is OwnableTile {
  return tile.kind === 'property' || tile.kind === 'transit' || tile.kind === 'utility';
}

const DISTRICT_TILES = new Map<DistrictId, PropertyTile[]>();
for (const { board } of Object.values(EDITIONS)) {
  for (const tile of board) {
    if (tile.kind !== 'property') continue;
    DISTRICT_TILES.set(tile.district, [...(DISTRICT_TILES.get(tile.district) ?? []), tile]);
  }
}

export function tilesInDistrict(district: DistrictId): readonly PropertyTile[] {
  return DISTRICT_TILES.get(district) ?? [];
}
