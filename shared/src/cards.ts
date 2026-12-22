import { EDITIONS } from './editions/index.ts';
import type { MessageParams } from './i18n/types.ts';

export type CardEffect =
  /** Positive is paid by the bank, negative is a fine. */
  | { type: 'money'; amount: number }
  /** Positive collects from every other player, negative pays them. */
  | { type: 'everyPlayer'; amount: number }
  | { type: 'moveTo'; tileIndex: number }
  | { type: 'moveBy'; steps: number }
  /** Go forward to the nearest one. If it is owned, rent is multiplied. */
  | { type: 'nearestTransit'; rentMultiplier: number }
  | { type: 'repairs'; perHouse: number; perHotel: number }
  /** The player with the least cash is paid, whoever drew the card. */
  | { type: 'poorest'; amount: number }
  | { type: 'goToLockup' }
  | { type: 'releasePass' };

export interface Card {
  id: string;
  title: string;
  /** English. Numbers and places are filled in from the effect, so they always match it. */
  text: string;
  effect: CardEffect;
}

const CARDS_BY_ID = new Map(
  Object.values(EDITIONS).flatMap(({ cards }) => Object.values(cards).flat().map((card) => [card.id, card])),
);

export function findCard(id: string): Card | undefined {
  return CARDS_BY_ID.get(id);
}

export function getCard(id: string): Card {
  const card = findCard(id);
  if (!card) throw new RangeError(`No card ${id}`);
  return card;
}

/** The values a card's text can mention. */
export function cardParams(effect: CardEffect): MessageParams {
  switch (effect.type) {
    case 'money':
    case 'everyPlayer':
    case 'poorest':
      return { amount: { money: Math.abs(effect.amount) } };
    case 'moveTo':
      return { tile: { tile: effect.tileIndex } };
    case 'moveBy':
      return { steps: Math.abs(effect.steps) };
    case 'repairs':
      return { perHouse: { money: effect.perHouse }, perHotel: { money: effect.perHotel } };
    default:
      return {};
  }
}
