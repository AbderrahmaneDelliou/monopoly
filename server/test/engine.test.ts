import { HOTEL_SUPPLY, HOUSE_SUPPLY, getTile, tradeBlocker, tradeLoser, type GameAction, type HouseRules, type OwnableTile } from '@lanternport/shared';
import { describe, expect, it } from 'vitest';
import { advanceClock, autoPlay, removePlayer, toPublic } from '../src/engine/index.ts';
import { TestGame } from './helpers.ts';

const EMPTY = { cash: 0, tiles: [] as number[], releasePasses: 0 };
const PRICE_39 = (getTile({ rules: { edition: 'harbour' } }, 39) as OwnableTile).price;

/** Puts one card on top of a deck and lands the player on a tile that draws it. */
function drawCard(game: TestGame, deck: 'tide' | 'town', id: string) {
  const cards = game.state.decks[deck];
  game.state.decks[deck] = [id, ...cards.filter((card) => card !== id)];
  game.player('a').position = deck === 'tide' ? 15 : 13;
  return game.roll('a', 1, 2);
}

describe('rolling and moving', () => {
  it('moves by the dice total and offers an unowned property', () => {
    const game = new TestGame().roll('a', 1, 2);
    expect(game.player('a').position).toBe(3);
    expect(game.state.turn.phase).toEqual({ type: 'awaitingPurchase', tileIndex: 3 });
    expect(game.state.moves).toEqual([
      { playerId: 'a', from: 0, to: 3, mode: 'walk', viaCard: false },
    ]);
  });

  it('pays the salary for passing start', () => {
    const game = new TestGame().give('a', 5);
    game.player('a').position = 38;
    game.roll('a', 3, 4);
    expect(game.player('a').position).toBe(5);
    expect(game.player('a').cash).toBe(1700);
  });

  it('gives another roll after a double', () => {
    const game = new TestGame().roll('a', 2, 2).act('a', { type: 'buy' });
    expect(game.phase).toBe('awaitingRoll');
    expect(game.state.turn.playerId).toBe('a');
  });

  it('sends a player to the lockup on the third double, without moving first', () => {
    const game = new TestGame(2).give('a', 4, 8);
    game.roll('a', 2, 2).roll('a', 2, 2).roll('a', 6, 6);
    expect(game.player('a').position).toBe(10);
    expect(game.player('a').lockupTurns).toBe(0);
    expect(game.phase).toBe('awaitingEndTurn');
    expect(game.player('a').cash).toBe(1500);
  });

  it('rejects actions out of turn or out of phase, and leaves the state alone', () => {
    const game = new TestGame();
    const before = structuredClone(game.state);
    expect(() => game.roll('b', 1, 2)).toThrow('not your turn');
    expect(() => game.act('a', { type: 'endTurn' })).toThrow('right now');
    expect(game.state).toEqual(before);
  });
});

describe('the lockup', () => {
  const lockedUp = () => {
    const game = new TestGame(2);
    game.player('a').position = 10;
    game.player('a').lockupTurns = 0;
    return game;
  };

  it('catches a player who lands on the watch corner', () => {
    const game = new TestGame();
    game.player('a').position = 25;
    game.roll('a', 2, 3);
    expect(game.player('a')).toMatchObject({ position: 10, lockupTurns: 0, cash: 1500 });
  });

  it('frees a player who pays, then lets them roll', () => {
    const game = lockedUp().act('a', { type: 'payLockupFee' });
    expect(game.player('a')).toMatchObject({ cash: 1450, lockupTurns: null });
    expect(game.phase).toBe('awaitingRoll');
  });

  it('frees a player who rolls a double, with no extra roll', () => {
    const game = lockedUp().roll('a', 2, 2).act('a', { type: 'buy' });
    expect(game.player('a')).toMatchObject({ position: 14, lockupTurns: null });
    expect(game.phase).toBe('awaitingEndTurn');
  });

  it('makes the player pay and move after the third failed roll', () => {
    const game = lockedUp();
    game.player('a').lockupTurns = 2;
    game.roll('a', 1, 2);
    expect(game.player('a')).toMatchObject({ position: 13, lockupTurns: null, cash: 1450 });
    expect(game.phase).toBe('awaitingPurchase');
  });

  it('holds the move until the fee is raised when the player is short', () => {
    const game = lockedUp().give('a', 5);
    game.player('a').lockupTurns = 2;
    game.player('a').cash = 10;
    game.roll('a', 1, 2);
    expect(game.phase).toBe('awaitingDebt');
    expect(game.player('a').position).toBe(10);
    game.act('a', { type: 'mortgage', tileIndex: 5 }).act('a', { type: 'settleDebt' });
    expect(game.player('a')).toMatchObject({ position: 13, cash: 60 });
  });

  it('takes a release pass and returns the card to its deck', () => {
    const game = lockedUp();
    game.state.decks.tide = game.state.decks.tide.filter((id) => id !== 'tide-pass');
    game.player('a').releasePasses = ['tide'];
    game.act('a', { type: 'useReleasePass' });
    expect(game.player('a')).toMatchObject({ releasePasses: [], lockupTurns: null, cash: 1500 });
    expect(game.state.decks.tide.at(-1)).toBe('tide-pass');
  });
});

