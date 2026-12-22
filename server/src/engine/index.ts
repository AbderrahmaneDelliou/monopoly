import {
  AUCTION_EXTEND_SECONDS,
  EDITIONS,
  HOTEL_SUPPLY,
  HOUSE_SUPPLY,
  MAX_PLAYERS,
  MIN_PLAYERS,
  START_INDEX,
  actingPlayerId,
  getPlayer,
  getProperty,
  isOwnable,
  mortgageBlocker,
  sellBlocker,
  tilesOwnedBy,
} from '@lanternport/shared';
import type {
  DeckId,
  GameAction,
  GameState,
  HouseRules,
  PlayerColor,
  PlayerId,
  PublicGameState,
  TokenId,
} from '@lanternport/shared';
import { closeAuctionAndContinue, perform } from './actions.ts';
import { isAuctionDecided } from './auction.ts';
import { RuleError, assertRule, log, shuffled, type EngineContext } from './context.ts';
import { goBankrupt } from './money.ts';
import { pruneTrades } from './trade.ts';
import { continueTurn } from './turn.ts';

export { RuleError, type EngineContext } from './context.ts';

/** Extra time on the turn timer after a roll, while clients play the animation. */
const ANIMATION_GRACE_MS = 6500;

export interface Seat {
  id: PlayerId;
  name: string;
  color: PlayerColor;
  token: TokenId;
}

export function createGame(
  seats: readonly Seat[],
  rules: HouseRules,
  ctx: EngineContext,
): GameState {
  assertRule(
    seats.length >= MIN_PLAYERS && seats.length <= MAX_PLAYERS,
    'playersNeeded',
    { min: MIN_PLAYERS, max: MAX_PLAYERS },
  );
  const edition = EDITIONS[rules.edition];
  const deck = (id: DeckId) =>
    shuffled(
      edition.cards[id].map((card) => card.id),
      ctx.random,
    );
  const players = shuffled(seats, ctx.random).map((seat) => ({
    ...seat,
    cash: rules.startingCash,
    position: START_INDEX,
    lockupTurns: null,
    releasePasses: [],
    bankrupt: false,
    connected: true,
  }));
  const first = players[0]!;
  const state: GameState = {
    status: 'active',
    rules: { ...rules },
    players,
    properties: Object.fromEntries(
      edition.board.filter(isOwnable).map((tile) => [
        tile.index,
        { ownerId: null, mortgaged: false, buildings: 0 },
      ]),
    ),
    bank: { houses: HOUSE_SUPPLY, hotels: HOTEL_SUPPLY, jackpot: 0 },
    turn: {
      number: 1,
      playerId: first.id,
      phase: { type: 'awaitingRoll' },
      hasRolled: false,
      lastRoll: null,
      doublesCount: 0,
      pendingMove: null,
      deadline: null,
    },
    auction: null,
    auctionQueue: [],
    debts: [],
    trades: [],
    decks: { tide: deck('tide'), town: deck('town') },
    log: [],
    rollCount: 0,
    moves: [],
    lastCard: null,
    eliminatedIds: [],
    winnerId: null,
    version: 1,
  };
  log(state, ctx, 'turn', 'logFirst', { player: first.name }, first.id);
  restartTurnTimer(state, ctx);
  return state;
}

/** Runs a change on a copy, so a rejected action leaves the original untouched. */
function update(
  state: GameState,
  ctx: EngineContext,
  change: (draft: GameState) => void,
): GameState {
  const draft = structuredClone(state);
  draft.moves = [];
  change(draft);
  pruneTrades(draft);
  if (stepKey(draft) !== stepKey(state)) restartTurnTimer(draft, ctx);
  draft.version += 1;
  return draft;
}

/** Changes whenever the game starts waiting for something new. */
function stepKey(state: GameState): string {
  const { turn, rollCount, debts, status } = state;
  return [status, turn.number, turn.phase.type, rollCount, debts.length].join();
}

export function restartTurnTimer(state: GameState, ctx: EngineContext): void {
  const seconds = state.rules.turnTimerSeconds;
  const waiting = actingPlayerId(state) !== null;
  const grace = state.moves.length > 0 ? ANIMATION_GRACE_MS : 0;
  state.turn.deadline =
    seconds === null || !waiting ? null : ctx.now + seconds * 1000 + grace;
}

