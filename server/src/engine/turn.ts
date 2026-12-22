import {
  BOARD_SIZE,
  DOUBLES_TO_LOCKUP,
  HOTEL_LEVEL,
  LOCKUP_FEE,
  LOCKUP_INDEX,
  MAX_LOCKUP_TURNS,
  START_INDEX,
  START_SALARY,
  getCard,
  getPlayer,
  getProperty,
  getTile,
  isOwnable,
  noRentReason,
  rentFor,
  tilesOwnedBy,
} from '@lanternport/shared';
import type {
  DeckId,
  DiceRoll,
  GameState,
  Message,
  Move,
  Player,
  TextKey,
} from '@lanternport/shared';
import { startAuction } from './auction.ts';
import { activePlayers, log, type EngineContext } from './context.ts';
import { charge } from './money.ts';

/**
 * Decides what the game waits for once everything on the current step is resolved.
 * Order matters: debts first, then a move that was held back, then leftover auctions.
 */
export function continueTurn(state: GameState, ctx: EngineContext): void {
  if (state.status === 'finished') return;
  const { turn } = state;
  const player = getPlayer(state, turn.playerId);

  if (state.debts.length > 0) {
    turn.phase = { type: 'awaitingDebt' };
    return;
  }
  if (turn.pendingMove !== null && !player.bankrupt) {
    const steps = turn.pendingMove;
    turn.pendingMove = null;
    walk(state, ctx, player, steps);
    return;
  }
  const nextLot = state.auctionQueue.shift();
  if (nextLot !== undefined) {
    startAuction(state, ctx, nextLot);
    return;
  }
  if (player.bankrupt) {
    startNextTurn(state, ctx);
    return;
  }
  const rollAgain = turn.doublesCount > 0 && player.lockupTurns === null;
  turn.phase = { type: !turn.hasRolled || rollAgain ? 'awaitingRoll' : 'awaitingEndTurn' };
}

export function startNextTurn(state: GameState, ctx: EngineContext): void {
  const { players, turn } = state;
  const current = players.findIndex((player) => player.id === turn.playerId);
  const order = players.map((_, offset) => players[(current + 1 + offset) % players.length]!);
  const next = order.find((player) => !player.bankrupt)!;
  turn.number += 1;
  turn.playerId = next.id;
  turn.phase = { type: 'awaitingRoll' };
  turn.hasRolled = false;
  turn.doublesCount = 0;
  turn.pendingMove = null;
  log(state, ctx, 'turn', 'logTurn', { player: next.name }, next.id);
}

export function rollDice(state: GameState, ctx: EngineContext, player: Player): void {
  const { turn } = state;
  const die = () => 1 + Math.floor(ctx.random() * 6);
  const roll: DiceRoll = [die(), die()];
  const total = roll[0] + roll[1];
  const isDouble = roll[0] === roll[1];
  turn.lastRoll = roll;
  turn.hasRolled = true;
  state.rollCount += 1;
  log(state, ctx, 'roll', 'logRoll', { player: player.name, first: roll[0], second: roll[1] }, player.id);

  if (player.lockupTurns !== null) {
    turn.doublesCount = 0;
    if (isDouble) {
      player.lockupTurns = null;
      log(state, ctx, 'release', 'logFreeDouble', { player: player.name }, player.id);
      walk(state, ctx, player, total);
      return;
    }
    player.lockupTurns += 1;
    if (player.lockupTurns >= MAX_LOCKUP_TURNS) {
      player.lockupTurns = null;
      turn.pendingMove = total;
      charge(state, ctx, {
        debtorId: player.id,
        creditorId: null,
        amount: LOCKUP_FEE,
        reason: { key: 'reasonRelease' },
      });
    }
    continueTurn(state, ctx);
    return;
  }

  turn.doublesCount = isDouble ? turn.doublesCount + 1 : 0;
  if (turn.doublesCount >= DOUBLES_TO_LOCKUP) {
    sendToLockup(state, ctx, player, 'logLockupDoubles');
    continueTurn(state, ctx);
    return;
  }
  walk(state, ctx, player, total);
}

function moveToken(state: GameState, player: Player, to: number, mode: Move['mode'], viaCard: boolean) {
  state.moves.push({ playerId: player.id, from: player.position, to, mode, viaCard });
  player.position = to;
}

function walk(
  state: GameState,
  ctx: EngineContext,
  player: Player,
  steps: number,
  { viaCard = false, transitMultiplier = 1 } = {},
): void {
  const target = player.position + steps;
  const mode = steps < 0 ? 'back' : 'walk';
  moveToken(state, player, (target + BOARD_SIZE) % BOARD_SIZE, mode, viaCard);
  if (target >= BOARD_SIZE) {
    player.cash += START_SALARY;
    const params = {
      player: player.name,
      tile: { tile: START_INDEX },
      amount: { money: START_SALARY },
    };
    log(state, ctx, 'salary', 'logSalary', params, player.id);
  }
  land(state, ctx, player, transitMultiplier);
}

