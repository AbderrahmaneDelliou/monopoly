import {
  HOTEL_LEVEL,
  LOCKUP_FEE,
  buildBlocker,
  getProperty,
  getTile,
  houseCost,
  isOwnable,
  mortgageBlocker,
  saleOutcome,
  sellBlocker,
  unmortgageBlocker,
  unmortgageCost,
} from '@lanternport/shared';
import type { GameAction, GameState, MessageParams, Player, TurnPhase } from '@lanternport/shared';
import { closeAuction, isAuctionDecided, leaveAuction, placeBid, startAuction } from './auction.ts';
import { assertAllowed, assertRule, log, type EngineContext } from './context.ts';
import { charge, goBankrupt, setBuildings, settleFirstDebt } from './money.ts';
import { acceptTrade, cancelTrade, counterTrade, declineTrade, proposeTrade } from './trade.ts';
import { continueTurn, rollDice, startNextTurn } from './turn.ts';

function requirePhase<T extends TurnPhase['type']>(
  state: GameState,
  player: Player,
  type: T,
): Extract<TurnPhase, { type: T }> {
  assertRule(state.turn.playerId === player.id, 'notYourTurn');
  assertRule(state.turn.phase.type === type, 'notNow');
  return state.turn.phase as Extract<TurnPhase, { type: T }>;
}

/** Before rolling, while locked up. */
function requireLockedUp(state: GameState, player: Player): void {
  requirePhase(state, player, 'awaitingRoll');
  assertRule(player.lockupTurns !== null, 'notLockedUp');
}

function requireDebt(state: GameState, player: Player) {
  const debt = state.debts[0];
  assertRule(
    debt && state.turn.phase.type === 'awaitingDebt' && debt.debtorId === player.id,
    'nothingToSettle',
  );
  return debt;
}

export function closeAuctionAndContinue(state: GameState, ctx: EngineContext): void {
  closeAuction(state, ctx);
  continueTurn(state, ctx);
}

export function perform(
  state: GameState,
  ctx: EngineContext,
  player: Player,
  action: GameAction,
): void {
  /** What the feed says about something this player did with a tile. */
  const about = (tileIndex: number, amount = 0): MessageParams => ({
    player: player.name,
    tile: { tile: tileIndex },
    amount: { money: amount },
  });

  switch (action.type) {
    case 'roll':
      requirePhase(state, player, 'awaitingRoll');
      rollDice(state, ctx, player);
      return;

    case 'buy': {
      const { tileIndex } = requirePhase(state, player, 'awaitingPurchase');
      const tile = getTile(state, tileIndex);
      assertRule(isOwnable(tile), 'cannotBuy');
      assertRule(player.cash >= tile.price, 'notEnoughCash');
      player.cash -= tile.price;
      getProperty(state, tileIndex).ownerId = player.id;
      log(state, ctx, 'buy', 'logBuy', about(tile.index, tile.price), player.id);
      continueTurn(state, ctx);
      return;
    }

    case 'decline': {
      const { tileIndex } = requirePhase(state, player, 'awaitingPurchase');
      if (state.rules.auctions) startAuction(state, ctx, tileIndex);
      else continueTurn(state, ctx);
      return;
    }

    case 'bid':
      placeBid(state, ctx, player, action.amount);
      if (isAuctionDecided(state)) closeAuctionAndContinue(state, ctx);
      return;

    case 'passAuction':
      leaveAuction(state, player.id);
      if (isAuctionDecided(state)) closeAuctionAndContinue(state, ctx);
      return;

    case 'payLockupFee':
      requireLockedUp(state, player);
      assertRule(player.cash >= LOCKUP_FEE, 'notEnoughCash');
      charge(state, ctx, {
        debtorId: player.id,
        creditorId: null,
        amount: LOCKUP_FEE,
        reason: { key: 'reasonRelease' },
      });
      player.lockupTurns = null;
      return;

    case 'useReleasePass': {
      requireLockedUp(state, player);
      const deck = player.releasePasses.shift();
      assertRule(deck, 'noReleasePass');
      state.decks[deck].push(`${deck}-pass`);
      player.lockupTurns = null;
      log(state, ctx, 'release', 'logFreePass', { player: player.name }, player.id);
      return;
    }

    case 'build': {
      assertAllowed(buildBlocker(state, player.id, action.tileIndex));
      const tile = getTile(state, action.tileIndex);
      if (tile.kind !== 'property') return;
      const property = getProperty(state, tile.index);
      player.cash -= houseCost(tile);
      setBuildings(state, property, property.buildings + 1);
      const key = property.buildings === HOTEL_LEVEL ? 'logHotel' : 'logHouse';
      log(state, ctx, 'build', key, about(tile.index), player.id);
      return;
    }

    case 'sellBuilding': {
      assertAllowed(sellBlocker(state, player.id, action.tileIndex));
      const tile = getTile(state, action.tileIndex);
      if (tile.kind !== 'property') return;
      const { newLevel, refund } = saleOutcome(state, tile);
      player.cash += refund;
      setBuildings(state, getProperty(state, tile.index), newLevel);
      log(state, ctx, 'sell', 'logSold', about(tile.index, refund), player.id);
      return;
    }

    case 'mortgage': {
      assertAllowed(mortgageBlocker(state, player.id, action.tileIndex));
      const tile = getTile(state, action.tileIndex);
      if (!isOwnable(tile)) return;
      getProperty(state, tile.index).mortgaged = true;
      player.cash += tile.mortgage;
      log(state, ctx, 'mortgage', 'logMortgage', about(tile.index, tile.mortgage), player.id);
      return;
    }

    case 'unmortgage': {
      assertAllowed(unmortgageBlocker(state, player.id, action.tileIndex));
      const tile = getTile(state, action.tileIndex);
      if (!isOwnable(tile)) return;
      getProperty(state, tile.index).mortgaged = false;
      player.cash -= unmortgageCost(tile);
      log(state, ctx, 'mortgage', 'logUnmortgage', about(tile.index), player.id);
      return;
    }

    case 'settleDebt':
      assertRule(player.cash >= requireDebt(state, player).amount, 'notEnoughCash');
      settleFirstDebt(state, ctx);
      continueTurn(state, ctx);
      return;

    case 'declareBankruptcy':
      goBankrupt(state, ctx, player, requireDebt(state, player).creditorId);
      continueTurn(state, ctx);
      return;

    case 'proposeTrade':
      proposeTrade(state, ctx, player, action);
      return;
    case 'counterTrade':
      counterTrade(state, ctx, player, action.tradeId, action);
      return;
    case 'acceptTrade':
      acceptTrade(state, ctx, player, action.tradeId);
      return;
    case 'declineTrade':
      declineTrade(state, ctx, player, action.tradeId);
      return;
    case 'cancelTrade':
      cancelTrade(state, player, action.tradeId);
      return;

    case 'endTurn':
      requirePhase(state, player, 'awaitingEndTurn');
      startNextTurn(state, ctx);
      return;
  }
}
