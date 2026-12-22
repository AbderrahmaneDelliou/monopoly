import { DEFAULT_HOUSE_RULES } from '@lanternport/shared';
import { it } from 'vitest';
import { expectSoundGames } from './simulate.ts';

it('plays whole games with a jackpot and a turn timer', () => expectSoundGames({
  ...DEFAULT_HOUSE_RULES,
  startingCash: 2000,
  jackpot: true,
  turnTimerSeconds: 60,
}), 60_000);