describe('rent', () => {
  it('charges base rent, then double for a full district', () => {
    const game = new TestGame().give('b', 1, 3).roll('a', 1, 2);
    expect(game.player('a').cash).toBe(1495);
    expect(game.player('b').cash).toBe(1505);

    const full = new TestGame().give('b', 1, 3, 4).roll('a', 1, 2);
    expect(full.player('a').cash).toBe(1490);
  });

  it('does not double when the house rule is off', () => {
    const game = new TestGame(2, { doubleRentOnFullSet: false }).give('b', 1, 3, 4).roll('a', 1, 2);
    expect(game.player('a').cash).toBe(1495);
  });

  it('charges by the number of houses, up to a hotel', () => {
    for (const [level, rent] of [[1, 25], [3, 190], [5, 420]] as const) {
      const game = new TestGame().give('b', 1, 3, 4);
      game.property(3).buildings = level;
      expect(game.roll('a', 1, 2).player('a').cash).toBe(1500 - rent);
    }
  });

  it('charges nothing for a mortgaged property', () => {
    const game = new TestGame().give('b', 3);
    game.property(3).mortgaged = true;
    expect(game.roll('a', 1, 2).player('a').cash).toBe(1500);
    expect(game.state.log.at(-1)).toMatchObject({ kind: 'noRent', playerId: 'a', targetId: 'b' });
  });

  it('pays the owner of Cloudnine Internet, however the visitor got there', () => {
    const cloudnine = 27;
    const visit = (setUp: (game: TestGame) => void) => {
      const game = new TestGame(3, { edition: 'city' }).give('b', cloudnine);
      game.player('a').position = 20;
      setUp(game);
      return game.roll('a', 3, 4).player('b').cash;
    };
    expect(visit(() => {})).toBe(1528);
    expect(visit((game) => game.give('b', 13))).toBe(1570);
    expect(visit((game) => (game.property(cloudnine).mortgaged = true))).toBe(1500);
  });

  it('pays nothing to an owner who is locked up, and says so', () => {
    const visit = (rules: Partial<HouseRules>) => {
      const game = new TestGame(2, rules).give('b', 3);
      game.player('b').lockupTurns = 0;
      return game.roll('a', 1, 2);
    };
    const locked = visit({});
    expect(locked.player('b').cash).toBe(1500);
    expect(locked.state.log.at(-1)).toMatchObject({ kind: 'noRent', message: { key: 'logNoRentLockup' }, playerId: 'a', targetId: 'b' });
    expect(visit({ noRentInLockup: false }).player('b').cash).toBe(1505);
  });

  it('carries on after landing on your own land', () => {
    const game = new TestGame().give('a', 3).roll('a', 1, 2);
    expect(game.state.turn.phase.type).toBe('awaitingEndTurn');
    expect(game.player('a').cash).toBe(1500);
  });

  it('pays an owner who only visits the lockup', () => {
    const game = new TestGame().give('b', 3);
    game.player('b').position = 10;
    expect(game.roll('a', 1, 2).player('b').cash).toBe(1505);
  });

  it('charges transit by lines owned, and utilities by the dice', () => {
    expect(new TestGame().give('b', 5, 15, 25).roll('a', 2, 3).player('a').cash).toBe(1400);
    const utility = new TestGame().give('b', 12);
    utility.player('a').position = 5;
    expect(utility.roll('a', 3, 4).player('a').cash).toBe(1500 - 28);
    const both = new TestGame().give('b', 12, 27);
    both.player('a').position = 5;
    expect(both.roll('a', 3, 4).player('a').cash).toBe(1430);
  });
});

