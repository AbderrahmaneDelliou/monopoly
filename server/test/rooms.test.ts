import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { CHAT_BURST, CHAT_MAX_LENGTH } from '@lanternport/shared';
import type {
  ChatMessage,
  ClientToServerEvents,
  Message,
  PlayerProfile,
  PublicGameState,
  Result,
  RoomState,
  SeatGrant,
  ServerToClientEvents,
  WatchGrant,
} from '@lanternport/shared';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Room } from '../src/rooms/room.ts';
import { startGateway, type GameServer } from '../src/rooms/gateway.ts';
import { seeded } from './helpers.ts';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const profile = (name: string): PlayerProfile => ({ name, color: 'sky', token: 'gull' });

describe('rooms over the network', () => {
  let io: GameServer;
  let stop: () => void;
  let url: string;
  let clients: Client[];

  beforeEach(async () => {
    const http = createServer();
    io = new Server(http);
    stop = startGateway(io);
    await new Promise<void>((resolve) => http.listen(0, resolve));
    url = `http://localhost:${(http.address() as AddressInfo).port}`;
    clients = [];
  });
  afterEach(async () => {
    for (const client of clients) client.disconnect();
    stop();
    await io.close();
  });

  const open = () => {
    const client: Client = connect(url, { forceNew: true, transports: ['websocket'] });
    clients.push(client);
    return client;
  };
  // Loose on purpose: some tests send things a real client never would.
  const send = async <T = unknown>(client: Client, event: string, ...args: unknown[]) =>
    (await (client as Socket).timeout(2000).emitWithAck(event, ...args)) as Result<T>;
  const must = async <T = unknown>(client: Client, event: string, ...args: unknown[]) => {
    const result = await send<T>(client, event, ...args);
    if (!result.ok) throw new Error(result.error.key);
    return result.data;
  };

  async function twoPlayers() {
    const [host, guest] = [open(), open()];
    const hostSeat = await must<SeatGrant>(host, 'room:create', { profile: profile('Ada') });
    const { code } = hostSeat.room;
    const guestSeat = await must<SeatGrant>(guest, 'room:join', { code, profile: profile('Bo') });
    return { host, guest, hostSeat, guestSeat, code };
  }

  async function startedGame() {
    const table = await twoPlayers();
    const started = new Promise<PublicGameState>((resolve) =>
      table.guest.once('game:state', resolve),
    );
    await must(table.guest, 'room:ready', true);
    await must(table.host, 'room:start');
    return { ...table, game: await started };
  }

  it('sends each log line once, and all of them to someone who comes back', async () => {
    const { host, guest, hostSeat, guestSeat, code, game } = await startedGame();
    const updates: PublicGameState[] = [game];
    guest.on('game:state', (update) => updates.push(update));
    const acting = game.turn.playerId === hostSeat.playerId ? host : guest;
    await must(acting, 'game:action', { type: 'roll' });
    await must(guest, 'room:profile', profile('Bo')).catch(() => {}); // Later than the update.

    const received = updates.flatMap(({ log }) => log.map(({ id }) => id));
    expect(new Set(received).size).toBe(received.length);
    const again = await must<SeatGrant>(open(), 'room:resume', {
      code,
      sessionToken: guestSeat.sessionToken,
      takeover: true,
    });
    expect(again.game!.log.map(({ id }) => id)).toEqual(received);
  });

  it('sends moves only once, so that a refresh does not make tokens walk again', async () => {
    const { host, guest, hostSeat, guestSeat, code, game } = await startedGame();
    const hostActs = game.turn.playerId === hostSeat.playerId;
    const [actor, friend, seat] = hostActs ? [host, guest, hostSeat] : [guest, host, guestSeat];
    const updates: PublicGameState[] = [];
    friend.on('game:state', (update) => updates.push(update));
    await must(actor, 'game:action', { type: 'roll' });
    for (let refresh = 0; refresh < 2; refresh++) {
      const again = await must<SeatGrant>(open(), 'room:resume', { code, sessionToken: seat.sessionToken, takeover: true });
      expect(again.game!.rollCount).toBe(1);
    }
    await vi.waitFor(() => expect(updates.length).toBeGreaterThanOrEqual(3));
    expect(updates.map(({ moves }) => moves.length > 0)).toEqual([true, ...updates.slice(1).map(() => false)]);
  });

  it('gives the same seat again to someone whose first answer got lost', async () => {
    const { guest, guestSeat, code } = await twoPlayers();
    const input = { code, sessionToken: guestSeat.sessionToken, takeover: true };
    expect(await send(guest, 'room:resume', input)).toMatchObject({ ok: true, data: { playerId: guestSeat.playerId } });
    expect(await send(guest, 'chat:send', 'still here')).toMatchObject({ ok: true });
  });

  it('counts a crown and a loss, on top of what players bring along', async () => {
    const host = open();
    const { room, playerId } = await must<SeatGrant>(host, 'room:create', { profile: profile('Ada'), standing: { wins: 2, losses: 5 } });
    const guest = open();
    await must(guest, 'room:join', { code: room.code, profile: profile('Bo') });
    await must(guest, 'room:ready', true);
    await must(host, 'room:start');
    const finished = new Promise<RoomState>((resolve) =>
      host.on('room:state', (state) => state.players.length === 1 && resolve(state)),
    );
    await must(guest, 'room:leave');
    expect((await finished).players).toMatchObject([{ id: playerId, wins: 3, losses: 5 }]);
    const invalid = { profile: profile('Cy'), standing: { wins: -1, losses: 1e9 } };
    expect(await send(open(), 'room:create', invalid)).toMatchObject({ ok: false });
  });

  it('passes chat on, tidies it up, and keeps it for someone who comes back', async () => {
    const { host, guest, hostSeat, guestSeat, code } = await twoPlayers();
    const heard = new Promise<ChatMessage>((resolve) => guest.once('chat:message', resolve));
    await must(host, 'chat:send', '  hello\n\n there ');
    expect(await heard).toMatchObject({ playerId: hostSeat.playerId, name: 'Ada', text: 'hello there', afterLogId: 0 });
    const again = await must<SeatGrant>(open(), 'room:resume', {
      code,
      sessionToken: guestSeat.sessionToken,
      takeover: true,
    });
    expect(again.chat).toEqual([await heard]);
  });

  it('remembers where in the game a message was sent', async () => {
    const { host, game } = await startedGame();
    const heard = new Promise<ChatMessage>((resolve) => host.once('chat:message', resolve));
    await must(host, 'chat:send', 'good luck');
    expect((await heard).afterLogId).toBe(game.log.at(-1)!.id);
  });

  it('refuses empty, huge, odd and rapid messages, and strangers', async () => {
    const { host } = await twoPlayers();
    for (const text of ['   ', 'x'.repeat(CHAT_MAX_LENGTH + 1), 7, null, { text: 'hi' }]) {
      expect(await send(host, 'chat:send', text)).toMatchObject({ ok: false, error: { key: 'badInput' } });
    }
    expect(await send(open(), 'chat:send', 'hi')).toMatchObject({ ok: false, error: { key: 'notInRoom' } });
    for (let i = 0; i < CHAT_BURST; i++) await must(host, 'chat:send', `message ${i}`);
    expect(await send(host, 'chat:send', 'more')).toMatchObject({ ok: false, error: { key: 'chatTooFast' } });
  });

  it('creates a room with a 4-letter code and lets a friend join in lower case', async () => {
    const host = open();
    const { room } = await must<SeatGrant>(host, 'room:create', { profile: profile('Ada') });
    expect(room.code).toMatch(/^[A-Z]{4}$/);
    const seat = await must<SeatGrant>(open(), 'room:join', {
      code: room.code.toLowerCase(),
      profile: profile('Bo'),
    });
    expect(seat.room.players).toHaveLength(2);
    expect(new Set(seat.room.players.map((player) => player.color)).size).toBe(2);
  });

  it('seats ten players with their own colours and tokens, and refuses an eleventh', async () => {
    const { host, guest, code } = await twoPlayers();
    const rest = await Promise.all(
      ['Cy', 'Di', 'Ed', 'Flo', 'Gus', 'Hana', 'Ida', 'Jo'].map(async (name) => {
        const client = open();
        await must<SeatGrant>(client, 'room:join', { code, profile: profile(name) });
        return client;
      }),
    );
    expect(await send(open(), 'room:join', { code, profile: profile('Ivo') })).toEqual({
      ok: false,
      error: { key: 'roomFull' },
    });
    const started = new Promise<PublicGameState>((resolve) => guest.once('game:state', resolve));
    for (const client of [guest, ...rest]) await must(client, 'room:ready', true);
    await must(host, 'room:start');
    const { players } = await started;
    expect(players).toHaveLength(10);
    expect(new Set(players.map((player) => player.color)).size).toBe(10);
    expect(new Set(players.map((player) => player.token)).size).toBe(10);
  });

  it('never puts a session token in what other players receive', async () => {
    const { host, guest, hostSeat } = await twoPlayers();
    const state = new Promise<RoomState>((resolve) => guest.once('room:state', resolve));
    await must(host, 'room:rules', { jackpot: true });
    expect(JSON.stringify(await state)).not.toContain(hostSeat.sessionToken);
  });

  it('lets only the host change rules, and only to allowed values', async () => {
    const { host, guest } = await twoPlayers();
    expect(await send(guest, 'room:rules', { jackpot: true })).toMatchObject({ ok: false });
    expect(await send(host, 'room:rules', { startingCash: 999_999 })).toMatchObject({ ok: false });
    expect(await send(host, 'room:rules', { startingCash: 2500 })).toMatchObject({ ok: true });
  });

  it('starts only when everyone is ready, and hides the decks', async () => {
    const { host } = await twoPlayers();
    expect(await send(host, 'room:start')).toEqual({ ok: false, error: { key: 'playerNotReady', params: { player: 'Bo' } } });
    const { game } = await startedGame();
    expect(game.players).toHaveLength(2);
    expect(game).not.toHaveProperty('decks');
  });

  it('refuses actions out of turn and survives nonsense', async () => {
    const { host, guest, hostSeat, game } = await startedGame();
    const waiting = game.turn.playerId === hostSeat.playerId ? guest : host;
    expect(await send(waiting, 'game:action', { type: 'roll' })).toEqual({
      ok: false,
      error: { key: 'notYourTurn' },
    });
    for (const junk of [null, 7, 'roll', {}, { type: 'bid', amount: -5 }, { type: 'bid', amount: 1.5 }]) {
      expect(await send(host, 'game:action', junk)).toMatchObject({ ok: false });
    }
    (host as Socket).emit('game:action');
    (host as Socket).emit('room:create', null);
    expect(await send(waiting === host ? guest : host, 'game:action', { type: 'roll' })).toMatchObject({ ok: true });
  });

  it('gives a seat back after a disconnect', async () => {
    const { guest, guestSeat, code } = await startedGame();
    guest.disconnect();
    const again = await must<SeatGrant>(open(), 'room:resume', {
      code,
      sessionToken: guestSeat.sessionToken,
      takeover: false,
    });
    expect(again.playerId).toBe(guestSeat.playerId);
    expect(again.game?.players).toHaveLength(2);
  });

  it('only replaces a live tab when asked to, and tells the old one', async () => {
    const { guest, guestSeat, code } = await startedGame();
    const input = { code, sessionToken: guestSeat.sessionToken };
    expect(await send(open(), 'room:resume', { ...input, takeover: false })).toMatchObject({ ok: false });
    const closed = new Promise<Message>((resolve) => guest.once('room:closed', resolve));
    await must(open(), 'room:resume', { ...input, takeover: true });
    expect(await closed).toEqual({ key: 'closedOtherTab' });
  });

  it('refuses a made-up session token', async () => {
    const { code } = await startedGame();
    const input = { code, sessionToken: 'guess', takeover: true };
    expect(await send(open(), 'room:resume', input)).toMatchObject({ ok: false });
  });

  it('lets people watch a game without a seat, and never act in it', async () => {
    const { host, hostSeat, guest, code, game } = await startedGame();
    const watcher = open();
    const view = await must<WatchGrant>(watcher, 'room:watch', { code: code.toLowerCase(), name: ' Vi ' });
    expect(view.game?.players).toHaveLength(2);
    expect(view.room.watchers).toEqual([{ id: expect.any(String), name: 'Vi' }]);
    expect(JSON.stringify(view)).not.toMatch(/sessionToken|decks/);
    for (const [event, input] of [['game:action', { type: 'roll' }], ['chat:send', 'hi'], ['room:kick', hostSeat.playerId]] as const) {
      expect(await send(watcher, event, input)).toMatchObject({ ok: false, error: { key: 'notInRoom' } });
    }
    const seen = new Promise<PublicGameState>((resolve) => watcher.once('game:state', resolve));
    await must(game.turn.playerId === hostSeat.playerId ? host : guest, 'game:action', { type: 'roll' });
    expect((await seen).rollCount).toBe(1);

    const left = new Promise<RoomState>((resolve) => host.on('room:state', (room) => room.watchers.length === 0 && resolve(room)));
    await must(watcher, 'room:leave');
    await left;
  });

  it('lets someone who watches take a seat before the game starts', async () => {
    const { code } = await twoPlayers();
    const watcher = open();
    await must(watcher, 'room:watch', { code });
    const { room } = await must<SeatGrant>(watcher, 'room:join', { code, profile: profile('Cy') });
    expect(room).toMatchObject({ watchers: [], players: [{}, {}, { name: 'Cy' }] });
  });

  it('tells people who watch when everyone else has gone', async () => {
    const { host, guest, code } = await twoPlayers();
    const watcher = open();
    await must(watcher, 'room:watch', { code });
    const closed = new Promise<Message>((resolve) => watcher.once('room:closed', resolve));
    await must(host, 'room:leave');
    await must(guest, 'room:leave');
    expect(await closed).toEqual({ key: 'closedEmpty' });
    await must(watcher, 'room:create', { profile: profile('Dee') });
  });

  it('records the game for a problem report, without anything secret', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { host, guest, hostSeat, guestSeat, game } = await startedGame();
    const [acting, waiting] = game.turn.playerId === hostSeat.playerId ? [host, guest] : [guest, host];
    await send(waiting, 'game:action', { type: 'roll' });
    await must(acting, 'game:action', { type: 'roll' });
    await must(acting, 'chat:send', 'my secret plan');
    acting.emit('client:error', 'TypeError: something broke');
    const record = await must<string>(acting, 'game:record');
    expect(record).toContain('refused: It is not your turn');
    expect(record).toMatch(/(Ada|Bo) rolled \d and \d/);
    expect(record).toMatch(/moves 0 Harbour Gate -> \d+/);
    expect(record).toContain('something broke');
    for (const secret of [hostSeat.sessionToken, guestSeat.sessionToken, 'secret plan']) expect(record).not.toContain(secret);
    expect(await send(acting, 'game:record')).toMatchObject({ ok: false });
    quiet.mockRestore();
  });

  it('lets the host remove a player mid-game, for good', async () => {
    const { host, guest, hostSeat, guestSeat, code } = await twoPlayers();
    const third = open();
    await must(third, 'room:join', { code, profile: profile('Cy') });
    for (const client of [guest, third]) await must(client, 'room:ready', true);
    await must(host, 'room:start');
    expect(await send(guest, 'room:kick', hostSeat.playerId)).toMatchObject({ ok: false, error: { key: 'hostOnly' } });

    const told = new Promise<Message>((resolve) => guest.once('room:closed', resolve));
    const counted = new Promise<RoomState>((resolve) =>
      guest.on('room:state', (room) => room.players.some(({ losses }) => losses === 1) && resolve(room)),
    );
    const after = new Promise<PublicGameState>((resolve) =>
      // The state of the start may still be on its way.
      host.on('game:state', (game) => game.log.some(({ message }) => message.key === 'logRemoved') && resolve(game)),
    );
    await must(host, 'room:kick', guestSeat.playerId);
    expect(await told).toEqual({ key: 'closedRemoved' });
    await counted;
    const game = await after;
    expect(game).toMatchObject({ status: 'active', winnerId: null });
    expect(game.players.find(({ id }) => id === guestSeat.playerId)!.bankrupt).toBe(true);

    expect(await send(guest, 'game:action', { type: 'roll' })).toMatchObject({ error: { key: 'notInRoom' } });
    const resume = { code, sessionToken: guestSeat.sessionToken, takeover: true };
    expect(await send(guest, 'room:resume', resume)).toMatchObject({ error: { key: 'seatGone' } });
    expect(await send(guest, 'room:join', { code, profile: profile('Bo') })).toMatchObject({ error: { key: 'joinTooLate' } });
  });

  it('lets only the host remove someone who watches', async () => {
    const { host, guest, code } = await twoPlayers();
    const watcher = open();
    const { room } = await must<WatchGrant>(watcher, 'room:watch', { code });
    const { id } = room.watchers[0]!;
    expect(await send(guest, 'room:kick', id)).toMatchObject({ ok: false, error: { key: 'hostOnly' } });
    const told = new Promise<Message>((resolve) => watcher.once('room:closed', resolve));
    await must(host, 'room:kick', id);
    expect(await told).toEqual({ key: 'closedRemoved' });
    expect(await send(host, 'room:kick', id)).toMatchObject({ ok: false });
  });

  it('ends the game when the only opponent leaves', async () => {
    const { host, guest, hostSeat } = await startedGame();
    const ended = new Promise<PublicGameState>((resolve) =>
      host.on('game:state', (game) => game.status === 'finished' && resolve(game)),
    );
    await must(guest, 'room:leave');
    expect((await ended).winnerId).toBe(hostSeat.playerId);
    await must(host, 'room:rematch');
  });
});

