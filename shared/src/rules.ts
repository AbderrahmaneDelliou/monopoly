/**
 * Read-only rule questions, shared so that the engine and the interface always agree.
 * The engine enforces these. The client uses them only to explain and disable buttons.
 *
 * `...Blocker` functions return why something is not allowed, or `null` when it is.
 */
import { boardOf, getTile, isOwnable, tilesInDistrict } from './board.ts';
import { HOTEL_LEVEL, MORTGAGE_INTEREST_PERCENT } from './constants.ts';
import { DISTRICTS } from './editions/index.ts';
import type { Message, TextKey } from './i18n/types.ts';
import type {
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

export function houseCost(tile: PropertyTile): number {
  return DISTRICTS[tile.district].houseCost;
}

export function mortgageInterest(tile: OwnableTile): number {
  return Math.ceil((tile.mortgage * MORTGAGE_INTEREST_PERCENT) / 100);
}

export function unmortgageCost(tile: OwnableTile): number {
  return tile.mortgage + mortgageInterest(tile);
}

/** What someone pays the bank on receiving these tiles: the interest on every mortgaged one. */
export function takeoverInterest(state: PublicGameState, tileIndexes: readonly number[]): number {
  return tileIndexes.reduce((total, index) => {
    const tile = getTile(state, index);
    return isOwnable(tile) && getProperty(state, index).mortgaged ? total + mortgageInterest(tile) : total;
  }, 0);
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

/** Can this trade happen as it stands, including the interest on mortgaged property that changes hands? */
export function tradeBlocker(
  state: PublicGameState,
  { fromId, toId, give, receive }: Pick<TradeOffer, 'fromId' | 'toId' | 'give' | 'receive'>,
): Message | null {
  if (isEmptySide(give) && isEmptySide(receive)) return because('tradeEmpty');
  const problem = tradeSideBlocker(state, fromId, give) ?? tradeSideBlocker(state, toId, receive);
  if (problem) return problem;
  for (const [id, gives, gets] of [[fromId, give, receive], [toId, receive, give]] as const) {
    const player = getPlayer(state, id);
    const interest = takeoverInterest(state, gets.tiles);
    if (player.cash - gives.cash + gets.cash < interest) {
      return { key: 'interestShort', params: { player: player.name, amount: { money: interest } } };
    }
  }
  return null;
}

export function isEmptySide(side: TradeSide): boolean {
  return side.cash === 0 && side.tiles.length === 0 && side.releasePasses === 0;
}

/** Cash, plus properties at price (half if mortgaged), plus buildings at what they cost. */
export function netWorth(state: PublicGameState, playerId: PlayerId): number {
  return tilesOwnedBy(state, playerId).reduce((total, tile) => {
    const { mortgaged, buildings } = getProperty(state, tile.index);
    const built = tile.kind === 'property' ? buildings * houseCost(tile) : 0;
    return total + (mortgaged ? tile.price - tile.mortgage : tile.price) + built;
  }, getPlayer(state, playerId).cash);
}
