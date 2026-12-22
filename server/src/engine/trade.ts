import {
  MAX_OPEN_TRADES,
  getPlayer,
  getProperty,
  tradeBlocker,
} from '@lanternport/shared';
import type { GameState, Player, PlayerId, TradeSide } from '@lanternport/shared';
import { assertAllowed, assertRule, log, type EngineContext } from './context.ts';
import { chargeTakeover } from './money.ts';

export function proposeTrade(
  state: GameState,
  ctx: EngineContext,
  from: Player,
  offer: { toId: PlayerId; give: TradeSide; receive: TradeSide },
  isCounter = false,
): void {
  const to = state.players.find((player) => player.id === offer.toId);
  assertRule(to && to.id !== from.id, 'tradePartner');
  const open = state.trades.filter((trade) => trade.fromId === from.id);
  assertRule(open.length < MAX_OPEN_TRADES, 'tooManyOffers');
  assertAllowed(tradeBlocker(state, { fromId: from.id, ...offer }));

  state.trades.push({
    id: `trade-${state.version}`,
    fromId: from.id,
    toId: to.id,
    give: offer.give,
    receive: offer.receive,
    isCounter,
    createdAt: ctx.now,
  });
  const key = isCounter ? 'logTradeCounter' : 'logTradeOffer';
  log(state, ctx, 'tradeOffer', key, { player: from.name, other: to.name }, from.id, to.id);
}

function takeOffer(state: GameState, tradeId: string, side: 'fromId' | 'toId', playerId: PlayerId) {
  const trade = state.trades.find((offer) => offer.id === tradeId && offer[side] === playerId);
  assertRule(trade, 'offerClosed');
  state.trades = state.trades.filter((offer) => offer !== trade);
  return trade;
}

export function counterTrade(
  state: GameState,
  ctx: EngineContext,
  player: Player,
  tradeId: string,
  sides: { give: TradeSide; receive: TradeSide },
): void {
  const { fromId } = takeOffer(state, tradeId, 'toId', player.id);
  proposeTrade(state, ctx, player, { toId: fromId, ...sides }, true);
}

export function declineTrade(
  state: GameState,
  ctx: EngineContext,
  player: Player,
  tradeId: string,
): void {
  const { fromId } = takeOffer(state, tradeId, 'toId', player.id);
  const from = getPlayer(state, fromId);
  log(state, ctx, 'tradeDeclined', 'logTradeDeclined', { player: player.name, other: from.name }, player.id, fromId);
}

export function cancelTrade(state: GameState, player: Player, tradeId: string): void {
  takeOffer(state, tradeId, 'fromId', player.id);
}

export function acceptTrade(
  state: GameState,
  ctx: EngineContext,
  player: Player,
  tradeId: string,
): void {
  // The highest bidder's cash must still be there when the auction closes.
  assertRule(!state.auction, 'waitAuction');
  const trade = takeOffer(state, tradeId, 'toId', player.id);
  assertAllowed(tradeBlocker(state, trade));
  const from = getPlayer(state, trade.fromId);
  handOver(state, from, player, trade.give);
  handOver(state, player, from, trade.receive);
  chargeTakeover(state, ctx, player, trade.give.tiles);
  chargeTakeover(state, ctx, from, trade.receive.tiles);
  log(state, ctx, 'tradeDone', 'logTradeDone', { player: from.name, other: player.name }, player.id, from.id);
}

function handOver(state: GameState, from: Player, to: Player, side: TradeSide): void {
  from.cash -= side.cash;
  to.cash += side.cash;
  for (const tileIndex of side.tiles) getProperty(state, tileIndex).ownerId = to.id;
  to.releasePasses.push(...from.releasePasses.splice(0, side.releasePasses));
}

/** Drops offers that can no longer happen, for example because a property was sold. */
export function pruneTrades(state: GameState): void {
  state.trades = state.trades.filter((trade) => tradeBlocker(state, trade) === null);
}
