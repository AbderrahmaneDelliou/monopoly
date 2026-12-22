import { randomUUID } from 'node:crypto';
import {
  AUCTION_SECONDS,
  CHAT_BURST,
  CHAT_BURST_MS,
  CHAT_LIMIT,
  DEFAULT_HOUSE_RULES,
  MAX_PLAYERS,
  MAX_WATCHERS,
  MIN_PLAYERS,
  PLAYER_COLORS,
  TOKENS,
  actingPlayerId,
} from '@lanternport/shared';
import type {
  ChatMessage,
  GameAction,
  GameState,
  HouseRules,
  Message,
  MessageParams,
  PlayerId,
  PlayerProfile,
  RoomState,
  SeatGrant,
  Standing,
  TextKey,
  WatchGrant,
  Watcher,
} from '@lanternport/shared';
import {
  advanceClock,
  applyAction,
  autoPlay,
  createGame,
  isRuleError,
  removePlayer,
  restartTurnTimer,
  toPublic,
  type EngineContext,
} from '../engine/index.ts';
import { GameRecord, describeAction } from './record.ts';

/** A request the room refuses. The reason is shown to the player, in their language. */
export class RoomError extends Error {
  readonly reason: Message;

  constructor(key: TextKey, params?: MessageParams) {
    super(key);
    this.reason = { key, params };
  }
}

/** Someone who drops out of the lobby keeps their seat this long. */
const LOBBY_GRACE_MS = 60_000;
/** Someone who drops out of a game is played for after this long, so friends are not stuck. */
const AWAY_GRACE_MS = 45_000;
/** Pause between steps taken for an absent player, so others can follow along. */
const AUTOPLAY_STEP_MS = 3_000;

const NO_GAMES: Standing = { wins: 0, losses: 0 };

interface Seat extends PlayerProfile {
  id: PlayerId;
  sessionToken: string;
  ready: boolean;
  /** `null` while disconnected. */
  socketId: string | null;
  disconnectedAt: number;
  /** When this player's latest chat messages were sent. */
  chattedAt: number[];
  /** Every game this player has finished, here and in earlier rooms. */
  standing: Standing;
}

export interface RoomListener {
  roomChanged(room: Room): void;
  gameChanged(room: Room): void;
}

/** One private room: its seats, its house rules, and the game being played in it. */
export class Room {
  readonly code: string;
  /** When the room last had someone connected. */
  lastActiveAt: number;

  private seats: Seat[] = [];
  private hostId: PlayerId = '';
  private rules: HouseRules = { ...DEFAULT_HOUSE_RULES };
  private game: GameState | null = null;
  /** The newest log line that players have been sent. */
  private sentLogId = 0;
  /** The newest version that players have been sent. */
  private sentVersion = 0;
  /** The current game, or the latest one while the next has not started. */
  private record: GameRecord | null = null;
  /** Sockets that follow the room without a seat. They never keep it alive. */
  private readonly watchers = new Map<string, Watcher>();
  private chat: ChatMessage[] = [];
  private nextChatId = 1;
  private gameChangedAt = 0;
  private wasEmpty = false;
  private readonly listener: RoomListener;
  private readonly random: () => number;

  constructor(code: string, now: number, listener: RoomListener, random: () => number) {
    this.code = code;
    this.lastActiveAt = now;
    this.listener = listener;
    this.random = random;
  }

  // --- Seats -------------------------------------------------------------

  join(profile: PlayerProfile, socketId: string, now: number, standing: Standing = NO_GAMES): SeatGrant {
    if (this.game) throw new RoomError('joinTooLate');
    if (this.seats.length >= MAX_PLAYERS) throw new RoomError('roomFull');
    this.assertNameFree(profile.name);

    const isTaken = (key: 'color' | 'token', value: string) =>
      this.seats.some((seat) => seat[key] === value);
    const seat: Seat = {
      id: randomUUID(),
      sessionToken: randomUUID(),
      name: profile.name,
      // Colours and tokens are unique, so fall back to a free one instead of refusing the player.
      color: isTaken('color', profile.color)
        ? PLAYER_COLORS.find((color) => !isTaken('color', color))!
        : profile.color,
      token: isTaken('token', profile.token)
        ? TOKENS.find((token) => !isTaken('token', token))!
        : profile.token,
      ready: false,
      socketId,
      disconnectedAt: 0,
      chattedAt: [],
      standing: { ...standing },
    };
    this.seats.push(seat);
    if (this.seats.length === 1) this.hostId = seat.id;
    this.lastActiveAt = now;
    this.listener.roomChanged(this);
    return this.grant(seat);
  }