function sendToLockup(
  state: GameState,
  ctx: EngineContext,
  player: Player,
  reason: TextKey,
  viaCard = false,
): void {
  moveToken(state, player, LOCKUP_INDEX, 'jump', viaCard);
  player.lockupTurns = 0;
  state.turn.doublesCount = 0;
  log(state, ctx, 'lockup', reason, { player: player.name }, player.id);
}

function land(state: GameState, ctx: EngineContext, player: Player, transitMultiplier: number): void {
  const tile = getTile(state, player.position);

  if (isOwnable(tile)) {
    const { ownerId } = getProperty(state, tile.index);
    if (ownerId === null) {
      state.turn.phase = { type: 'awaitingPurchase', tileIndex: tile.index };
      return;
    }
    const noRent = noRentReason(state, tile.index);
    if (ownerId === player.id) {
      // Home. Nothing to pay.
    } else if (noRent) {
      // Said out loud, because the owner would otherwise wonder where the rent went.
      const params = { player: player.name, tile: { tile: tile.index }, other: getPlayer(state, ownerId).name };
      log(state, ctx, 'noRent', noRent, params, player.id, ownerId);
    } else {
      const [a, b] = state.turn.lastRoll ?? [0, 0];
      const multiplier = tile.kind === 'transit' ? transitMultiplier : 1;
      charge(state, ctx, {
        debtorId: player.id,
        creditorId: ownerId,
        amount: rentFor(state, tile, a + b) * multiplier,
        reason: { key: 'reasonLanding', params: { tile: { tile: tile.index } } },
      });
    }
  } else if (tile.kind === 'tax') {
    charge(state, ctx, {
      debtorId: player.id,
      creditorId: null,
      amount: tile.amount,
      reason: { key: 'reasonTile', params: { tile: { tile: tile.index } } },
    });
  } else if (tile.kind === 'card') {
    drawCard(state, ctx, player, tile.deck);
    return;
  } else if (tile.kind === 'goToLockup') {
    sendToLockup(state, ctx, player, 'logLockupWatch');
  } else if (tile.kind === 'jackpot' && state.bank.jackpot > 0) {
    const winnings = state.bank.jackpot;
    player.cash += winnings;
    state.bank.jackpot = 0;
    log(state, ctx, 'jackpot', 'logJackpot', { player: player.name, amount: { money: winnings } }, player.id);
  }
  continueTurn(state, ctx);
}

function drawCard(state: GameState, ctx: EngineContext, player: Player, deck: DeckId): void {
  const cardId = state.decks[deck].shift()!;
  const { effect } = getCard(cardId);
  const reason: Message = { key: 'reasonCard', params: { card: { card: cardId } } };
  if (effect.type !== 'releasePass') state.decks[deck].push(cardId);
  state.lastCard = { id: (state.lastCard?.id ?? 0) + 1, playerId: player.id, deck, cardId };
  log(state, ctx, 'card', 'logCard', { player: player.name, card: { card: cardId } }, player.id);

  const others = activePlayers(state).filter((other) => other.id !== player.id);
  const fine = (amount: number) =>
    charge(state, ctx, { debtorId: player.id, creditorId: null, amount, reason });

  switch (effect.type) {
    case 'moveTo':
      walk(state, ctx, player, (effect.tileIndex - player.position + BOARD_SIZE) % BOARD_SIZE, {
        viaCard: true,
      });
      return;
    case 'moveBy':
      walk(state, ctx, player, effect.steps, { viaCard: true });
      return;
    case 'nearestTransit': {
      let steps = 1;
      while (getTile(state, (player.position + steps) % BOARD_SIZE).kind !== 'transit') steps += 1;
      walk(state, ctx, player, steps, { viaCard: true, transitMultiplier: effect.rentMultiplier });
      return;
    }
    case 'money':
      if (effect.amount < 0) fine(-effect.amount);
      else {
        player.cash += effect.amount;
        log(state, ctx, 'income', 'logIncome', { player: player.name, amount: { money: effect.amount } }, player.id);
      }
      break;
    case 'everyPlayer':
      for (const other of others) {
        const [debtor, creditor] = effect.amount > 0 ? [other, player] : [player, other];
        charge(state, ctx, {
          debtorId: debtor.id,
          creditorId: creditor.id,
          amount: Math.abs(effect.amount),
          reason,
        });
      }
      break;
    case 'repairs': {
      const levels = tilesOwnedBy(state, player.id).map(
        (tile) => getProperty(state, tile.index).buildings,
      );
      const hotels = levels.filter((level) => level === HOTEL_LEVEL).length;
      const houses = levels.reduce((sum, level) => sum + (level === HOTEL_LEVEL ? 0 : level), 0);
      fine(houses * effect.perHouse + hotels * effect.perHotel);
      break;
    }
    case 'poorest': {
      const poorest = activePlayers(state).reduce((a, b) => (b.cash < a.cash ? b : a));
      poorest.cash += effect.amount;
      log(state, ctx, 'income', 'logIncome', { player: poorest.name, amount: { money: effect.amount } }, poorest.id);
      break;
    }
    case 'goToLockup':
      sendToLockup(state, ctx, player, 'logLockupCard', true);
      break;
    case 'releasePass':
      player.releasePasses.push(deck);
      break;
  }
  continueTurn(state, ctx);
}
