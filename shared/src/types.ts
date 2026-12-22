import type {
  EMOTES,
  PLAYER_COLORS,
  STARTING_CASH_OPTIONS,
  TOKENS,
  TURN_TIMER_OPTIONS,
} from './constants.ts';
import type { Message } from './i18n/types.ts';

// ---------------------------------------------------------------------------
// Board
// ---------------------------------------------------------------------------

export type EditionId = 'harbour' | 'city' | 'valley' | 'bridges';

export type DistrictId =
  | 'kilnside'
  | 'netmakers'
  | 'orchard'
  | 'glassworks'
  | 'theatre'
  | 'observatory'
  | 'botanic'
  | 'lighthouse'
  | 'thrift'
  | 'foodtruck'
  | 'garment'
  | 'record'
  | 'campus'
  | 'press'
  | 'startup'
  | 'skyline'
  | 'toadstool'
  | 'meadow'
  | 'pears'
  | 'trout'
  | 'pines'
  | 'swallows'
  | 'crags'
  | 'moonrise'
  | 'river'
  | 'blossom'
  | 'cedar'
  | 'medina'
  | 'towers'
  | 'centre'
  | 'copper'
  | 'gardens';

export interface District {
  id: DistrictId;
  name: string;
  /** Strip colour. Each district also has a glyph, so colour is never the only cue. */
  color: string;
  glyph: string;
  houseCost: number;
}

/** The two deck places on the board. Each edition gives them its own names and cards. */
export type DeckId = 'tide' | 'town';

interface TileBase {
  /** Position on the board, 0 to 39, in the direction of play. */
  index: number;
  name: string;
}

/** Rent for: bare lot, 1 house, 2 houses, 3 houses, 4 houses, hotel. */
export type RentTable = readonly [number, number, number, number, number, number];

export interface PropertyTile extends TileBase {
  kind: 'property';
  district: DistrictId;
  price: number;
  mortgage: number;
  rent: RentTable;
}

export interface TransitTile extends TileBase {
  kind: 'transit';
  price: number;
  mortgage: number;
  /** Rent when the owner holds 1, 2, 3 or 4 transit tiles. */
  rent: readonly [number, number, number, number];
}

export interface UtilityTile extends TileBase {
  kind: 'utility';
  price: number;
  mortgage: number;
  /** Multiplier on the dice total when the owner holds 1 or 2 utilities. */
  diceMultiplier: readonly [number, number];
}

export interface TaxTile extends TileBase {
  kind: 'tax';
  amount: number;
}

export interface CardTile extends TileBase {
  kind: 'card';
  deck: DeckId;
}

export interface CornerTile extends TileBase {
  kind: 'start' | 'lockup' | 'jackpot' | 'goToLockup';
}

export type OwnableTile = PropertyTile | TransitTile | UtilityTile;
export type Tile = OwnableTile | TaxTile | CardTile | CornerTile;

// ---------------------------------------------------------------------------
// Players and rules
// ---------------------------------------------------------------------------

export type PlayerId = string;
export type PlayerColor = (typeof PLAYER_COLORS)[number];
export type TokenId = (typeof TOKENS)[number];
export type EmoteId = (typeof EMOTES)[number];

export interface HouseRules {
  /** Which places, prices and cards the game uses. */
  edition: EditionId;
  startingCash: (typeof STARTING_CASH_OPTIONS)[number];
  /** Declined properties go to auction. */
  auctions: boolean;
  /** Taxes and fines build a pot, won by landing on the jackpot corner. */
  jackpot: boolean;
  /** `null` means no limit. */
  turnTimerSeconds: (typeof TURN_TIMER_OPTIONS)[number];
  doubleRentOnFullSet: boolean;
  evenBuilding: boolean;
  /** Whoever is locked up collects no rent. A visit does not count. */
  noRentInLockup: boolean;
}

/** Everything here is public. Session tokens live only in the server's room store. */
export interface Player {
  id: PlayerId;
  name: string;
  color: PlayerColor;
  token: TokenId;
  cash: number;
  position: number;
  /** `null` when free, otherwise failed attempts to roll out so far. */
  lockupTurns: number | null;
  /** Release passes held, by the deck each one returns to when used. */
  releasePasses: DeckId[];
  bankrupt: boolean;
  connected: boolean;
}

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------

export interface PropertyState {
  ownerId: PlayerId | null;
  mortgaged: boolean;
  /** 0 to 4 houses, 5 is a hotel. Always 0 for transit and utility tiles. */
  buildings: number;
}

export type DiceRoll = readonly [number, number];

export type TurnPhase =
  | { type: 'awaitingRoll' }
  | { type: 'awaitingPurchase'; tileIndex: number }
  | { type: 'auction' }
  /** The first entry in `GameState.debts` must be settled before play goes on. */
  | { type: 'awaitingDebt' }
  | { type: 'awaitingEndTurn' };

/** Money a player owes but could not cover from cash. The debtor may not be the current player. */
export interface Debt {
  debtorId: PlayerId;
  amount: number;
  /** `null` means the bank. */
  creditorId: PlayerId | null;
  reason: Message;
}

