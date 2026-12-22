import { it } from 'vitest';
import { expectSoundGames } from './simulate.ts';

it('plays whole games with loose rules', () => expectSoundGames({
  edition: 'harbour',
  startingCash: 2500,
  auctions: false,
  jackpot: true,
  turnTimerSeconds: 30,
  doubleRentOnFullSet: false,
  evenBuilding: false,
  noRentInLockup: false,
}), 60_000);
