import {
  HOTEL_LEVEL,
  getPlayer,
  getProperty,
  houseCost,
  takeoverInterest,
  tilesOwnedBy,
} from '@lanternport/shared';
import type { Debt, GameState, MessageParams, Player, PlayerId, PropertyState, TextKey } from '@lanternport/shared';
import { activePlayers, log, type EngineContext } from './context.ts';

function pay(state: GameState, { debtorId, creditorId, amount }: Debt): void {
  getPlayer(state, debtorId).cash -= amount;
  if (creditorId !== null) getPlayer(state, creditorId).cash += amount;
  else if (state.rules.jackpot) state.bank.jackpot += amount;
}

/** Takes the money now if the player has it, otherwise queues a debt. */
export function charge(state: GameState, ctx: EngineContext, debt: Debt): void {
  if (debt.amount <= 0) return;
  const debtor = getPlayer(state, debt.debtorId);
  const creditor = debt.creditorId === null ? null : getPlayer(state, debt.creditorId);
  const params: MessageParams = {
    player: debtor.name,
    amount: { money: debt.amount },
    reason: debt.reason,
    ...(creditor && { other: creditor.name }),
  };
  if (debtor.cash >= debt.amount) {
    pay(state, debt);
    const [kind, key] = creditor ? (['rent', 'logPaidTo'] as const) : (['fine', 'logPaid'] as const);
    log(state, ctx, kind, key, params, debtor.id, debt.creditorId);
  } else {
    state.debts.push(debt);
    log(state, ctx, 'debt', creditor ? 'logOwesTo' : 'logOwes', params, debtor.id, debt.creditorId);
  }
}

/** Whoever takes over a bankrupt player's mortgaged property owes the bank the interest at once. */
export function chargeTakeover(
  state: GameState,
  ctx: EngineContext,
  player: Player,
  tileIndexes: readonly number[],
): void {
  charge(state, ctx, {
    debtorId: player.id,
    creditorId: null,
    amount: takeoverInterest(state, tileIndexes),
    reason: { key: 'reasonInterest' },
  });
}

export function settleFirstDebt(state: GameState, ctx: EngineContext): void {
  const debt = state.debts.shift();
  if (debt) charge(state, ctx, debt);
}

export function setBuildings(state: GameState, property: PropertyState, level: number): void {
  const houses = (value: number) => (value === HOTEL_LEVEL ? 0 : value);
  const hotels = (value: number) => (value === HOTEL_LEVEL ? 1 : 0);
  state.bank.houses += houses(property.buildings) - houses(level);
  state.bank.hotels += hotels(property.buildings) - hotels(level);
  property.buildings = level;
}

/** Hands everything to the creditor, or back to the bank, and takes the player out of the game. */
export function goBankrupt(
  state: GameState,
  ctx: EngineContext,
  player: Player,
  creditorId: PlayerId | null,
  bankMessage: TextKey = 'logBankrupt',
): void {
  const creditor = creditorId === null ? null : getPlayer(state, creditorId);

  const tiles = tilesOwnedBy(state, player.id);

  for (const tile of tiles) {
    const property = getProperty(state, tile.index);
    if (tile.kind === 'property' && property.buildings > 0) {
      player.cash += (property.buildings * houseCost(tile)) / 2;
      setBuildings(state, property, 0);
    }
    property.ownerId = creditorId;
    if (creditor === null) {
      property.mortgaged = false;
      if (state.rules.auctions) state.auctionQueue.push(tile.index);
    }
  }

  if (creditor) {
    creditor.cash += player.cash;
    creditor.releasePasses.push(...player.releasePasses);
  } else {
    for (const deck of player.releasePasses) state.decks[deck].push(`${deck}-pass`);
  }

  player.cash = 0;
  player.releasePasses = [];
  player.lockupTurns = null;
  player.bankrupt = true;
  state.eliminatedIds.push(player.id);
  state.debts = state.debts.filter(
    (debt) => debt.debtorId !== player.id && debt.creditorId !== player.id,
  );
  if (creditor) {
    const names = { player: player.name, other: creditor.name };
    log(state, ctx, 'bankrupt', 'logBankruptTo', names, player.id, creditor.id);
  } else {
    log(state, ctx, 'bankrupt', bankMessage, { player: player.name }, player.id);
  }

  const remaining = activePlayers(state);
  if (remaining.length === 1) finishGame(state, ctx, remaining[0]!);
  else if (creditor) chargeTakeover(state, ctx, creditor, tiles.map((tile) => tile.index));
}

function finishGame(state: GameState, ctx: EngineContext, winner: Player): void {
  state.status = 'finished';
  state.winnerId = winner.id;
  state.auction = null;
  state.auctionQueue = [];
  state.debts = [];
  state.trades = [];
  state.turn.phase = { type: 'awaitingEndTurn' };
  state.turn.pendingMove = null;
  log(state, ctx, 'win', 'logWin', { player: winner.name }, winner.id);
}
