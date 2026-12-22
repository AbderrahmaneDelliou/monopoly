import { DEFAULT_HOUSE_RULES } from '@lanternport/shared';
import { it } from 'vitest';
import { expectSoundGames } from './simulate.ts';

it('plays whole games with the default rules', () => expectSoundGames(DEFAULT_HOUSE_RULES), 60_000);