/** Applies one player's action, or throws a `RuleError` that explains why not. */
export function applyAction(
  state: GameState,
  playerId: PlayerId,
  action: GameAction,
  ctx: EngineContext,
): GameState {
  assertRule(state.status === 'active', 'gameOver');
  return update(state, ctx, (draft) => {
    const player = draft.players.find((candidate) => candidate.id === playerId);
    assertRule(player, 'notInGame');
    assertRule(!player.bankrupt, 'youAreOut');
    perform(draft, ctx, player, action);
  });
}

/** Closes an auction or plays for someone whose time ran out. `null` if nothing is due. */
export function advanceClock(state: GameState, ctx: EngineContext): GameState | null {
  if (state.status === 'finished') return null;
  if (state.auction) {
    return ctx.now >= state.auction.endsAt
      ? update(state, ctx, (draft) => closeAuctionAndContinue(draft, ctx))
      : null;
  }
  const { deadline } = state.turn;
  return deadline !== null && ctx.now >= deadline ? autoPlay(state, ctx) : null;
}

/** Takes the simplest legal step for whoever the game is waiting for. */
export function autoPlay(state: GameState, ctx: EngineContext): GameState {
  const playerId = actingPlayerId(state);
  if (playerId === null) return state;
  switch (state.turn.phase.type) {
    case 'awaitingRoll':
      return applyAction(state, playerId, { type: 'roll' }, ctx);
    case 'awaitingPurchase':
      return applyAction(state, playerId, { type: 'decline' }, ctx);
    case 'awaitingDebt':
      return raiseCashAndSettle(state, playerId, ctx);
    default:
      return applyAction(state, playerId, { type: 'endTurn' }, ctx);
  }
}

/** Sells buildings, then mortgages, until the debt is covered. Bankrupt if that is not enough. */
function raiseCashAndSettle(start: GameState, playerId: PlayerId, ctx: EngineContext): GameState {
  let state = start;
  while (getPlayer(state, playerId).cash < state.debts[0]!.amount) {
    const owned = tilesOwnedBy(state, playerId);
    const toSell = owned
      .filter((tile) => sellBlocker(state, playerId, tile.index) === null)
      .sort((a, b) => getProperty(state, b.index).buildings - getProperty(state, a.index).buildings)[0];
    const toMortgage = owned.find((tile) => mortgageBlocker(state, playerId, tile.index) === null);
    if (toSell) {
      state = applyAction(state, playerId, { type: 'sellBuilding', tileIndex: toSell.index }, ctx);
    } else if (toMortgage) {
      state = applyAction(state, playerId, { type: 'mortgage', tileIndex: toMortgage.index }, ctx);
    } else {
      return applyAction(state, playerId, { type: 'declareBankruptcy' }, ctx);
    }
  }
  return applyAction(state, playerId, { type: 'settleDebt' }, ctx);
}

/** A player left for good. Their property goes back to the bank. */
export function removePlayer(state: GameState, playerId: PlayerId, ctx: EngineContext, byHost = false): GameState {
  const leaving = state.players.find((player) => player.id === playerId);
  if (!leaving || leaving.bankrupt || state.status === 'finished') return state;

  return update(state, ctx, (draft) => {
    const wasActing = actingPlayerId(draft) === playerId;
    goBankrupt(draft, ctx, getPlayer(draft, playerId), null, byHost ? 'logRemoved' : 'logBankrupt');
    if (draft.status === 'finished') return;

    const { auction } = draft;
    if (auction) {
      auction.activeBidderIds = auction.activeBidderIds.filter((id) => id !== playerId);
      if (auction.highestBidderId === playerId) {
        auction.highestBidderId = null;
        auction.highestBid = 0;
        // The others thought they had lost, so give them time to bid again.
        auction.endsAt = Math.max(auction.endsAt, ctx.now + AUCTION_EXTEND_SECONDS * 1000);
      }
      if (isAuctionDecided(draft)) closeAuctionAndContinue(draft, ctx);
    } else if (wasActing || draft.turn.playerId === playerId || draft.turn.phase.type === 'awaitingDebt') {
      continueTurn(draft, ctx);
    }
  });
}

/** Removes what clients must not see. */
export function toPublic({ decks: _decks, ...visible }: GameState): PublicGameState {
  return visible;
}

export function isRuleError(error: unknown): error is RuleError {
  return error instanceof RuleError;
}