  holdsSeat(playerId: PlayerId, sessionToken: string): boolean {
    return this.seats.some((seat) => seat.id === playerId && seat.sessionToken === sessionToken);
  }

  /** Returns the seat and the socket it replaces, if one was still connected. */
  resume(sessionToken: string, takeover: boolean, socketId: string, now: number) {
    const seat = this.seats.find((candidate) => candidate.sessionToken === sessionToken);
    if (!seat) throw new RoomError('seatGone');
    if (seat.socketId && !takeover) throw new RoomError('seatInUse');
    const replacedSocketId = seat.socketId === socketId ? null : seat.socketId;
    seat.socketId = socketId;
    this.lastActiveAt = now;
    if (this.wasEmpty && this.game) {
      // Nobody was here to use the time, so nobody should lose their turn over it.
      const ctx = this.context(now);
      this.game = structuredClone(this.game);
      restartTurnTimer(this.game, ctx);
      const { auction } = this.game;
      if (auction) auction.endsAt = Math.max(auction.endsAt, now + AUCTION_SECONDS * 1000);
      this.game.moves = [];
      this.game.version += 1;
    }
    this.record?.note(`${seat.name} is back`, now);
    this.wasEmpty = false;
    this.gameChangedAt = now;
    this.syncConnections();
    this.listener.roomChanged(this);
    return { grant: this.grant(seat), replacedSocketId };
  }

  disconnect(playerId: PlayerId, socketId: string, now: number): void {
    const seat = this.seats.find((candidate) => candidate.id === playerId);
    if (!seat || seat.socketId !== socketId) return;
    seat.socketId = null;
    seat.disconnectedAt = now;
    this.record?.note(`${seat.name} lost the connection`, now);
    this.lastActiveAt = now;
    this.wasEmpty = this.seats.every((other) => other.socketId === null);
    this.syncConnections();
    this.listener.roomChanged(this);
  }

  /** Leaves for good. During a game the player's property goes back to the bank. */
  leave(playerId: PlayerId, now: number, removedByHost = false): void {
    const cause = `${this.seat(playerId).name} ${removedByHost ? 'was removed by the host' : 'left for good'}`;
    if (this.game) this.setGame(removePlayer(this.game, playerId, this.context(now), removedByHost), now, cause);
    this.seats = this.seats.filter((seat) => seat.id !== playerId);
    this.passOnHost();
    this.listener.roomChanged(this);
  }

  /** Removes a player or someone who watches. Returns their socket, if they are connected. */
  kick(hostId: PlayerId, id: string, now: number): string | null {
    this.assertHost(hostId);
    if (hostId === id) throw new RoomError('cannotRemoveSelf');
    for (const [socketId, watcher] of this.watchers) {
      if (watcher.id !== id) continue;
      this.unwatch(socketId);
      return socketId;
    }
    const { socketId } = this.seat(id);
    this.leave(id, now, true);
    return socketId;
  }

  // --- Watching ----------------------------------------------------------

  watch(socketId: string, name: string | null = null): WatchGrant {
    if (this.watchers.size >= MAX_WATCHERS) throw new RoomError('tooManyWatchers');
    this.watchers.set(socketId, { id: randomUUID(), name });
    this.listener.roomChanged(this);
    return { room: this.toState(), game: this.publicGame(), chat: this.chat };
  }

  unwatch(socketId: string): void {
    if (this.watchers.delete(socketId)) this.listener.roomChanged(this);
  }

  // --- Lobby -------------------------------------------------------------

  setProfile(playerId: PlayerId, profile: PlayerProfile): void {
    this.assertInLobby();
    const seat = this.seat(playerId);
    this.assertNameFree(profile.name, playerId);
    const others = this.seats.filter((other) => other.id !== playerId);
    if (others.some((other) => other.color === profile.color)) {
      throw new RoomError('colorTaken');
    }
    if (others.some((other) => other.token === profile.token)) {
      throw new RoomError('tokenTaken');
    }
    Object.assign(seat, profile);
    this.listener.roomChanged(this);
  }