describe('buildings and mortgages', () => {
  const builder = () => new TestGame().give('a', 1, 3, 4);

  it('needs the full district', () => {
    const game = new TestGame().give('a', 1, 3);
    expect(() => game.act('a', { type: 'build', tileIndex: 1 })).toThrow('full district');
  });

  it('builds evenly when the rule is on', () => {
    const game = builder().act('a', { type: 'build', tileIndex: 1 });
    expect(game.player('a').cash).toBe(1450);
    expect(game.state.bank.houses).toBe(HOUSE_SUPPLY - 1);
    expect(() => game.act('a', { type: 'build', tileIndex: 1 })).toThrow('evenly');
    game.state.rules.evenBuilding = false;
    expect(game.act('a', { type: 'build', tileIndex: 1 }).property(1).buildings).toBe(2);
  });

  it('swaps four houses for a hotel and back', () => {
    const game = builder();
    for (const index of [1, 3, 4]) game.property(index).buildings = 4;
    game.state.bank.houses = HOUSE_SUPPLY - 12;
    game.act('a', { type: 'build', tileIndex: 1 });
    expect(game.state.bank).toMatchObject({ houses: HOUSE_SUPPLY - 8, hotels: HOTEL_SUPPLY - 1 });
    game.act('a', { type: 'sellBuilding', tileIndex: 1 });
    expect(game.state.bank).toMatchObject({ houses: HOUSE_SUPPLY - 12, hotels: HOTEL_SUPPLY });
    expect(game.player('a').cash).toBe(1500 - 50 + 25);
  });

  it('respects the bank supply, even when a hotel has to be sold', () => {
    const game = builder();
    game.state.bank.houses = 0;
    expect(() => game.act('a', { type: 'build', tileIndex: 1 })).toThrow('no houses');
    game.property(1).buildings = 5;
    game.act('a', { type: 'sellBuilding', tileIndex: 1 });
    expect(game.property(1).buildings).toBe(0);
    expect(game.player('a').cash).toBe(1625);
  });

  it('mortgages for half price and lifts it for ten percent more', () => {
    const game = new TestGame().give('a', 39).act('a', { type: 'mortgage', tileIndex: 39 });
    expect(game.player('a').cash).toBe(1710);
    game.act('a', { type: 'unmortgage', tileIndex: 39 });
    expect(game.player('a').cash).toBe(1710 - 231);
  });

  it('refuses to mortgage a district with buildings', () => {
    const game = builder().act('a', { type: 'build', tileIndex: 1 });
    expect(() => game.act('a', { type: 'mortgage', tileIndex: 3 })).toThrow('Sell the buildings');
  });
});

describe('cards', () => {
  it('pays, fines, and puts the card at the bottom', () => {
    const game = drawCard(new TestGame(), 'town', 'town-grant');
    expect(game.player('a').cash).toBe(1680);
    expect(game.state.decks.town.at(-1)).toBe('town-grant');
    expect(drawCard(new TestGame(), 'town', 'town-goat').player('a').cash).toBe(1410);
  });

  it('moves the player and resolves the new tile', () => {
    const game = drawCard(new TestGame(), 'tide', 'tide-prism');
    expect(game.state.turn.phase).toEqual({ type: 'awaitingPurchase', tileIndex: 19 });
    expect(game.state.moves).toHaveLength(2);
    const back = drawCard(new TestGame(), 'tide', 'tide-undertow');
    expect(back.player('a').position).toBe(14);
  });

  it('pays the salary when a card goes past start', () => {
    expect(drawCard(new TestGame(), 'tide', 'tide-homeward').player('a')).toMatchObject({
      position: 0,
      cash: 1700,
    });
  });

  it('doubles the fare at the nearest transit stop', () => {
    const game = drawCard(new TestGame().give('b', 25), 'tide', 'tide-ticket');
    expect(game.player('a')).toMatchObject({ position: 25, cash: 1450 });
  });

  it('collects from every player, and waits for one who cannot pay', () => {
    const game = new TestGame().give('b', 5);
    game.player('b').cash = 5;
    drawCard(game, 'town', 'town-toast');
    expect(game.player('a').cash).toBe(1520);
    expect(game.phase).toBe('awaitingDebt');
    game.act('b', { type: 'mortgage', tileIndex: 5 }).act('b', { type: 'settleDebt' });
    expect(game.player('a').cash).toBe(1540);
    expect(game.phase).toBe('awaitingEndTurn');
  });

  it('charges repairs, pays the poorest player, and keeps release passes', () => {
    const repairs = new TestGame().give('a', 1, 3, 4);
    repairs.property(1).buildings = 5;
    repairs.property(3).buildings = 4;
    expect(drawCard(repairs, 'tide', 'tide-storm').player('a').cash).toBe(1500 - 230);

    const relief = new TestGame();
    relief.player('c').cash = 40;
    expect(drawCard(relief, 'town', 'town-relief').player('c').cash).toBe(160);

    const pass = drawCard(new TestGame(), 'town', 'town-pass');
    expect(pass.player('a').releasePasses).toEqual(['town']);
    expect(pass.state.decks.town).not.toContain('town-pass');
  });
});

