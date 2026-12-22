import { cardParams, findCard } from '../cards.ts';
import type { DeckId, DistrictId, EditionId, EmoteId, PlayerColor, TokenId } from '../types.ts';
import { ar } from './ar.ts';
import { en } from './en.ts';
import { fr } from './fr.ts';
import type { Catalog, Language, Message, MessageParams, MessageValue, TextKey } from './types.ts';

const CATALOGS: Record<Language, Catalog> = { en, fr, ar };

/** Arabic uses Western digits here, as is usual in the Maghreb. */
const LOCALES: Record<Language, string> = { en: 'en-US', fr: 'fr-FR', ar: 'ar-u-nu-latn' };

const ISOLATE_AUTO = '\u2068';
const ISOLATE_LTR = '\u2066';
const ISOLATE_END = '\u2069';
const RTL_LETTERS = /[\u0590-\u08ff]/;

export interface Translator {
  (key: TextKey, params?: MessageParams): string;
  language: Language;
  dir: 'ltr' | 'rtl';
  message: (message: Message) => string;
  money: (amount: number, options?: { signed?: boolean }) => string;
  tile: (index: number) => string;
  district: (id: DistrictId) => string;
  deck: (id: DeckId) => string;
  card: (id: string) => { title: string; text: string };
  token: (id: TokenId) => string;
  color: (id: PlayerColor) => string;
  emote: (id: EmoteId) => string;
  list: (items: string[]) => string;
}

function createTranslator(language: Language, edition: EditionId): Translator {
  const catalog = CATALOGS[language];
  const places = catalog.editions[edition];
  const basePlaces = en.editions[edition];
  const locale = LOCALES[language];
  const isRtl = language === 'ar';
  const plural = new Intl.PluralRules(locale);
  const list = new Intl.ListFormat(locale, { type: 'unit', style: 'short' });

  const amountFormat = (signDisplay: 'auto' | 'exceptZero') =>
    new Intl.NumberFormat(isRtl ? 'en-US' : locale, {
      ...(isRtl ? {} : { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' }),
      maximumFractionDigits: 0,
      signDisplay,
    });
  const plain = amountFormat('auto');
  const signed = amountFormat('exceptZero');
  const money: Translator['money'] = (amount, options) => {
    const text = (options?.signed ? signed : plain).format(amount);
    return isRtl ? `${ISOLATE_LTR}${text} $${ISOLATE_END}` : text;
  };

  /** Keeps a nickname in one script from scrambling a sentence in the other. */
  const isolate = (text: string) =>
    isRtl || RTL_LETTERS.test(text) ? ISOLATE_AUTO + text + ISOLATE_END : text;

  const value = (item: MessageValue): string => {
    if (typeof item === 'string') return isolate(item);
    if (typeof item === 'number') return String(item);
    if ('money' in item) return money(item.money);
    if ('tile' in item) return tile(item.tile);
    if ('card' in item) return card(item.card).title;
    if ('deck' in item) return places.decks[item.deck];
    return text(item.key, item.params);
  };
  const fill = (template: string, params: MessageParams) =>
    template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
      const item = params[name];
      return item === undefined ? placeholder : value(item);
    });

  // A newer server may send something this client does not know. Show the base text if there is one.
  const text = (key: TextKey, params: MessageParams = {}): string => {
    const entry = places.text?.[key] ?? catalog.text[key] ?? en.text[key] ?? key;
    if (typeof entry === 'string') return fill(entry, params);
    const form = plural.select(typeof params.count === 'number' ? params.count : 0);
    return fill(entry[form] ?? entry.other, params);
  };
  const tile = (index: number) => places.tiles[index] ?? basePlaces.tiles[index] ?? '';
  const card = (id: string) => {
    const words = places.cards[id] ?? basePlaces.cards[id] ?? { title: id, text: '' };
    const effect = findCard(id)?.effect;
    return { title: words.title, text: fill(words.text, effect ? cardParams(effect) : {}) };
  };

  return Object.assign(text, {
    language,
    dir: isRtl ? ('rtl' as const) : ('ltr' as const),
    message: ({ key, params }: Message) => text(key, params),
    money,
    tile,
    card,
    district: (id: DistrictId) => places.districts[id] ?? '',
    deck: (id: DeckId) => places.decks[id],
    token: (id: TokenId) => catalog.tokens[id],
    color: (id: PlayerColor) => catalog.colors[id],
    emote: (id: EmoteId) => catalog.emotes[id],
    list: (items: string[]) => list.format(items.map(isolate)),
  });
}

const translators = new Map<string, Translator>();

/** The same translator every time for the same language and edition, so it is safe to compare. */
export function translatorFor(language: Language, edition: EditionId = 'harbour'): Translator {
  const key = `${language}/${edition}`;
  const translator = translators.get(key) ?? createTranslator(language, edition);
  translators.set(key, translator);
  return translator;
}

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  fr: 'Français',
  ar: 'العربية',
};
