/**
 * Read-only rule questions, shared so that the engine and the interface always agree.
 * The engine enforces these. The client uses them only to explain and disable buttons.
 *
 * `...Blocker` functions return why something is not allowed, or `null` when it is.
 */
import { boardOf, getTile, isOwnable, tilesInDistrict } from './board.ts';
import { AUCTION_MIN_INCREMENT, AUCTION_OPENING_BID, FAIR_TRADE_PERCENT, HOTEL_LEVEL, LOCKUP_FEE, MORTGAGE_INTEREST_PERCENT } from './constants.ts';
import { DISTRICTS } from './editions/index.ts';
import type { Message, TextKey } from './i18n/types.ts';
import type {
  AuctionState,
  DistrictId,
  OwnableTile,
  Player,
  PlayerId,
  PropertyState,
  PropertyTile,
  PublicGameState,
  TradeOffer,
  TradeSide,
} from './types.ts';

const because = (key: TextKey): Message => ({ key });

export function getPlayer(state: PublicGameState, id: PlayerId): Player {
  const player = state.players.find((candidate) => candidate.id === id);
  if (!player) throw new RangeError(`No player ${id}`);
  return player;
}

export function getProperty(state: PublicGameState, tileIndex: number): PropertyState {
  const property = state.properties[tileIndex];
  if (!property) throw new RangeError(`Tile ${tileIndex} cannot be owned`);
  return property;
}

export function tilesOwnedBy(state: PublicGameState, playerId: PlayerId): OwnableTile[] {
  return boardOf(state).filter(isOwnable).filter(
    (tile) => getProperty(state, tile.index).ownerId === playerId,
  );
}

export function ownsFullDistrict(
  state: PublicGameState,
  playerId: PlayerId,
  district: DistrictId,
): boolean {
  return tilesInDistrict(district).every(
    (tile) => getProperty(state, tile.index).ownerId === playerId,
  );
}

export function districtHasBuildings(state: PublicGameState, district: DistrictId): boolean {
  return tilesInDistrict(district).some((tile) => getProperty(state, tile.index).buildings > 0);
}

/** The player everyone is waiting for, or `null` during an auction or after the game. */
export function actingPlayerId(state: PublicGameState): PlayerId | null {
  if (state.status === 'finished' || state.turn.phase.type === 'auction') return null;
  if (state.turn.phase.type === 'awaitingDebt') return state.debts[0]?.debtorId ?? null;
  return state.turn.playerId;
}

/** Rent due for landing on a tile. 0 when it is unowned or mortgaged. */
export function rentFor(state: PublicGameState, tile: OwnableTile, diceTotal: number): number {
  const { ownerId, mortgaged, buildings } = getProperty(state, tile.index);
  if (ownerId === null || mortgaged) return 0;

  if (tile.kind === 'property') {
    const base = tile.rent[buildings] ?? 0;
    const doubled =
      buildings === 0 &&
      state.rules.doubleRentOnFullSet &&
      ownsFullDistrict(state, ownerId, tile.district);
    return doubled ? base * 2 : base;
  }

  const owned = tilesOwnedBy(state, ownerId).filter((other) => other.kind === tile.kind).length;
  if (tile.kind === 'transit') return tile.rent[owned - 1] ?? 0;
  return (tile.diceMultiplier[owned - 1] ?? 0) * diceTotal;
}

/** Why the owner gets nothing for a visit, as the log entry that says so, or `null` when rent is due. */
export function noRentReason(state: PublicGameState, tileIndex: number): TextKey | null {
  const { ownerId, mortgaged } = getProperty(state, tileIndex);
  if (mortgaged) return 'logNoRent';
  const lockedUp = ownerId !== null && getPlayer(state, ownerId).lockupTurns !== null;
  return lockedUp && state.rules.noRentInLockup ? 'logNoRentLockup' : null;
}

export function houseCost(tile: PropertyTile): number {
  return DISTRICTS[tile.district].houseCost;
}

export function mortgageInterest(tile: OwnableTile): number {
  return Math.ceil((tile.mortgage * MORTGAGE_INTEREST_PERCENT) / 100);
}

export function unmortgageCost(tile: OwnableTile): number {
  return tile.mortgage + mortgageInterest(tile);
}

/** What taking over a bankrupt player's tiles costs: the interest on every mortgaged one. */
export function takeoverInterest(state: PublicGameState, tileIndexes: readonly number[]): number {
  return tileIndexes.reduce((total, index) => {
    const tile = getTile(state, index);
    return isOwnable(tile) && getProperty(state, index).mortgaged ? total + mortgageInterest(tile) : total;
  }, 0);
}