describe('jackpot rule', () => {
  it('collects taxes and pays out on Lantern Square', () => {
    const game = new TestGame(2, { jackpot: true }).roll('a', 3, 4);
    expect(game.state.bank.jackpot).toBe(150);
    game.act('a', { type: 'endTurn' });
    game.player('b').position = 15;
    game.roll('b', 2, 3);
    expect(game.player('b').cash).toBe(1650);
    expect(game.state.bank.jackpot).toBe(0);
  });

  it('keeps no pot when it is off', () => {
    expect(new TestGame().roll('a', 3, 4).state.bank.jackpot).toBe(0);
  });
});

describe('auctions', () => {
  const auction = () => new TestGame().roll('a', 1, 2).act('a', { type: 'decline' });

  it('sells to the last bidder standing', () => {
    const game = auction().act('b', { type: 'bid', amount: 50 }).act('a', { type: 'bid', amount: 70 });
    expect(() => game.act('b', { type: 'bid', amount: 71 })).toThrow('at least $80');
    game.act('b', { type: 'passAuction' }).act('c', { type: 'passAuction' });
    expect(game.property(3).ownerId).toBe('a');
    expect(game.player('a').cash).toBe(1430);
    expect(game.phase).toBe('awaitingEndTurn');
  });

  it('closes when time runs out, and a late bid adds time', () => {
    const game = auction();
    game.now += 14_000;
    expect(() => game.act('c', { type: 'bid', amount: 49 })).toThrow('at least $50');
    game.act('c', { type: 'bid', amount: 50 });
    game.now += 5_000;
    expect(advanceClock(game.state, game.context())).toBeNull();
    game.now += 3_000;
    const closed = advanceClock(game.state, game.context())!;
    expect(closed.properties[3]!.ownerId).toBe('c');
  });

  it('leaves the property unsold when everyone passes', () => {
    const game = auction();
    for (const id of ['a', 'b', 'c']) game.act(id, { type: 'passAuction' });
    expect(game.property(3).ownerId).toBeNull();
    expect(game.state.auction).toBeNull();
  });

  it('refuses bids above the bidder’s cash', () => {
    expect(() => auction().act('b', { type: 'bid', amount: 1501 })).toThrow('Not enough cash');
  });

  it('is skipped when the house rule is off', () => {
    const game = new TestGame(2, { auctions: false }).roll('a', 1, 2).act('a', { type: 'decline' });
    expect(game.phase).toBe('awaitingEndTurn');
  });
});

