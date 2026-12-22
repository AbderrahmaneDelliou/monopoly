import type { Card } from '../cards.ts';
import type {
  DeckId,
  District,
  DistrictId,
  EditionId,
  PropertyTile,
  RentTable,
  Tile,
  TransitTile,
  UtilityTile,
} from '../types.ts';

/**
 * One version of the game: its places, prices and cards, with English names. The rules and the shape
 * of the board (40 tiles, the four corners) are the same in every edition.
 */
export interface Edition {
  id: EditionId;
  /** District ids are unique across all editions. */
  districts: Partial<Record<DistrictId, District>>;
  board: readonly Tile[];
  deckNames: Record<DeckId, string>;
  /** Card ids are unique across all editions. The first deck mostly moves players, the second money. */
  cards: Record<DeckId, readonly Card[]>;
}

export const property = (
  index: number,
  name: string,
  district: DistrictId,
  price: number,
  rent: RentTable,
): PropertyTile => ({ kind: 'property', index, name, district, price, mortgage: price / 2, rent });

export const transit = (
  index: number,
  name: string,
  price = 200,
  rent: TransitTile['rent'] = [25, 50, 100, 200],
): TransitTile => ({
  kind: 'transit',
  index,
  name,
  price,
  mortgage: price / 2,
  rent,
});

export const utility = (
  index: number,
  name: string,
  price = 160,
  diceMultiplier: UtilityTile['diceMultiplier'] = [4, 10],
): UtilityTile => ({
  kind: 'utility',
  index,
  name,
  price,
  mortgage: price / 2,
  diceMultiplier,
});
