/** The rules as players read them. Numbers come from the constants and the board, so they cannot go out of date. */
import { JACKPOT_INDEX, START_INDEX, boardOf } from './board.ts';
import {
  AUCTION_EXTEND_SECONDS,
  AUCTION_MIN_INCREMENT,
  AUCTION_OPENING_BID,
  AUCTION_SECONDS,
  HOTEL_LEVEL,
  HOTEL_SUPPLY,
  HOUSE_SUPPLY,
  LOCKUP_FEE,
  MAX_LOCKUP_TURNS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  MORTGAGE_INTEREST_PERCENT,
  START_SALARY,
} from './constants.ts';
import type { Message, MessageParams, TextKey } from './i18n/types.ts';
import type { HouseRules, Tile } from './types.ts';

export interface RuleSection {
  title: TextKey;
  lines: Message[];
}

const say = (key: TextKey, params?: MessageParams): Message => ({ key, ...(params && { params }) });

export function rulebook(rules: HouseRules): RuleSection[] {
  const board = boardOf({ rules });
  const first = <Kind extends Tile['kind']>(kind: Kind) =>
    board.find((tile): tile is Extract<Tile, { kind: Kind }> => tile.kind === kind)!;
  const [one, two, three, four] = first('transit').rent;
  const [single, both] = first('utility').diceMultiplier;
  const start = { tile: START_INDEX };
  const jackpot = { tile: JACKPOT_INDEX };

  return [
    {
      title: 'rulesGoal',
      lines: [
        say('rulesGoalWin'),
        say('rulesGoalStart', { min: MIN_PLAYERS, max: MAX_PLAYERS, amount: { money: rules.startingCash }, tile: start }),
        say('rulesGoalOrder'),
      ],
    },
    {
      title: 'rulesTurn',
      lines: [
        say('rulesTurnRoll'),
        say('rulesTurnSalary', { tile: start, amount: { money: START_SALARY } }),
        say('rulesTurnDouble'),
        say('rulesTurnEnd'),
        rules.turnTimerSeconds === null
          ? say('rulesTurnNoTimer')
          : say('rulesTurnTimer', { count: rules.turnTimerSeconds }),
      ],
    },
    {
      title: 'rulesBuying',
      lines: [
        say('rulesBuyingOffer'),
        ...(rules.auctions
          ? [
              say('rulesBuyingAuction'),
              say('rulesBuyingBids', { amount: { money: AUCTION_OPENING_BID }, step: { money: AUCTION_MIN_INCREMENT } }),
              say('rulesBuyingClock', { first: AUCTION_SECONDS, next: AUCTION_EXTEND_SECONDS }),
            ]
          : [say('rulesBuyingNoAuction')]),
      ],
    },
    {
      title: 'rent',
      lines: [
        say('rulesRentPay'),
        ...(rules.doubleRentOnFullSet ? [say('rulesRentDouble')] : []),
        say('rulesRentTransit', {
          one: { money: one! },
          two: { money: two! },
          three: { money: three! },
          four: { money: four! },
        }),
        say('rulesRentUtility', { one: single!, both: both! }),
        say('rulesRentMortgaged'),
      ],
    },
    {
      title: 'rulesBuildings',
      lines: [
        say('rulesBuildingsNeed'),
        say('rulesBuildingsHotel', { count: HOTEL_LEVEL - 1 }),
        say(rules.evenBuilding ? 'rulesBuildingsEven' : 'rulesBuildingsFree'),
        say('rulesBuildingsSupply', { houses: HOUSE_SUPPLY, hotels: HOTEL_SUPPLY }),
        say('rulesBuildingsSell'),
      ],
    },
    {
      title: 'rulesMortgages',
      lines: [
        say('rulesMortgagesTake'),
        say('rulesMortgagesLift', { percent: MORTGAGE_INTEREST_PERCENT }),
      ],
    },
    {
      title: 'rulesTrades',
      lines: [say('rulesTradesWhat'), say('rulesTradesFair'), say('rulesTradesWhen'), say('rulesTradesBuildings'), say('rulesTradesMortgaged')],
    },
    {
      title: 'rulesLockup',
      lines: [
        say('rulesLockupSent'),
        say('rulesLockupOut', { amount: { money: LOCKUP_FEE } }),
        say('rulesLockupTries', { max: MAX_LOCKUP_TURNS, amount: { money: LOCKUP_FEE } }),
        say(rules.noRentInLockup ? 'rulesLockupNoRent' : 'rulesLockupInside'),
      ],
    },
    {
      title: 'rulesSpaces',
      lines: [
        say('rulesSpacesCards', { first: { deck: 'tide' }, second: { deck: 'town' } }),
        say('rulesSpacesPass'),
        rules.jackpot ? say('rulesSpacesJackpot', { tile: jackpot }) : say('rulesSpacesTax', { tile: jackpot }),
      ],
    },
    {
      title: 'rulesDebts',
      lines: [
        say('rulesDebtsRaise'),
        say('rulesDebtsPlayer', { percent: MORTGAGE_INTEREST_PERCENT }),
        say(rules.auctions ? 'rulesDebtsBankAuction' : 'rulesDebtsBank'),
        say('rulesDebtsLeave'),
        say('rulesDebtsRemoved'),
        say('rulesDebtsWatch'),
      ],
    },
  ];
}