describe('trades', () => {
  const offer = () =>
    new TestGame().give('a', 1).give('b', 39).act('a', {
      type: 'proposeTrade',
      toId: 'b',
      give: { cash: 300, tiles: [1], releasePasses: 0 },
      receive: { cash: 0, tiles: [39], releasePasses: 0 },
    });

  it('swaps cash and property when accepted', () => {
    const game = offer();
    game.act('b', { type: 'acceptTrade', tradeId: game.state.trades[0]!.id });
    expect(game.property(1).ownerId).toBe('b');
    expect(game.property(39).ownerId).toBe('a');
    expect(game.player('b').cash).toBe(1800);
    expect(game.state.trades).toHaveLength(0);
  });

  it('refuses mortgaged property on either side until the mortgage is lifted', () => {
    const game = new TestGame().give('a', 1).give('b', 39).act('a', { type: 'mortgage', tileIndex: 1 });
    const sell = () =>
      game.act('a', { type: 'proposeTrade', toId: 'b', give: { ...EMPTY, tiles: [1] }, receive: { ...EMPTY, cash: 500 } });
    expect(sell).toThrow('mortgage');
    expect(() =>
      game.act('b', { type: 'proposeTrade', toId: 'a', give: { ...EMPTY, tiles: [39] }, receive: { ...EMPTY, tiles: [1] } }),
    ).toThrow('mortgage');
    game.act('a', { type: 'unmortgage', tileIndex: 1 });
    sell();
    expect(game.state.trades).toHaveLength(1);
  });

  it('withdraws an offer when its land is mortgaged', () => {
    const game = offer().act('b', { type: 'mortgage', tileIndex: 39 });
    expect(game.state.trades).toHaveLength(0);
  });

  it('replaces the offer with a counter-offer going the other way', () => {
    const game = offer();
    game.act('b', {
      type: 'counterTrade',
      tradeId: game.state.trades[0]!.id,
      give: { ...EMPTY, tiles: [39] },
      receive: { ...EMPTY, cash: 500, tiles: [1] },
    });
    expect(game.state.trades).toHaveLength(1);
    expect(game.state.trades[0]).toMatchObject({ fromId: 'b', toId: 'a', isCounter: true });
  });

  it('only lets the receiver accept', () => {
    const game = offer();
    const tradeId = game.state.trades[0]!.id;
    expect(() => game.act('a', { type: 'acceptTrade', tradeId })).toThrow('no longer open');
    expect(() => game.act('c', { type: 'acceptTrade', tradeId })).toThrow('no longer open');
  });

  it('refuses property that is not theirs, or has buildings', () => {
    const game = new TestGame().give('a', 1, 3, 4).act('a', { type: 'build', tileIndex: 1 });
    const propose = (tiles: number[]) =>
      game.act('a', { type: 'proposeTrade', toId: 'b', give: { ...EMPTY, tiles }, receive: { ...EMPTY, cash: 500 } });
    expect(() => propose([39])).toThrow('do not own');
    expect(() => propose([3])).toThrow('Sell the buildings');
  });

  it('refuses gifts and land under its price, also as a counter-offer', () => {
    const game = new TestGame().give('a', 1, 3).give('b', 39);
    const price = PRICE_39;
    const propose = (give: Partial<typeof EMPTY>, receive: Partial<typeof EMPTY>) =>
      game.act('a', { type: 'proposeTrade', toId: 'b', give: { ...EMPTY, ...give }, receive: { ...EMPTY, ...receive } });
    expect(() => propose({ cash: 200 }, {})).toThrow('Both sides');
    expect(() => propose({}, { tiles: [39] })).toThrow('Both sides');
    expect(() => propose({ cash: 200 }, { cash: 1 })).toThrow('Cash cannot');
    expect(() => propose({ cash: price - 1 }, { tiles: [39] })).toThrow('Too cheap');
    expect(() => propose({ tiles: [1], cash: 100 }, { cash: 120 })).toThrow('Too cheap');
    propose({ cash: price }, { tiles: [39] });
    const [trade] = game.state.trades;
    const counter = { type: 'counterTrade' as const, tradeId: trade!.id, give: { ...EMPTY, tiles: [39] }, receive: { ...EMPTY, cash: 5 } } satisfies GameAction;
    expect(() => game.act('b', counter)).toThrow('Too cheap');
    expect(game.state.trades).toHaveLength(1);
  });

  it('lets land swaps be uneven, but warns about them', () => {
    const game = new TestGame().give('a', 1).give('b', 39);
    const uneven = { fromId: 'a', toId: 'b', give: { ...EMPTY, tiles: [1] }, receive: { ...EMPTY, tiles: [39] } };
    expect(tradeBlocker(game.state, uneven)).toBeNull();
    expect(tradeLoser(game.state, uneven)).toBe('b');
  });

  it('withdraws offers that can no longer happen', () => {
    const game = offer().give('a', 5);
    game.player('a').cash = 20;
    // Any move makes the engine look at the open offers again.
    game.act('a', { type: 'mortgage', tileIndex: 5 });
    expect(game.state.trades).toHaveLength(0);
  });
});

