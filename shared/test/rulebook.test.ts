import { describe, expect, it } from 'vitest';
import {
  DEFAULT_HOUSE_RULES,
  EDITION_IDS,
  LANGUAGES,
  rulebook,
  translatorFor,
  type HouseRules,
  type TextKey,
} from '../src/index.ts';
import { enText } from '../src/i18n/en.ts';

const ALL_ON: HouseRules = { ...DEFAULT_HOUSE_RULES, auctions: true, jackpot: true, doubleRentOnFullSet: true, evenBuilding: true, noRentInLockup: true, turnTimerSeconds: 30 };
const ALL_OFF: HouseRules = { ...DEFAULT_HOUSE_RULES, auctions: false, jackpot: false, doubleRentOnFullSet: false, evenBuilding: false, noRentInLockup: false, turnTimerSeconds: null };
const keys = (rules: HouseRules) => rulebook(rules).flatMap(({ title, lines }) => [title, ...lines.map((line) => line.key)]);

describe('rulebook', () => {
  it.each(LANGUAGES.flatMap((language) => EDITION_IDS.map((edition) => [language, edition] as const)))(
    'fills every value in %s for %s',
    (language, edition) => {
      const t = translatorFor(language, edition);
      for (const rules of [ALL_ON, ALL_OFF]) {
        for (const { lines } of rulebook({ ...rules, edition })) {
          for (const line of lines) expect(t.message(line), line.key).not.toMatch(/[{}]|undefined|NaN/);
        }
      }
    },
  );

  it('follows the house rules of the room', () => {
    expect(keys(ALL_ON)).toEqual(expect.arrayContaining(['rulesBuyingAuction', 'rulesRentDouble', 'rulesSpacesJackpot', 'rulesLockupNoRent', 'rulesTurnTimer']));
    expect(keys(ALL_OFF)).toEqual(expect.arrayContaining(['rulesBuyingNoAuction', 'rulesBuildingsFree', 'rulesSpacesTax', 'rulesDebtsBank']));
    expect(keys(ALL_OFF)).not.toContain('rulesRentDouble');
  });

  it('uses every rule text somewhere', () => {
    const used = new Set<TextKey>([...keys(ALL_ON), ...keys(ALL_OFF)]);
    const headings = ['rules', 'rulesTitle', 'rulesRoom', 'rulesUsual'];
    const written = Object.keys(enText).filter((key) => key.startsWith('rules') && !headings.includes(key));
    expect(written.filter((key) => !used.has(key as TextKey))).toEqual([]);
  });
});
