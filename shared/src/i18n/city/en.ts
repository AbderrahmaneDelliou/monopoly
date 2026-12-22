import type { EditionCatalog } from '../types.ts';

/** Texts that name places in the city. French and Arabic have the same keys. */
export const enCityText: EditionCatalog['text'] = {
  notLockedUp: 'You are not in Jail',
  logLockupDoubles: '{player} went to Jail for rolling three doubles',
  logLockupWatch: '{player} was pulled over and went to Jail',
  logLockupCard: '{player} went to Jail thanks to a card',
  logNoRentLockup: '{player} landed on {tile}. {other} is in Jail, so there is no rent',
  ruleNoRent: 'No rent while in Jail',
  ruleNoRentDetail: 'Players in Jail collect no rent. Visitors do',
  logFreeDouble: '{player} rolled a double and left Jail',
  logFreePass: '{player} used a release pass',
  logWin: '{player} owns the city and wins the game',
  reasonRelease: 'release from Jail',
  ruleJackpot: 'Fountain Park jackpot',
  waitLockup: 'In Jail',
  rulesTurnDouble: 'After a double you roll again. Three doubles in a row send you to Jail.',
  rulesLockup: 'Jail',
  aboutSquare: 'Sit by the fountain for a while. Nothing happens here.',
  aboutWatch: 'Go straight to Jail. You do not collect your salary on the way.',
  aboutTide: 'Draw a card. Street Talk tends to move you around the board.',
  aboutTown: 'Draw a card. The City Desk tends to move your money.',
  youWin: 'You own the city',
  playerWins: '{player} owns the city',
};
