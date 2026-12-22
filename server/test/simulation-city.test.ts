import { DEFAULT_HOUSE_RULES } from '@lanternport/shared';
import { it } from 'vitest';
import { expectSoundGames } from './simulate.ts';

it('plays whole games in the city edition', () => expectSoundGames({
  ...DEFAULT_HOUSE_RULES,
  edition: 'city',
  jackpot: true,
}), 60_000);
