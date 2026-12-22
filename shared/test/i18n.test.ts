import { describe, expect, it } from 'vitest';
import { EDITIONS, LANGUAGES, cardParams, translatorFor } from '../src/index.ts';
import { ar } from '../src/i18n/ar.ts';
import { en } from '../src/i18n/en.ts';
import { fr } from '../src/i18n/fr.ts';
import type { Entry } from '../src/i18n/types.ts';

const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort();
const forms = (entry: Entry) => (typeof entry === 'string' ? [entry] : Object.values(entry));

describe.each([['fr', fr], ['ar', ar]] as const)('%s', (language, catalog) => {
  it('has the same texts as English, with the same values in them', () => {
    expect(Object.keys(catalog.text).sort()).toEqual(Object.keys(en.text).sort());
    for (const [key, base] of Object.entries(en.text)) {
      const allowed = placeholders(forms(base).join());
      const translated = catalog.text[key as keyof typeof en.text];
      const main = typeof translated === 'string' ? translated : translated.other;
      expect(placeholders(main), key).toEqual(allowed);
      for (const form of forms(translated)) {
        expect(allowed, key).toEqual(expect.arrayContaining(placeholders(form)));
      }
    }
  });

  it.each(Object.values(EDITIONS))('names every place and card in $id', ({ id, board, districts, cards }) => {
    const words = catalog.editions[id];
    expect(words.tiles).toHaveLength(board.length);
    expect(Object.keys(words.districts).sort()).toEqual(Object.keys(districts).sort());
    const all = Object.values(cards).flat();
    for (const card of all) {
      expect(placeholders(words.cards[card.id]!.text), card.id).toEqual(placeholders(card.text));
    }
    expect(Object.keys(words.cards)).toHaveLength(all.length);

    const own = words.text ?? {};
    const base = en.editions[id].text ?? {};
    expect(Object.keys(own).sort()).toEqual(Object.keys(base).sort());
    for (const [key, entry] of Object.entries(own)) {
      const general = en.text[key as keyof typeof en.text];
      expect(placeholders(forms(entry).join()), key).toEqual(placeholders(forms(general).join()));
    }
  });

  it('covers every plural form the language uses', () => {
    const { pluralCategories } = new Intl.PluralRules(language).resolvedOptions();
    expect(pluralCategories).toContain('other');
    expect(translatorFor(language)('finalWorth', { count: 3, amount: { money: 10 } })).not.toContain('{');
  });
});

describe('translator', () => {
  it('fills every value a card mentions, in every language', () => {
    for (const language of LANGUAGES) {
      for (const { id, cards } of Object.values(EDITIONS)) {
        for (const card of Object.values(cards).flat()) {
          expect(translatorFor(language, id).card(card.id).text).not.toContain('{');
          expect(placeholders(card.text).length).toBe(Object.keys(cardParams(card.effect)).length);
        }
      }
    }
  });

  it('formats money and nested messages for the reader', () => {
    const message = {
      key: 'logPaidTo',
      params: {
        player: 'Ada',
        other: 'Bo',
        amount: { money: 1290 },
        reason: { key: 'reasonLanding', params: { tile: { tile: 39 } } },
      },
    } as const;
    expect(translatorFor('en').message(message)).toBe('Ada paid $1,290 to Bo for landing on Beacon Promenade');
    expect(translatorFor('fr').message(message)).toMatch(/^Ada paie 1\s290\s\$ à Bo \(arrêt sur Corniche du Phare\)$/);
    expect(translatorFor('ar').message(message)).toContain('كورنيش المنارة');
  });

  it('uses the place names of the edition', () => {
    expect(translatorFor('en', 'city').tile(39)).toBe('Cloudtop Tower');
    expect(translatorFor('en', 'city')('waitLockup')).toBe('In Jail');
    expect(translatorFor('en')('waitLockup')).toBe('In the Lockup');
    expect(translatorFor('en', 'city')('rollDice')).toBe(translatorFor('en')('rollDice'));
  });

  it('picks Arabic plural forms', () => {
    const houses = (count: number) => translatorFor('ar')('houses', { count });
    expect([1, 2, 3].map(houses)).toEqual(['منزل واحد', 'منزلان', '3 منازل']);
  });

  it('falls back to something readable for an unknown key', () => {
    expect(translatorFor('fr')('notAKey' as never)).toBe('notAKey');
  });
});
