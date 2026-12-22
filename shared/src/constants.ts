import type { HouseRules } from './types.ts';

export const GAME_NAME = 'Lanternport';

/** Bump whenever the socket contract changes in a way an older client cannot handle. */
export const PROTOCOL_VERSION = 9;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;

export const START_SALARY = 200;
export const LOCKUP_FEE = 50;
export const MAX_LOCKUP_TURNS = 3;
export const DOUBLES_TO_LOCKUP = 3;

/** Bank supply. A hotel replaces four houses, which go back to the bank. */
export const HOUSE_SUPPLY = 32;
export const HOTEL_SUPPLY = 12;
/** `PropertyState.buildings` value that means a hotel. 1 to 4 are houses. */
export const HOTEL_LEVEL = 5;

/**
 * Added to the mortgage value when a mortgage is lifted. Whoever takes over a
 * bankrupt player's mortgaged property also pays it once. A whole percentage, to avoid rounding errors.
 */
export const MORTGAGE_INTEREST_PERCENT = 10;

/** Time to place the first bid. */
export const AUCTION_SECONDS = 15;
/** A bid always leaves the others at least this long to answer. */
export const AUCTION_EXTEND_SECONDS = 8;
export const AUCTION_OPENING_BID = 50;
export const AUCTION_MIN_INCREMENT = 10;

/** A trade gets a warning when one side is worth less than this share of the other. */
export const FAIR_TRADE_PERCENT = 75;
export const MAX_OPEN_TRADES = 3;
export const LOG_LIMIT = 80;
export const NAME_MAX_LENGTH = 16;
export const CHAT_MAX_LENGTH = 200;
/** Chat messages a room remembers, for people who come back. */
export const CHAT_LIMIT = 100;
/** One player may send this many messages within this many milliseconds. */
export const CHAT_BURST = 5;
export const CHAT_BURST_MS = 6000;
/** People who may watch one room without a seat. */
export const MAX_WATCHERS = 20;
export const ERROR_REPORT_MAX_LENGTH = 2000;

/** The most wins or losses a player can arrive with. */
export const MAX_COUNTED_GAMES = 9999;

export const ROOM_CODE_LENGTH = 4;
/** Letters only, without I and O, so codes survive being read aloud. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export const STARTING_CASH_OPTIONS = [1500, 2000, 2500] as const;
export const TURN_TIMER_OPTIONS = [null, 30, 60] as const;

export const DEFAULT_HOUSE_RULES: HouseRules = {
  edition: 'harbour',
  startingCash: 1500,
  auctions: true,
  jackpot: false,
  turnTimerSeconds: null,
  doubleRentOnFullSet: true,
  evenBuilding: true,
  noRentInLockup: true,
};

export const PLAYER_COLORS = [
  'amber',
  'coral',
  'sky',
  'mint',
  'violet',
  'rose',
  'lime',
  'cyan',
  'white',
  'brown',
] as const;

/** Original token set: things from around a harbour town, then from a big city. Any edition can use all. */
export const TOKENS = [
  'lantern',
  'anchor',
  'teacup',
  'gull',
  'compass',
  'bicycle',
  'sailboat',
  'beetle',
  'tower',
  'camera',
  'headphones',
  'pizza',
  'umbrella',
  'guitar',
  'glasses',
  'newspaper',
] as const;

export const EMOTES = [
  'wave', 'laugh', 'gasp', 'cry', 'fire', 'clap', 'think', 'deal',
  'thumbsUp', 'thumbsDown', 'heart', 'party', 'cool', 'angry', 'sweat', 'sleep',
  'money', 'broke', 'luck', 'rocket', 'crown', 'eyes', 'please', 'skull',
] as const;
