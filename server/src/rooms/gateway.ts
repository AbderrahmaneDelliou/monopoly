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
  emoteSchema,
  joinSchema,
  playerIdSchema,
  profileSchema,
  readySchema,
  resumeSchema,
  rulesSchema,
  schemaErrorKey,
} from './schemas.ts';
import { RoomStore } from './store.ts';

type NoEvents = Record<string, never>;
export type GameServer = Server<ClientToServerEvents, ServerToClientEvents, NoEvents, SocketData>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, NoEvents, SocketData>;

const TICK_MS = 250;
/** Messages one connection may send per second. Far more than a person needs. */
const RATE_LIMIT = 25;

/** Connects Socket.io to the rooms. Returns a function that stops the clock. */
export function startGateway(io: GameServer): () => void {
  const store = new RoomStore({
    roomChanged: (room) => void io.to(room.code).emit('room:state', room.toState()),
    gameChanged: (room) => {
      const game = room.gameUpdate();
      if (game) io.to(room.code).emit('game:state', game);
    },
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
    const assertNoSeat = () => {
      if (socket.data.roomCode) throw new RoomError('alreadyInRoom');
    };
    const seated = (): { room: Room; playerId: PlayerId } => {
      const { roomCode, playerId } = socket.data;
      const room = store.find(roomCode);
      if (!room || !playerId) throw new RoomError('notInRoom');
      return { room, playerId };
    };

    socket.on('room:create', (input, ack) =>
      handle(profileSchema, input, ack, (profile) => {
        assertNoSeat();
        const room = store.create(Date.now());
        return takeSeat(room, room.join(profile, socket.id, Date.now()));
      }),
    );
    socket.on('room:join', (input, ack) =>
      handle(joinSchema, input, ack, ({ code, profile }) => {
        assertNoSeat();
        const room = store.get(code);
        return takeSeat(room, room.join(profile, socket.id, Date.now()));
      }),
    );
    socket.on('room:resume', (input, ack) =>
      handle(resumeSchema, input, ack, ({ code, sessionToken, takeover }) => {
        assertNoSeat();
        const room = store.get(code);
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
      handle(playerIdSchema, input, ack, (targetId) => {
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

    socket.on('disconnect', () => {
      const { roomCode, playerId } = socket.data;
      const room = store.find(roomCode);
      if (!room || !playerId) return;
      room.disconnect(playerId, socket.id, Date.now());
      const game = room.gameUpdate();
      if (game) io.to(room.code).emit('game:state', game);
    });
  });

  const timer = setInterval(() => {
    try {
      store.tick(Date.now());
    } catch (error) {
      console.error('Clock tick failed', error);
    }
  }, TICK_MS);
  return () => clearInterval(timer);
}

/** Validates the input, runs the handler, and always answers with a `Result`. */
function handle<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  ack: unknown,
  run: (input: z.output<S>) => T,
): void {
  handleBare(ack, () => run(schema.parse(input)));
}

function handleBare<T>(ack: unknown, run: () => T): void {
  // The payload is untrusted, so the acknowledgement may be missing too.
  if (typeof ack !== 'function') return;
  let result: Result<T>;
  try {
    result = { ok: true, data: run() };
  } catch (error) {
    result = { ok: false, error: describe(error) };
  }
  ack(result);
}

function describe(error: unknown): Message {
  if (error instanceof RoomError || isRuleError(error)) return error.reason;
  if (error instanceof ZodError) return { key: schemaErrorKey(error.issues[0]?.message) };
  console.error(error);
  return { key: 'serverError' };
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