/** The lowest bid that counts. */
export function minimumBid({ highestBid, highestBidderId }: AuctionState): number {
  return highestBidderId === null ? AUCTION_OPENING_BID : highestBid + AUCTION_MIN_INCREMENT;
}

/** Building and lifting mortgages wait for a calm moment on your own turn. */
function spendingBlocker(state: PublicGameState, playerId: PlayerId): Message | null {
  if (state.turn.playerId !== playerId) return because('waitTurn');
  const phase = state.turn.phase.type;
  if (phase !== 'awaitingRoll' && phase !== 'awaitingEndTurn') return because('finishStep');
  return null;
}

function ownershipBlocker(
  state: PublicGameState,
  playerId: PlayerId,
  tileIndex: number,
): Message | null {
  if (state.status !== 'active') return because('gameOver');
  return state.properties[tileIndex]?.ownerId === playerId ? null : because('notOwner');
}

export function buildBlocker(
  state: PublicGameState,
  playerId: PlayerId,
  tileIndex: number,
): Message | null {
  const notOwned = ownershipBlocker(state, playerId, tileIndex);
  if (notOwned) return notOwned;
  const tile = getTile(state, tileIndex);
  if (tile.kind !== 'property') return because('cannotBuildHere');
  if (!ownsFullDistrict(state, playerId, tile.district)) return because('needDistrict');

  const group = tilesInDistrict(tile.district).map((other) => getProperty(state, other.index));
  if (group.some((property) => property.mortgaged)) return because('districtMortgaged');
  const level = getProperty(state, tileIndex).buildings;
  if (level >= HOTEL_LEVEL) return because('hasHotel');
  if (state.rules.evenBuilding && group.some((property) => property.buildings < level)) {
    return because('buildEvenly');
  }
  if (level === HOTEL_LEVEL - 1 ? state.bank.hotels < 1 : state.bank.houses < 1) {
    return level === HOTEL_LEVEL - 1 ? because('noHotels') : because('noHouses');
  }
  if (getPlayer(state, playerId).cash < houseCost(tile)) return because('notEnoughCash');
  return spendingBlocker(state, playerId);
}

export function sellBlocker(
  state: PublicGameState,
  playerId: PlayerId,
  tileIndex: number,
): Message | null {
  const notOwned = ownershipBlocker(state, playerId, tileIndex);
  if (notOwned) return notOwned;
  const tile = getTile(state, tileIndex);
  const level = getProperty(state, tileIndex).buildings;
  if (tile.kind !== 'property' || level === 0) return because('noBuildings');
  const higher = tilesInDistrict(tile.district).some(
    (other) => getProperty(state, other.index).buildings > level,
  );
  return state.rules.evenBuilding && higher ? because('sellEvenly') : null;
}

/**
 * What one sale does. A hotel normally breaks into four houses. When the bank is short of houses
 * it breaks into as many as there are, and the rest are sold too, so a debtor is never stuck.
 */
export function saleOutcome(state: PublicGameState, tile: PropertyTile) {
  const level = getProperty(state, tile.index).buildings;
  const newLevel = level === HOTEL_LEVEL ? Math.min(HOTEL_LEVEL - 1, state.bank.houses) : level - 1;
  return { newLevel, refund: ((level - newLevel) * houseCost(tile)) / 2 };
}

export function mortgageBlocker(
  state: PublicGameState,
  playerId: PlayerId,
  tileIndex: number,
): Message | null {
  const notOwned = ownershipBlocker(state, playerId, tileIndex);
  if (notOwned) return notOwned;
  const tile = getTile(state, tileIndex);
  if (getProperty(state, tileIndex).mortgaged) return because('alreadyMortgaged');
  if (tile.kind === 'property' && districtHasBuildings(state, tile.district)) {
    return because('sellBuildingsFirst');
  }
  return null;
}

export function unmortgageBlocker(
  state: PublicGameState,
  playerId: PlayerId,
  tileIndex: number,
): Message | null {
  const notOwned = ownershipBlocker(state, playerId, tileIndex);
  if (notOwned) return notOwned;
  const tile = getTile(state, tileIndex);
  if (!isOwnable(tile) || !getProperty(state, tileIndex).mortgaged) return because('notMortgaged');
  if (getPlayer(state, playerId).cash < unmortgageCost(tile)) return because('notEnoughCash');
  return spendingBlocker(state, playerId);
}

