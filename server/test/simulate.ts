import assert from 'node:assert/strict';
import {
  EDITIONS,
  HOTEL_LEVEL,
  HOTEL_SUPPLY,
  HOUSE_SUPPLY,
  MAX_PLAYERS,
  MIN_PLAYERS,
  actingPlayerId,
  boardOf,
  buildBlocker,
  getTile,
  isOwnable,
  minimumBid,
  tilesOwnedBy,
} from '@lanternport/shared';
import type { GameAction, GameState, HouseRules, PlayerId } from '@lanternport/shared';
import { expect } from 'vitest';
import {
  advanceClock,
  applyAction,
  autoPlay,
  createGame,
  isRuleError,
  removePlayer,
  type EngineContext,
} from '../src/engine/index.ts';
import { seeded } from './helpers.ts';

const ownableTiles = (state: GameState) => boardOf(state).filter(isOwnable).map((tile) => tile.index);

/** Rules that must hold after every single step, however the game got there. */
function checkInvariants(state: GameState) {
  const levels = Object.values(state.properties).map((property) => property.buildings);
  const hotels = levels.filter((level) => level === HOTEL_LEVEL).length;
  const houses = levels.reduce((sum, level) => sum + (level === HOTEL_LEVEL ? 0 : level), 0);
  assert.equal(state.bank.houses, HOUSE_SUPPLY - houses);
  assert.equal(state.bank.hotels, HOTEL_SUPPLY - hotels);
  assert(state.bank.houses >= 0 && state.bank.hotels >= 0);

  for (const player of state.players) {
    assert(Number.isInteger(player.cash) && player.cash >= 0, `${player.name} has ${player.cash}`);
    if (player.bankrupt) assert.equal(tilesOwnedBy(state, player.id).length, 0);
  }
  for (const deck of ['tide', 'town'] as const) {
    const held = state.players.flatMap((player) => player.releasePasses).filter((id) => id === deck);
    assert.equal(state.decks[deck].length + held.length, EDITIONS[state.rules.edition].cards[deck].length);
  }
  if (state.status === 'active') {
    const acting = state.players.find((player) => player.id === actingPlayerId(state));
    if (state.auction) assert.equal(state.turn.phase.type, 'auction');
    else assert.equal(acting?.bankrupt, false);
  }
}

/** Whoever lands on somebody's land pays, owes, or is told why not. Never silently nothing. */
function checkRent(before: GameState, after: GameState) {
  if (after.rollCount === before.rollCount) return;
  const lastSeen = before.log.at(-1)?.id ?? 0;
  const news = after.log.filter(({ id }) => id > lastSeen);
  for (const { playerId, to } of after.moves) {
    const tile = getTile(before, to);
    const ownerId = before.properties[to]?.ownerId;
    if (!isOwnable(tile) || !ownerId || ownerId === playerId) continue;
    const told = news.some(
      ({ kind, playerId: payer, targetId }) =>
        payer === playerId && targetId === ownerId && ['rent', 'debt', 'noRent'].includes(kind),
    );
    assert(told, `${playerId} landed on ${tile.name} of ${ownerId} without a word`);
  }
}

function randomAction(state: GameState, random: () => number): [PlayerId, GameAction] {
  const ownable = ownableTiles(state);
  const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)]!;
  const player = pick(state.players);
  const side = () => ({
    cash: Math.floor(random() * 200),
    tiles: tilesOwnedBy(state, player.id).slice(0, 1).map((tile) => tile.index),
    releasePasses: 0,
  });
  const bid = state.auction ? minimumBid(state.auction) : 0;
  return [
    player.id,
    pick<GameAction>([
      { type: 'buy' },
      { type: 'decline' },
      { type: 'bid', amount: bid },
      { type: 'passAuction' },
      { type: 'payLockupFee' },
      { type: 'useReleasePass' },
      { type: 'sellBuilding', tileIndex: pick(ownable) },
      { type: 'mortgage', tileIndex: pick(ownable) },
      { type: 'unmortgage', tileIndex: pick(ownable) },
      { type: 'settleDebt' },
      { type: 'proposeTrade', toId: pick(state.players).id, give: side(), receive: { cash: 60 + Math.floor(random() * 500), tiles: [], releasePasses: 0 } },
      { type: 'acceptTrade', tradeId: pick(state.trades)?.id ?? 'none' },
      { type: 'declineTrade', tradeId: pick(state.trades)?.id ?? 'none' },
    ]),
  ];
}

/** Plays one game with greedy players, random interference, and the odd player walking out. */
function simulate(seed: number, rules: HouseRules) {
  const random = seeded(seed);
  const ctx: EngineContext = { random, now: 0 };
  const count = MIN_PLAYERS + (seed % (MAX_PLAYERS - MIN_PLAYERS + 1));
  const seats = Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    name: `P${i}`,
    color: 'sky' as const,
    token: 'gull' as const,
  }));
  let state = createGame(seats, rules, ctx);

  for (let step = 0; step < 4000 && state.status === 'active'; step++) {
    ctx.now += 500;
    const attempt = (id: PlayerId, action: GameAction) => {
      try {
        state = applyAction(state, id, action, ctx);
      } catch (error) {
        if (!isRuleError(error)) throw error;
      }
    };

    if (random() < 0.4) attempt(...randomAction(state, random));
    const acting = actingPlayerId(state);
    if (acting && state.turn.phase.type === 'awaitingPurchase') attempt(acting, { type: 'buy' });
    if (acting) {
      const lot = ownableTiles(state).find((index) => buildBlocker(state, acting, index) === null);
      if (lot !== undefined) attempt(acting, { type: 'build', tileIndex: lot });
    }
    if (random() < 0.0005) state = removePlayer(state, seats[seed % count]!.id, ctx);
    const before = state;
    state = advanceClock(state, ctx) ?? (actingPlayerId(state) ? autoPlay(state, ctx) : state);
    checkInvariants(state);
    checkRent(before, state);
  }
  return state;
}

/**
 * Checks that games of every size stay valid at every step. Only two-player games must reach a
 * winner: these players do not trade sensibly, so larger tables can split the districts for ever.
 */
export function expectSoundGames(rules: HouseRules, gameCount = 14) {
  const games = Array.from({ length: gameCount }, (_, seed) => simulate(seed + 1, rules));
  expect(new Set(games.map((game) => game.players.length)).size).toBe(MAX_PLAYERS - MIN_PLAYERS + 1);
  for (const game of games) {
    if (game.players.length === 2) expect(game.status).toBe('finished');
    if (game.status === 'finished') {
      expect(game.players.filter((player) => !player.bankrupt)).toHaveLength(1);
    }
  }
}
