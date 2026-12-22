import type { EditionCatalog } from '../types.ts';

/** Texts that name places in the valley. French and Arabic have the same keys. */
export const enValleyText: EditionCatalog['text'] = {
  notLockedUp: 'You are not in the Snowbound Hut',
  logLockupDoubles: '{player} is snowed in after rolling three doubles',
  logLockupWatch: 'A blizzard sends {player} to the Snowbound Hut',
  logLockupCard: 'A card sends {player} to the Snowbound Hut',
  logNoRentLockup: '{player} landed on {tile}. {other} is snowed in, so there is no rent',
  ruleNoRent: 'No rent while snowed in',
  ruleNoRentDetail: 'Players stuck in the Snowbound Hut collect no rent',
  logFreeDouble: '{player} rolled a double and left the Snowbound Hut',
  logFreePass: '{player} used a release pass',
  logWin: '{player} owns the valley and wins the game',
  reasonRelease: 'a way out of the Snowbound Hut',
  ruleJackpot: 'Hot Spring jackpot',
  waitLockup: 'In the Snowbound Hut',
  aboutSquare: 'Warm your feet for a while. Nothing happens here.',
  aboutWatch: 'Go straight to the Snowbound Hut. You do not collect your salary on the way.',
  aboutTide: 'Draw a card. Trail Signs tend to move you around the board.',
  aboutTown: 'Draw a card. Lodge Letters tend to move your money.',
  youWin: 'You own the valley',
  playerWins: '{player} owns the valley',
  rulesTurnDouble: 'After a double you roll again. Three doubles in a row send you to the Snowbound Hut.',
  rulesLockup: 'The Snowbound Hut',
};
