import { PROTOCOL_VERSION } from '@lanternport/shared';
import type {
  ClientToServerEvents,
  Message,
  PlayerId,
  Result,
  SeatGrant,
  ServerToClientEvents,
  SocketData,
} from '@lanternport/shared';
import type { Server, Socket } from 'socket.io';
import { ZodError, type z } from 'zod';
import { isRuleError } from '../engine/index.ts';
import { RoomError, type Room } from './room.ts';
import {
  actionSchema,
  chatSchema,
  createSchema,
  emoteSchema,
  errorReportSchema,
  joinSchema,
  personIdSchema,
  profileSchema,
  readySchema,
  resumeSchema,
  rulesSchema,
  watchSchema,
  schemaErrorKey,
} from './schemas.ts';
import { RoomStore } from './store.ts';

type NoEvents = Record<string, never>;
export type GameServer = Server<ClientToServerEvents, ServerToClientEvents, NoEvents, SocketData>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, NoEvents, SocketData>;

const TICK_MS = 250;
/** Messages one connection may send per second. Far more than a person needs. */
const RATE_LIMIT = 25;
/** A page that keeps failing must not fill the server's log. */
const MAX_ERROR_REPORTS = 20;
/** A game record can be large, so nobody gets to ask for it over and over. */
const RECORD_PAUSE_MS = 2000;

/** Connects Socket.io to the rooms. Returns a function that stops the clock. */
export function startGateway(io: GameServer): () => void {
  const store = new RoomStore({
    roomChanged: (room) => void io.to(room.code).emit('room:state', room.toState()),
    gameChanged: (room) => {
      const game = room.gameUpdate();
      if (game) io.to(room.code).emit('game:state', game);
    },
    // Only people who watch can still be there.
    roomGone: (room) => {
      for (const id of io.sockets.adapter.rooms.get(room.code) ?? []) {
        const watcher = io.sockets.sockets.get(id);
        if (watcher) watcher.data = {};
      }
      io.to(room.code).emit('room:closed', { key: 'closedEmpty' });
      io.in(room.code).socketsLeave(room.code);
    },
    roomFailed: (room, error) => logProblem(room, 'clock', error),
  });

  io.on('connection', (socket) => {
    limitRate(socket);
    socket.emit('server:hello', { protocol: PROTOCOL_VERSION, serverTime: Date.now() });
    socket.on('client:ping', (ack) => {
      if (typeof ack === 'function') ack({ serverTime: Date.now() });
    });

    const takeSeat = (room: Room, grant: SeatGrant) => {
      void socket.join(room.code);
      socket.data = { roomCode: room.code, playerId: grant.playerId };
      return grant;
    };
    const giveUpSeat = (target: GameSocket) => {
      if (target.data.roomCode) void target.leave(target.data.roomCode);
      target.data = {};
    };
    const stopWatching = () => {
      if (!socket.data.roomCode || socket.data.playerId) return;
      store.find(socket.data.roomCode)?.unwatch(socket.id);
      giveUpSeat(socket);
    };
    const assertNoSeat = () => {
      if (socket.data.playerId) throw new RoomError('alreadyInRoom');
    };
    const seated = (): { room: Room; playerId: PlayerId } => {
      const { roomCode, playerId } = socket.data;
      const room = store.find(roomCode);
      if (!room || !playerId) throw new RoomError('notInRoom');
      return { room, playerId };
    };

    let errorReports = 0;
    let recordSentAt = 0;

    const handleBare = <T>(ack: unknown, run: () => T) =>
      respond(ack, run, (error) => logProblem(store.find(socket.data.roomCode), 'request', error));
    /** Validates the input, runs the handler, and always answers with a `Result`. */
    const handle = <S extends z.ZodType, T>(schema: S, input: unknown, ack: unknown, run: (input: z.output<S>) => T) =>
      handleBare(ack, () => run(schema.parse(input)));

    socket.on('room:create', (input, ack) =>
      handle(createSchema, input, ack, ({ profile, standing }) => {
        assertNoSeat();
        const room = store.create(Date.now());
        stopWatching();
        return takeSeat(room, room.join(profile, socket.id, Date.now(), standing));
      }),
    );
    socket.on('room:join', (input, ack) =>
      handle(joinSchema, input, ack, ({ code, profile, standing }) => {
        assertNoSeat();
        const room = store.get(code);
        const grant = room.join(profile, socket.id, Date.now(), standing);
        stopWatching();
        return takeSeat(room, { ...grant, room: room.toState() });
      }),
    );
    socket.on('room:watch', (input, ack) =>
      handle(watchSchema, input, ack, ({ code, name }) => {
        assertNoSeat();
        const room = store.get(code);
        stopWatching();
        const grant = room.watch(socket.id, name);
        void socket.join(room.code);
        socket.data = { roomCode: room.code };
        return grant;
      }),
    );
    socket.on('room:resume', (input, ack) =>
      handle(resumeSchema, input, ack, ({ code, sessionToken, takeover }) => {
        const room = store.get(code);
        // Asking twice is fine: on a slow connection the first answer may have come too late.
        const isOwnSeat = socket.data.playerId && room.holdsSeat(socket.data.playerId, sessionToken);
        if (!isOwnSeat) assertNoSeat();
        stopWatching();
        const { grant, replacedSocketId } = room.resume(
          sessionToken,
          takeover,
          socket.id,
          Date.now(),
        );
        const replaced = replacedSocketId && io.sockets.sockets.get(replacedSocketId);
        if (replaced) {
          giveUpSeat(replaced);
          replaced.emit('room:closed', { key: 'closedOtherTab' });
        }
        const seat = takeSeat(room, grant);
        const game = room.gameUpdate();
        if (game) socket.to(room.code).emit('game:state', game);
        return seat;
      }),
    );

    socket.on('room:leave', (ack) =>
      handleBare(ack, () => {
        if (!socket.data.playerId) return stopWatching();
        const { room, playerId } = seated();
        giveUpSeat(socket);
        room.leave(playerId, Date.now());
      }),
    );
    socket.on('room:profile', (input, ack) =>
      handle(profileSchema, input, ack, (profile) => {
        const { room, playerId } = seated();
        room.setProfile(playerId, profile);
      }),
    );
    socket.on('room:ready', (input, ack) =>
      handle(readySchema, input, ack, (ready) => {
        const { room, playerId } = seated();
        room.setReady(playerId, ready);
      }),
    );
    socket.on('room:rules', (input, ack) =>
      handle(rulesSchema, input, ack, (rules) => {
        const { room, playerId } = seated();
        room.setRules(playerId, rules);
      }),
    );
    socket.on('room:kick', (input, ack) =>
      handle(personIdSchema, input, ack, (targetId) => {
        const { room, playerId } = seated();
        const socketId = room.kick(playerId, targetId, Date.now());
        const target = socketId && io.sockets.sockets.get(socketId);
        if (target) {
          giveUpSeat(target);
          target.emit('room:closed', { key: 'closedRemoved' });
        }
      }),
    );
    socket.on('room:start', (ack) =>
      handleBare(ack, () => {
        const { room, playerId } = seated();
        room.start(playerId, Date.now());
      }),
    );
    socket.on('room:rematch', (ack) =>
      handleBare(ack, () => {
        const { room, playerId } = seated();
        room.rematch(playerId);
      }),
    );

    socket.on('game:action', (input, ack) =>
      handle(actionSchema, input, ack, (action) => {
        const { room, playerId } = seated();
        room.act(playerId, action, Date.now());
      }),
    );
    socket.on('game:emote', (input) => {
      const emote = emoteSchema.safeParse(input);
      const { roomCode, playerId } = socket.data;
      if (emote.success && roomCode && playerId) {
        io.to(roomCode).emit('game:emote', { playerId, emote: emote.data });
      }
    });

    socket.on('chat:send', (input, ack) =>
      handle(chatSchema, input, ack, (text) => {
        const { room, playerId } = seated();
        io.to(room.code).emit('chat:message', room.say(playerId, text, Date.now()));
      }),
    );

    socket.on('game:record', (ack) =>
      handleBare(ack, () => {
        const room = store.find(socket.data.roomCode);
        if (!room) throw new RoomError('notInRoom');
        if (Date.now() - recordSentAt < RECORD_PAUSE_MS) throw new RoomError('notNow');
        recordSentAt = Date.now();
        return room.gameRecord();
      }),
    );
    socket.on('client:error', (input) => {
      const report = errorReportSchema.safeParse(input);
      if (!report.success || ++errorReports > MAX_ERROR_REPORTS) return;
      const room = store.find(socket.data.roomCode);
      logProblem(room, `browser of ${room?.nameOf(socket.data.playerId) ?? 'a visitor'}`, report.data);
    });

    socket.on('disconnect', () => {
      stopWatching();
      const { roomCode, playerId } = socket.data;
      const room = store.find(roomCode);
      if (!room || !playerId) return;
      room.disconnect(playerId, socket.id, Date.now());
      const game = room.gameUpdate();
      if (game) io.to(room.code).emit('game:state', game);
    });
  });

  const timer = setInterval(() => {
    store.tick(Date.now());
  }, TICK_MS);
  return () => clearInterval(timer);
}

