import { randomInt } from 'node:crypto';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@lanternport/shared';
import { Room, RoomError, type RoomListener } from './room.ts';

const MAX_ROOMS = 1000;
/** Rooms with nobody connected are kept this long, so a group can come back after a break. */
const EMPTY_ROOM_TTL_MS = 2 * 60 * 60 * 1000;

/** Dice must be unpredictable, so use the system's secure source instead of Math.random. */
const secureRandom = () => randomInt(2 ** 32) / 2 ** 32;

export interface StoreListener extends RoomListener {
  roomGone(room: Room): void;
  /** Something unexpected happened to a room by itself. The others must not suffer. */
  roomFailed(room: Room, error: unknown): void;
}

/** All rooms, in memory. Restarting the server ends every game. */
export class RoomStore {
  private readonly rooms = new Map<string, Room>();
  private readonly listener: StoreListener;

  constructor(listener: StoreListener) {
    this.listener = listener;
  }

  create(now: number): Room {
    if (this.rooms.size >= MAX_ROOMS) throw new RoomError('serverFull');
    let code: string;
    do code = randomCode();
    while (this.rooms.has(code));
    const room = new Room(code, now, this.listener, secureRandom);
    this.rooms.set(code, room);
    return room;
  }

  get(code: string): Room {
    const room = this.rooms.get(code);
    if (!room) throw new RoomError('noRoom', { code });
    return room;
  }

  find(code: string | undefined): Room | undefined {
    return code === undefined ? undefined : this.rooms.get(code);
  }

  tick(now: number): void {
    for (const [code, room] of this.rooms) {
      try {
        room.tick(now);
      } catch (error) {
        this.listener.roomFailed(room, error);
      }
      if (!room.isEmpty && now - room.lastActiveAt <= EMPTY_ROOM_TTL_MS) continue;
      this.rooms.delete(code);
      this.listener.roomGone(room);
    }
  }
}

function randomCode(): string {
  const letters = Array.from(
    { length: ROOM_CODE_LENGTH },
    () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)],
  );
  return letters.join('');
}