  setReady(playerId: PlayerId, ready: boolean): void {
    this.assertInLobby();
    this.seat(playerId).ready = ready;
    this.listener.roomChanged(this);
  }

  setRules(hostId: PlayerId, rules: Partial<HouseRules>): void {
    this.assertHost(hostId);
    this.assertInLobby();
    this.rules = { ...this.rules, ...rules };
    this.listener.roomChanged(this);
  }

  start(hostId: PlayerId, now: number): void {
    this.assertHost(hostId);
    this.assertInLobby();
    if (this.seats.length < MIN_PLAYERS) throw new RoomError('needFriend');
    const waiting = this.seats.find((seat) => seat.id !== hostId && !(seat.ready && seat.socketId));
    if (waiting) throw new RoomError('playerNotReady', { player: waiting.name });
    const seats = this.seats.map(({ id, name, color, token }) => ({ id, name, color, token }));
    this.sentLogId = 0;
    this.sentVersion = 0;
    const game = createGame(seats, this.rules, this.context(now));
    this.record = new GameRecord(this.code, game, now);
    this.setGame(game, now);
    this.listener.roomChanged(this);
  }

  rematch(hostId: PlayerId): void {
    this.assertHost(hostId);
    if (this.game?.status !== 'finished') throw new RoomError('stillPlaying');
    this.game = null;
    // The next game counts its log lines from the start again.
    this.chat = this.chat.map((message) => ({ ...message, afterLogId: 0 }));
    for (const seat of this.seats) seat.ready = false;
    this.listener.roomChanged(this);
  }

  // --- Chat --------------------------------------------------------------

  /** Anyone with a seat may talk, also in the lobby or after going bankrupt. */
  say(playerId: PlayerId, text: string, now: number): ChatMessage {
    const seat = this.seat(playerId);
    const recent = seat.chattedAt.filter((at) => now - at < CHAT_BURST_MS);
    if (recent.length >= CHAT_BURST) throw new RoomError('chatTooFast');
    seat.chattedAt = [...recent, now];
    const message: ChatMessage = {
      id: this.nextChatId++,
      playerId,
      name: seat.name,
      color: seat.color,
      text,
      afterLogId: this.game?.log.at(-1)?.id ?? 0,
    };
    this.chat = [...this.chat, message].slice(-CHAT_LIMIT);
    return message;
  }

  // --- Game --------------------------------------------------------------

  act(playerId: PlayerId, action: GameAction, now: number): void {
    if (!this.game) throw new RoomError('notStarted');
    const { name } = this.seat(playerId);
    try {
      const next = applyAction(this.game, playerId, action, this.context(now));
      this.setGame(next, now, `${name}: ${describeAction(this.game, action)}`);
    } catch (error) {
      if (isRuleError(error)) this.record?.refused(name, this.game, action, error.reason, now);
      throw error;
    }
  }

  /** Everything that happened in the current or latest game, for a problem report. */
  gameRecord(): string {
    return this.record?.toString() ?? 'No game has been played in this room yet';
  }

  /** Puts something that went wrong between the moves, where it can be understood. */
  noteProblem(text: string, now: number): void {
    this.record?.note(`PROBLEM ${text}`, now);
  }

  nameOf(playerId: PlayerId | undefined): string {
    return this.seats.find((seat) => seat.id === playerId)?.name ?? 'someone watching';
  }

  /** Called several times a second: auctions, turn timers, absent players. */
  tick(now: number): void {
    if (this.seats.every((seat) => seat.socketId === null)) return;
    this.lastActiveAt = now;

    if (!this.game) {
      const gone = this.seats.filter(
        (seat) => seat.socketId === null && now - seat.disconnectedAt > LOBBY_GRACE_MS,
      );
      for (const seat of gone) this.leave(seat.id, now);
      return;
    }
    this.replaceAbsentHost(now);
    const ctx = this.context(now);
    const timedOut = advanceClock(this.game, ctx);
    if (timedOut) this.setGame(timedOut, now, 'Time is up');
    else if (this.isWaitingForAbsentee(now)) this.setGame(autoPlay(this.game, ctx), now, 'Played for someone who is away');
  }

  get isEmpty(): boolean {
    return this.seats.length === 0;
  }