export interface TurnState {
  number: number;
  playerId: PlayerId;
  phase: TurnPhase;
  hasRolled: boolean;
  lastRoll: DiceRoll | null;
  /** Consecutive doubles this turn, 0 when the last roll earns no extra roll. */
  doublesCount: number;
  /** Steps still to take once a debt is settled, after a third failed roll in the lockup. */
  pendingMove: number | null;
  /** Server time in ms when the timer runs out, or `null` when it is off. */
  deadline: number | null;
}

export interface AuctionState {
  tileIndex: number;
  /** 0 until someone bids. */
  highestBid: number;
  highestBidderId: PlayerId | null;
  /** Players still able to bid. */
  activeBidderIds: PlayerId[];
  /** Server time in ms. A late bid extends it. */
  endsAt: number;
}

export interface TradeSide {
  cash: number;
  /** Board indexes of the tiles offered. */
  tiles: number[];
  releasePasses: number;
}

/** An open offer. Answered offers are removed and recorded in the log. */
export interface TradeOffer {
  id: string;
  fromId: PlayerId;
  toId: PlayerId;
  /** What `fromId` hands over. */
  give: TradeSide;
  /** What `fromId` asks for in return. */
  receive: TradeSide;
  isCounter: boolean;
  createdAt: number;
}

export interface BankState {
  houses: number;
  hotels: number;
  jackpot: number;
}

/** One token movement, so clients can animate how a player got where they are. */
export interface Move {
  playerId: PlayerId;
  from: number;
  to: number;
  /** `walk` steps forward, `back` steps backward, `jump` goes straight there. */
  mode: 'walk' | 'back' | 'jump';
  viaCard: boolean;
}

export interface DrawnCard {
  /** Goes up by one with every card drawn. */
  id: number;
  playerId: PlayerId;
  deck: DeckId;
  cardId: string;
}

/** Drives the feed, the notifications and the sound effects. */
export type LogKind =
  | 'turn'
  | 'roll'
  | 'salary'
  | 'buy'
  | 'rent'
  | 'noRent'
  | 'fine'
  | 'income'
  | 'card'
  | 'jackpot'
  | 'lockup'
  | 'release'
  | 'build'
  | 'sell'
  | 'mortgage'
  | 'auction'
  | 'bid'
  | 'debt'
  | 'tradeOffer'
  | 'tradeDone'
  | 'tradeDeclined'
  | 'bankrupt'
  | 'win';

export interface LogEntry {
  id: number;
  at: number;
  kind: LogKind;
  playerId: PlayerId | null;
  /** The other player involved, such as the receiver of a trade offer. */
  targetId: PlayerId | null;
  message: Message;
}

/** Card ids in draw order. Server only: a client that sees this knows the future. */
export type DeckState = Record<DeckId, string[]>;

export type GameStatus = 'active' | 'finished';

/** The full, authoritative state. Never send it to a client; send `PublicGameState`. */
export interface GameState {
  status: GameStatus;
  rules: HouseRules;
  /** In turn order. */
  players: Player[];
  /** Keyed by board index, ownable tiles only. */
  properties: Record<number, PropertyState>;
  bank: BankState;
  turn: TurnState;
  auction: AuctionState | null;
  /** Tiles waiting to be auctioned after a bankruptcy to the bank. */
  auctionQueue: number[];
  debts: Debt[];
  trades: TradeOffer[];
  decks: DeckState;
  log: LogEntry[];
  /** Goes up with every dice roll. */
  rollCount: number;
  /** Movements caused by the latest change only. */
  moves: Move[];
  lastCard: DrawnCard | null;
  /** Players who are out, first to fall first. */
  eliminatedIds: PlayerId[];
  winnerId: PlayerId | null;
  /** Goes up by one on every change, so clients can drop stale snapshots. */
  version: number;
}

export type PublicGameState = Omit<GameState, 'decks'>;

/** Everything a player can ask the engine to do. The engine validates every one. */
export type GameAction =
  | { type: 'roll' }
  | { type: 'buy' }
  | { type: 'decline' }
  | { type: 'bid'; amount: number }
  | { type: 'passAuction' }
  | { type: 'payLockupFee' }
  | { type: 'useReleasePass' }
  | { type: 'build'; tileIndex: number }
  | { type: 'sellBuilding'; tileIndex: number }
  | { type: 'mortgage'; tileIndex: number }
  | { type: 'unmortgage'; tileIndex: number }
  | { type: 'settleDebt' }
  | { type: 'declareBankruptcy' }
  | { type: 'proposeTrade'; toId: PlayerId; give: TradeSide; receive: TradeSide }
  | { type: 'counterTrade'; tradeId: string; give: TradeSide; receive: TradeSide }
  | { type: 'acceptTrade'; tradeId: string }
  | { type: 'declineTrade'; tradeId: string }
  | { type: 'cancelTrade'; tradeId: string }
  | { type: 'endTurn' };