describe('bankruptcy', () => {
  it('hands everything to the creditor', () => {
    const game = new TestGame().give('a', 5, 11).give('b', 3);
    game.property(5).mortgaged = true;
    game.player('a').cash = 3;
    game.player('a').releasePasses = ['tide'];
    game.roll('a', 1, 2);
    expect(() => game.act('a', { type: 'settleDebt' })).toThrow('Not enough cash');
    game.act('a', { type: 'declareBankruptcy' });
    expect(game.player('a')).toMatchObject({ bankrupt: true, cash: 0, releasePasses: [] });
    expect(game.player('b')).toMatchObject({ cash: 1493, releasePasses: ['tide'] });
    expect(game.property(5)).toMatchObject({ ownerId: 'b', mortgaged: true });
    expect(game.state.turn.playerId).toBe('b');
    expect(game.phase).toBe('awaitingRoll');
  });

  it('auctions everything when the debt is to the bank, then moves on', () => {
    const game = new TestGame().give('a', 5, 11);
    game.player('a').cash = 0;
    game.roll('a', 3, 4).act('a', { type: 'declareBankruptcy' });
    for (const expected of [5, 11]) {
      expect(game.state.auction?.tileIndex).toBe(expected);
      game.act('b', { type: 'passAuction' }).act('c', { type: 'passAuction' });
    }
    expect(game.state.turn.playerId).toBe('b');
  });

  it('ends the game when one player is left', () => {
    const game = new TestGame(2).give('b', 3);
    game.player('a').cash = 0;
    game.roll('a', 1, 2).act('a', { type: 'declareBankruptcy' });
    expect(game.state).toMatchObject({ status: 'finished', winnerId: 'b', eliminatedIds: ['a'] });
    expect(() => game.roll('b', 1, 2)).toThrow('over');
  });

  it('cannot be declared without a debt', () => {
    expect(() => new TestGame().act('a', { type: 'declareBankruptcy' })).toThrow('nothing to settle');
  });
});

describe('the clock and absent players', () => {
  it('plays for a player whose time runs out', () => {
    const game = new TestGame(2, { turnTimerSeconds: 30 });
    expect(game.state.turn.deadline).toBe(game.now + 30_000);
    game.now += 30_000;
    const next = advanceClock(game.state, game.context())!;
    expect(next.rollCount).toBe(1);
  });

  it('raises cash automatically before giving up', () => {
    const game = new TestGame().give('a', 1, 3, 4).give('b', 7 + 1);
    game.property(1).buildings = 1;
    game.player('a').cash = 0;
    game.roll('a', 3, 4);
    const next = autoPlay(game.state, game.context());
    expect(next.players[0]!.bankrupt).toBe(true);

    const solvent = new TestGame().give('a', 39);
    solvent.player('a').cash = 0;
    solvent.roll('a', 3, 4);
    const settled = autoPlay(solvent.state, solvent.context());
    expect(settled.players[0]).toMatchObject({ bankrupt: false, cash: 60 });
  });

  it('removes a player who leaves, whoever’s turn it is', () => {
    const game = new TestGame(3, { auctions: false }).give('a', 5).roll('a', 1, 2);
    const without = removePlayer(game.state, 'a', game.context());
    expect(without.turn).toMatchObject({ playerId: 'b', phase: { type: 'awaitingRoll' } });
    expect(without.properties[5]!.ownerId).toBeNull();

    const other = removePlayer(game.state, 'c', game.context());
    expect(other.turn.phase.type).toBe('awaitingPurchase');
    expect(removePlayer(other, 'b', game.context()).winnerId).toBe('a');
  });
});

describe('removed by the host', () => {
  const removeB = (game: TestGame) => removePlayer(game.state, 'b', game.context(), true);

  it('returns buildings, land and trades, without a winner while others play', () => {
    const game = new TestGame(3, { auctions: false }).give('b', 1, 3, 4, 5);
    game.property(3).buildings = 2;
    game.state.bank.houses -= 2;
    game.act('b', {
      type: 'proposeTrade',
      toId: 'c',
      give: { cash: 0, tiles: [5], releasePasses: 0 },
      receive: { cash: 300, tiles: [], releasePasses: 0 },
    });
    const after = removeB(game);
    expect(after.properties[3]).toMatchObject({ ownerId: null, buildings: 0 });
    expect(after.bank.houses).toBe(HOUSE_SUPPLY);
    expect(after).toMatchObject({ trades: [], winnerId: null, status: 'active' });
    expect(after.turn).toMatchObject({ playerId: 'a', phase: { type: 'awaitingRoll' } });
  });

  it('gives the others time to bid again when the highest bidder goes', () => {
    const game = new TestGame(3).roll('a', 1, 2).act('a', { type: 'decline' });
    game.act('b', { type: 'bid', amount: 100 });
    game.now = game.state.auction!.endsAt - 100;
    const { auction } = removeB(game);
    expect(auction).toMatchObject({ highestBid: 0, highestBidderId: null, activeBidderIds: ['a', 'c'] });
    expect(auction!.endsAt).toBeGreaterThan(game.now + 1000);
  });
});

it('never sends deck order to clients', () => {
  expect(toPublic(new TestGame().state)).not.toHaveProperty('decks');
});