  toState(): RoomState {
    return {
      code: this.code,
      hostId: this.hostId,
      status: !this.game ? 'lobby' : this.game.status === 'finished' ? 'finished' : 'playing',
      players: this.seats.map(({ id, name, color, token, ready, socketId, standing }) => ({
        id,
        name,
        color,
        token,
        ready,
        connected: socketId !== null,
        ...standing,
      })),
      rules: this.rules,
      watchers: [...this.watchers.values()],
    };
  }

  publicGame() {
    return this.game && toPublic(this.game);
  }

  /** The game for everyone who has followed it so far: the log, by far the biggest part, only grows. */
  gameUpdate() {
    if (!this.game) return null;
    const log = this.game.log.filter(({ id }) => id > this.sentLogId);
    this.sentLogId = this.game.log.at(-1)?.id ?? this.sentLogId;
    // Moves are news only once. Sent again, as when someone refreshes, tokens would walk again.
    const moves = this.game.version === this.sentVersion ? [] : this.game.moves;
    this.sentVersion = this.game.version;
    return { ...toPublic(this.game), log, moves };
  }

  // --- Internals ---------------------------------------------------------

  private isWaitingForAbsentee(now: number): boolean {
    const actingId = this.game && actingPlayerId(this.game);
    const seat = this.seats.find((candidate) => candidate.id === actingId);
    return (
      seat?.socketId === null &&
      now - seat.disconnectedAt > AWAY_GRACE_MS &&
      now - this.gameChangedAt > AUTOPLAY_STEP_MS
    );
  }

  private setGame(game: GameState, now: number, cause?: string): void {
    if (this.game && cause) this.record?.change(cause, this.game, game, now);
    const hasResults = this.countResults(this.game, game);
    this.game = game;
    this.gameChangedAt = now;
    this.syncConnections();
    this.listener.gameChanged(this);
    if (hasResults) this.listener.roomChanged(this);
  }

  /** A crown for the winner, a loss for everyone else at the moment they go out. True if there was any. */
  private countResults(before: GameState | null, after: GameState): boolean {
    const known = before?.eliminatedIds.length ?? 0;
    const out = after.eliminatedIds.slice(known);
    for (const { id, standing } of this.seats) {
      if (out.includes(id)) standing.losses += 1;
      if (after.winnerId === id && before?.winnerId !== id) standing.wins += 1;
    }
    return out.length > 0 || after.status === 'finished';
  }

  private syncConnections(): void {
    for (const player of this.game?.players ?? []) {
      const seat = this.seats.find((candidate) => candidate.id === player.id);
      player.connected = seat !== undefined && seat.socketId !== null;
    }
  }

  /** Someone who is here has to be able to remove players and start the next game. */
  private replaceAbsentHost(now: number): void {
    const host = this.seats.find((seat) => seat.id === this.hostId);
    if (!host || host.socketId !== null || now - host.disconnectedAt <= AWAY_GRACE_MS) return;
    this.hostId = this.seats.find((seat) => seat.socketId !== null)?.id ?? this.hostId;
    this.listener.roomChanged(this);
  }

  private passOnHost(): void {
    if (this.seats.some((seat) => seat.id === this.hostId)) return;
    const next = this.seats.find((seat) => seat.socketId !== null) ?? this.seats[0];
    this.hostId = next?.id ?? '';
  }

  private grant(seat: Seat): SeatGrant {
    return {
      playerId: seat.id,
      sessionToken: seat.sessionToken,
      room: this.toState(),
      game: this.publicGame(),
      chat: this.chat,
    };
  }

  private seat(playerId: PlayerId): Seat {
    const seat = this.seats.find((candidate) => candidate.id === playerId);
    if (!seat) throw new RoomError('playerNotInRoom');
    return seat;
  }

  private assertHost(playerId: PlayerId): void {
    if (playerId !== this.hostId) throw new RoomError('hostOnly');
  }

  private assertInLobby(): void {
    if (this.game) throw new RoomError('alreadyStarted');
  }

  private assertNameFree(name: string, exceptId?: PlayerId): void {
    const clash = this.seats.some(
      (seat) => seat.id !== exceptId && seat.name.toLowerCase() === name.toLowerCase(),
    );
    if (clash) throw new RoomError('nameTaken');
  }

  private context(now: number): EngineContext {
    return { now, random: this.random };
  }
}