/** Always answers with a `Result`. */
function respond<T>(ack: unknown, run: () => T, onUnexpected: (error: unknown) => void): void {
  // The payload is untrusted, so the acknowledgement may be missing too.
  if (typeof ack !== 'function') return;
  let result: Result<T>;
  try {
    result = { ok: true, data: run() };
  } catch (error) {
    const reason = explain(error);
    if (!reason) onUnexpected(error);
    result = { ok: false, error: reason ?? { key: 'serverError' } };
  }
  ack(result);
}

/** What to tell the player, or `null` for a bug of ours. */
function explain(error: unknown): Message | null {
  if (error instanceof RoomError || isRuleError(error)) return error.reason;
  if (error instanceof ZodError) return { key: schemaErrorKey(error.issues[0]?.message) };
  return null;
}

/** Problems go to the server's own log, and into the record of the game they happened in. */
function logProblem(room: Room | undefined, where: string, error: unknown): void {
  const text = `${where}: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`;
  console.error(`${new Date().toISOString()} PROBLEM ${room ? `room ${room.code}, ` : ''}${text}`);
  room?.noteProblem(text, Date.now());
}

function limitRate(socket: GameSocket): void {
  let windowStart = Date.now();
  let count = 0;
  socket.use((_event, next) => {
    const now = Date.now();
    if (now - windowStart > 1000) {
      windowStart = now;
      count = 0;
    }
    count += 1;
    if (count <= RATE_LIMIT) next();
  });
}