describe('absent players', () => {
  const quiet = { roomChanged: () => {}, gameChanged: () => {} };

  function playingRoom() {
    const room = new Room('TEST', 0, quiet, seeded(1));
    const host = room.join(profile('Ada'), 's1', 0);
    const guest = room.join(profile('Bo'), 's2', 0);
    room.setReady(guest.playerId, true);
    return { room, host, guest };
  }

  it('frees a lobby seat after a minute and passes on the host role', () => {
    const { room, host, guest } = playingRoom();
    room.disconnect(host.playerId, 's1', 0);
    room.tick(30_000);
    expect(room.toState().players).toHaveLength(2);
    room.tick(61_000);
    expect(room.toState()).toMatchObject({ hostId: guest.playerId, players: [{ name: 'Bo' }] });
  });

  it('passes on the host role when the host stays away from a game', () => {
    const { room, host, guest } = playingRoom();
    room.start(host.playerId, 0);
    room.disconnect(host.playerId, 's1', 0);
    room.tick(40_000);
    expect(room.toState().hostId).toBe(host.playerId);
    room.tick(46_000);
    expect(room.toState().hostId).toBe(guest.playerId);
    expect(room.kick(guest.playerId, host.playerId, 47_000)).toBeNull();
    expect(room.publicGame()).toMatchObject({ status: 'finished', winnerId: guest.playerId });
  });

  it('plays for someone who is away, and pauses when everyone is', () => {
    const { room, host, guest } = playingRoom();
    room.start(host.playerId, 0);
    const actingId = room.publicGame()!.turn.playerId;
    const [away, awaySocket, here, hereSocket] =
      actingId === host.playerId
        ? [host, 's1', guest, 's2']
        : [guest, 's2', host, 's1'];
    room.disconnect(away.playerId, awaySocket, 0);
    room.tick(40_000);
    expect(room.publicGame()!.rollCount).toBe(0);
    room.tick(46_000);
    expect(room.publicGame()!.rollCount).toBe(1);

    room.disconnect(here.playerId, hereSocket, 46_000);
    const { version } = room.publicGame()!;
    room.tick(500_000);
    expect(room.publicGame()!.version).toBe(version);
  });
});
