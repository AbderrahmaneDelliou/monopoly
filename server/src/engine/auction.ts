import {
  AUCTION_EXTEND_SECONDS,
  AUCTION_MIN_INCREMENT,
  AUCTION_SECONDS,
  getPlayer,
  getProperty,
} from '@lanternport/shared';
import type { GameState, Player, PlayerId } from '@lanternport/shared';
import { activePlayers, assertRule, log, type EngineContext } from './context.ts';

export function startAuction(state: GameState, ctx: EngineContext, tileIndex: number): void {
  state.auction = {
    tileIndex,
    highestBid: 0,
    highestBidderId: null,
    activeBidderIds: activePlayers(state).map((player) => player.id),
    endsAt: ctx.now + AUCTION_SECONDS * 1000,
  };
  state.turn.phase = { type: 'auction' };
  log(state, ctx, 'auction', 'logAuction', { tile: { tile: tileIndex } });
}

export function placeBid(
  state: GameState,
  ctx: EngineContext,
  player: Player,
  amount: number,
): void {
  const { auction } = state;
  assertRule(auction, 'noAuction');
  assertRule(ctx.now < auction.endsAt, 'auctionClosed');
  assertRule(auction.activeBidderIds.includes(player.id), 'leftAuction');
  assertRule(auction.highestBidderId !== player.id, 'alreadyHighest');
  assertRule(
    amount >= auction.highestBid + AUCTION_MIN_INCREMENT,
    'bidAtLeast',
    { amount: { money: auction.highestBid + AUCTION_MIN_INCREMENT } },
  );
  assertRule(amount <= player.cash, 'notEnoughCash');

  auction.highestBid = amount;
  auction.highestBidderId = player.id;
  auction.endsAt = Math.max(auction.endsAt, ctx.now + AUCTION_EXTEND_SECONDS * 1000);
  log(state, ctx, 'bid', 'logBid', { player: player.name, amount: { money: amount } }, player.id);
}

export function leaveAuction(state: GameState, playerId: PlayerId): void {
  const { auction } = state;
  assertRule(auction, 'noAuction');
  assertRule(auction.highestBidderId !== playerId, 'alreadyHighest');
  auction.activeBidderIds = auction.activeBidderIds.filter((id) => id !== playerId);
}

/** Decided early when nobody is left, or only the player who holds the highest bid. */
export function isAuctionDecided(state: GameState): boolean {
  const { auction } = state;
  if (!auction) return false;
  const rivals = auction.activeBidderIds.filter((id) => id !== auction.highestBidderId);
  return rivals.length === 0;
}

export function closeAuction(state: GameState, ctx: EngineContext): void {
  const { auction } = state;
  if (!auction) return;
  const tile = { tile: auction.tileIndex };
  if (auction.highestBidderId === null) {
    log(state, ctx, 'auction', 'logNoSale', { tile });
  } else {
    const winner = getPlayer(state, auction.highestBidderId);
    winner.cash -= auction.highestBid;
    getProperty(state, auction.tileIndex).ownerId = winner.id;
    const params = { player: winner.name, tile, amount: { money: auction.highestBid } };
    log(state, ctx, 'buy', 'logWonAuction', params, winner.id);
  }
  state.auction = null;
}