export function tradeTileBlocker(
  state: PublicGameState,
  playerId: PlayerId,
  tileIndex: number,
): Message | null {
  const notOwned = ownershipBlocker(state, playerId, tileIndex);
  if (notOwned) return notOwned;
  if (getProperty(state, tileIndex).mortgaged) return because('liftMortgageFirst');
  const tile = getTile(state, tileIndex);
  return tile.kind === 'property' && districtHasBuildings(state, tile.district)
    ? because('sellBuildingsFirst')
    : null;
}

/** Can this player hand over everything on this side of a trade? */
export function tradeSideBlocker(
  state: PublicGameState,
  playerId: PlayerId,
  side: TradeSide,
): Message | null {
  const player = getPlayer(state, playerId);
  if (player.bankrupt) return { key: 'playerOut', params: { player: player.name } };
  if (side.cash > player.cash) return { key: 'playerShort', params: { player: player.name, amount: { money: side.cash } } };
  if (side.releasePasses > player.releasePasses.length) {
    return { key: 'playerPasses', params: { player: player.name } };
  }
  if (new Set(side.tiles).size !== side.tiles.length) return because('tileTwice');
  for (const tileIndex of side.tiles) {
    const blocker = tradeTileBlocker(state, playerId, tileIndex);
    if (blocker) return { key: 'tileProblem', params: { tile: { tile: tileIndex }, problem: blocker } };
  }
  return null;
}

/** Can this trade happen as it stands? */
export function tradeBlocker(
  state: PublicGameState,
  { fromId, toId, give, receive }: Pick<TradeOffer, 'fromId' | 'toId' | 'give' | 'receive'>,
): Message | null {
  if (isEmptySide(give) && isEmptySide(receive)) return because('tradeEmpty');
  return (
    tradeSideBlocker(state, fromId, give) ??
    tradeSideBlocker(state, toId, receive) ??
    giftBlocker(give, receive) ??
    cheapSaleBlocker(state, give, receive) ??
    cheapSaleBlocker(state, receive, give)
  );
}

const isCashOnly = (side: TradeSide) => side.tiles.length === 0 && side.releasePasses === 0;

/** Nobody hands over something for nothing, not even for a token amount. */
function giftBlocker(give: TradeSide, receive: TradeSide): Message | null {
  if (isEmptySide(give) || isEmptySide(receive)) return because('tradeOneSided');
  return isCashOnly(give) && isCashOnly(receive) ? because('tradeCashForCash') : null;
}

/** Land that is not swapped for other land costs at least what it is worth. */
function cheapSaleBlocker(state: PublicGameState, sold: TradeSide, paid: TradeSide): Message | null {
  if (sold.tiles.length === 0 || paid.tiles.length > 0) return null;
  const lowest = sideValue(state, sold);
  return sideValue(state, paid) < lowest ? { key: 'tradeTooCheap', params: { amount: { money: lowest } } } : null;
}

/** The listed price, less what it takes to pay back the bank while it is mortgaged. */
export function landValue(state: PublicGameState, tile: OwnableTile): number {
  return getProperty(state, tile.index).mortgaged ? tile.price - tile.mortgage : tile.price;
}

/** What one side of a trade is worth in cash. A release pass counts as the payment it saves. */
export function sideValue(state: PublicGameState, side: TradeSide): number {
  const land = side.tiles.reduce((total, index) => {
    const tile = getTile(state, index);
    return isOwnable(tile) ? total + landValue(state, tile) : total;
  }, 0);
  return side.cash + side.releasePasses * LOCKUP_FEE + land;
}

/** Who gets clearly less than they give, if anyone. Only a warning: full districts can be worth it. */
export function tradeLoser(
  state: PublicGameState,
  { fromId, toId, give, receive }: Pick<TradeOffer, 'fromId' | 'toId' | 'give' | 'receive'>,
): PlayerId | null {
  if (isEmptySide(give) || isEmptySide(receive)) return null;
  const [given, gained] = [sideValue(state, give), sideValue(state, receive)];
  const isUnfair = Math.min(given, gained) * 100 < Math.max(given, gained) * FAIR_TRADE_PERCENT;
  if (!isUnfair) return null;
  return given > gained ? fromId : toId;
}

export function isEmptySide(side: TradeSide): boolean {
  return side.cash === 0 && side.tiles.length === 0 && side.releasePasses === 0;
}

/** Cash, plus properties at price (half if mortgaged), plus buildings at what they cost. */
export function netWorth(state: PublicGameState, playerId: PlayerId): number {
  return tilesOwnedBy(state, playerId).reduce((total, tile) => {
    const { buildings } = getProperty(state, tile.index);
    const built = tile.kind === 'property' ? buildings * houseCost(tile) : 0;
    return total + landValue(state, tile) + built;
  }, getPlayer(state, playerId).cash);
}
