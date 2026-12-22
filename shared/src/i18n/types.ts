import type { DeckId, DistrictId, EditionId, EmoteId, PlayerColor, TokenId } from '../types.ts';
import type { enText } from './en.ts';

export const LANGUAGES = ['en', 'fr', 'ar'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Plain text, or one text per plural form, chosen by the `count` parameter. */
export type Entry = string | ({ other: string } & Partial<Record<Intl.LDMLPluralRule, string>>);

export type TextKey = keyof typeof enText;

/** Values are translated and formatted for whoever reads them, not for whoever caused them. */
export type MessageValue =
  | string
  | number
  | { money: number }
  | { tile: number }
  | { card: string }
  | { deck: DeckId }
  | Message;

export type MessageParams = Record<string, MessageValue>;

/** Text that travels between server and client without a language. */
export interface Message {
  key: TextKey;
  params?: MessageParams;
}

/** The words that belong to one edition. */
export interface EditionCatalog {
  /** By board index. */
  tiles: readonly string[];
  districts: Partial<Record<DistrictId, string>>;
  decks: Record<DeckId, string>;
  cards: Record<string, { title: string; text: string }>;
  /** Replaces general texts that would name a place from another edition. */
  text?: Partial<Record<TextKey, Entry>>;
}

export interface Catalog {
  /** General texts. Those that name a place use the harbour's. */
  text: Record<TextKey, Entry>;
  editions: Record<EditionId, EditionCatalog>;
  tokens: Record<TokenId, string>;
  colors: Record<PlayerColor, string>;
  emotes: Record<EmoteId, string>;
}
