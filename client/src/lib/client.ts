/** Everything the interface can ask for, and the state it gets back. */
import { CHAT_LIMIT, PROTOCOL_VERSION } from '@lanternport/shared';
import type {
  Ack,
  ChatMessage,
  EmoteId,
  GameAction,
  HouseRules,
  Message,
  PlayerId,
  PlayerProfile,
  Result,
  RoomState,
  SeatGrant,
  ShareInfo,
  WatchGrant,
} from '@lanternport/shared';
import { enqueue, showNow, viewStore } from './playback.ts';
import { note, saveLogFile } from './report.ts';
import {
  addResults,
  countResults,
  forgetSeat,
  releaseTabSeat,
  savedSeats,
  savedProfile,
  savedStanding,
  saveSeat,
  saveTabWatch,
  tabSeat,
  tabWatch,
  type SavedSeat,
} from './session.ts';
import { play } from './sound.ts';
import { socket } from './socket.ts';
import { createStore } from './store.ts';

const REQUEST_TIMEOUT_MS = 8000;
const TOAST_MS = 4500;
const EMOTE_MS = 2600;
const DELAY_CHECK_MS = 10_000;

export type Connection = 'connecting' | 'online' | 'offline' | 'outdated';

export interface Toast {
  id: number;
  message: Message | string;
  tone: 'info' | 'error';
}

export interface EmoteBubble {
  id: number;
  playerId: PlayerId;
  emote: EmoteId;
}

interface ClientState {
  connection: Connection;
  /** True until we know whether this tab already has a seat. */
  restoring: boolean;
  room: RoomState | null;
  /** `null` in a room means that this tab only watches. */
  playerId: PlayerId | null;
  toasts: Toast[];
  /** Stays on the screen until the player closes it. */
  notice: Message | null;
  emotes: EmoteBubble[];
  chat: ChatMessage[];
  /** Set when a player's own computer is the server. */
  share: ShareInfo | null;
  /** Round trip to the server in milliseconds. */
  delay: number | null;
}

export const clientStore = createStore<ClientState>({
  connection: 'connecting',
  restoring: true,
  room: null,
  playerId: null,
  toasts: [],
  notice: null,
  emotes: [],
  chat: [],
  share: null,
  delay: null,
});

let nextId = 1;
let clockOffset = 0;

/** The server's idea of the time, so countdowns are right even if this computer's clock is not. */
export const serverNow = () => Date.now() + clockOffset;

export function toast(message: Message | string, tone: Toast['tone'] = 'info'): void {
  const item = { id: nextId++, message, tone };
  clientStore.set({ toasts: [...clientStore.get().toasts.slice(-2), item] });
  setTimeout(() => {
    clientStore.set({ toasts: clientStore.get().toasts.filter(({ id }) => id !== item.id) });
  }, TOAST_MS);
}

/** Wraps an acknowledged event in a promise that always settles. */
function request<T>(send: (ack: Ack<T>) => void): Promise<Result<T>> {
  return new Promise((resolve) => {
    const timer = setTimeout(
      () => {
        note('A request got no answer');
        resolve({ ok: false, error: { key: 'noAnswer' } });
      },
      REQUEST_TIMEOUT_MS,
    );
    send((result) => {
      clearTimeout(timer);
      if (!result.ok) note(`Refused: ${JSON.stringify(result.error)}`);
      resolve(result);
    });
  });
}

async function run(send: (ack: Ack) => void): Promise<boolean> {
  const result = await request(send);
  if (!result.ok) toast(result.error, 'error');
  return result.ok;
}

// --- Seats ---------------------------------------------------------------

/** The invite code in the address bar, if there is one. */
export function invitedCode(): string {
  return new URLSearchParams(location.search).get('room')?.toUpperCase().slice(0, 4) ?? '';
}

const onThisComputer = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

export interface Invite {
  link: string;
  /**
   * Who the link works for. `pending`: an internet link is on its way. `unconfirmed`: there is one,
   * but the host's computer could not open it. `local`: started without hosting, so only this computer.
   */
  reach: 'anyone' | 'unconfirmed' | 'wifi' | 'nobody' | 'pending' | 'local' | 'site';
}

/** The link to send to friends. The host's own page is on localhost, which nobody else can open. */
export function invite(code: string, share: ShareInfo | null): Invite {
  const own = `${location.origin}${location.pathname}`;
  const to = (base: string) => `${base}?room=${code}`;
  if (!share) return { link: to(own), reach: onThisComputer ? 'local' : 'site' };
  if (share.online) {
    return { link: to(`${share.online}/`), reach: share.confirmed ? 'anyone' : 'unconfirmed' };
  }
  const link = to(onThisComputer && share.wifi ? `${share.wifi}/` : own);
  if (share.opening) return { link, reach: 'pending' };
  return { link, reach: onThisComputer && !share.wifi ? 'nobody' : 'wifi' };
}

function setAddress(code: string | null): void {
  history.replaceState(null, '', code ? `?room=${code}` : location.pathname);
}

function enterRoom({ playerId, sessionToken, room, game, chat }: SeatGrant): void {
  const me = room.players.find((player) => player.id === playerId)!;
  saveTabWatch(null);
  saveSeat({ code: room.code, sessionToken, name: me.name });
  countResults(me);
  setAddress(room.code);
  showNow(game, playerId);
  clientStore.set({ room, playerId, chat, restoring: false });
}

function exitRoom(): void {
  saveTabWatch(null);
  setAddress(null);
  showNow(null, null);
  clientStore.set({ room: null, playerId: null, chat: [], restoring: false });
}

export async function createRoom(profile: PlayerProfile): Promise<void> {
  const result = await request<SeatGrant>((ack) => socket.emit('room:create', { profile, standing: savedStanding() }, ack));
  if (result.ok) enterRoom(result.data);
  else toast(result.error, 'error');
}

export async function joinRoom(code: string, profile: PlayerProfile): Promise<void> {
  const result = await request<SeatGrant>((ack) => socket.emit('room:join', { code, profile, standing: savedStanding() }, ack));
  if (result.ok) enterRoom(result.data);
  else toast(result.error, 'error');
}

/** Follows a room without a seat. Also works while its game is going on. */
export async function watchRoom(code: string): Promise<boolean> {
  const result = await request<WatchGrant>((ack) => socket.emit('room:watch', { code, name: savedProfile().name || undefined }, ack));
  if (!result.ok) {
    toast(result.error, 'error');
    return false;
  }
  const { room, game, chat } = result.data;
  saveTabWatch(room.code);
  setAddress(room.code);
  showNow(game, null);
  clientStore.set({ room, playerId: null, chat, restoring: false });
  return true;
}

/** The Android app has no tabs, so whoever still holds the seat there is a page that was just closed. */
const inApp = navigator.userAgent.includes('LanternportApp/');

export async function resumeSeat(seat: SavedSeat, mayTakeOver: boolean): Promise<Result<SeatGrant>> {
  const { code, sessionToken } = seat;
  const takeover = mayTakeOver || inApp;
  const result = await request<SeatGrant>((ack) =>
    socket.emit('room:resume', { code, sessionToken, takeover }, ack),
  );
  if (result.ok) enterRoom(result.data);
  // Only then is it lost. A seat that is in use may be free again in a moment.
  else if (result.error.key === 'seatGone' || result.error.key === 'noRoom') forgetSeat(sessionToken);
  return result;
}

export async function leaveRoom(): Promise<void> {
  const seat = tabSeat();
  const { room, playerId } = clientStore.get();
  const inGame = viewStore.get().game?.players.find((player) => player.id === playerId);
  // The seat goes with the player, so nobody else can count this one.
  const givesUp = room?.status === 'playing' && inGame !== undefined && !inGame.bankrupt;
  if (!(await run((ack) => socket.emit('room:leave', ack)))) return;
  if (givesUp) addResults({ wins: 0, losses: 1 });
  if (seat) forgetSeat(seat.sessionToken);
  exitRoom();
}

async function restoreSeat(): Promise<void> {
  const own = tabSeat();
  const watched = tabWatch();
  if (watched) {
    if ((await watchRoom(watched)) || !socket.connected) return;
  } else if (own) {
    const result = await resumeSeat(own, true);
    if (result.ok) return;
    if (!socket.connected) return; // Dropped again. The next hello retries.
    // Slow is not the same as gone, so keep asking and never give the seat away.
    if (result.error.key === 'noAnswer') return restoreSeat();
    forgetSeat(own.sessionToken);
    if (clientStore.get().room) toast(result.error, 'error');
  } else {
    // Opened the invite link again in a new tab: take back a seat that nobody is using.
    const invited = invitedCode();
    for (const seat of savedSeats().filter(({ code }) => code === invited)) {
      if ((await resumeSeat(seat, false)).ok) return;
    }
  }
  if (clientStore.get().room) exitRoom();
  else clientStore.set({ restoring: false });
}

// --- Lobby and game ------------------------------------------------------

export const setProfile = (profile: PlayerProfile) =>
  run((ack) => socket.emit('room:profile', profile, ack));
export const setReady = (ready: boolean) => run((ack) => socket.emit('room:ready', ready, ack));
export const setRules = (rules: Partial<HouseRules>) =>
  run((ack) => socket.emit('room:rules', rules, ack));
/** For the host: removes a player or someone who watches. */
export const kickPerson = (id: string) => run((ack) => socket.emit('room:kick', id, ack));
export const startGame = () => run((ack) => socket.emit('room:start', ack));
export const rematch = () => run((ack) => socket.emit('room:rematch', ack));
export const act = (action: GameAction) => run((ack) => socket.emit('game:action', action, ack));
export const sendEmote = (emote: EmoteId) => void socket.emit('game:emote', emote);
/** Saves a text file about the game and any problems, to send along with a bug report. */
export async function saveLog(): Promise<void> {
  const { room } = clientStore.get();
  let record = 'Not in a room';
  if (room) {
    const result = await request<string>((ack) => socket.emit('game:record', ack));
    record = result.ok ? result.data : `The server did not send it: ${result.error.key}`;
  }
  saveLogFile(['lanternport', room?.code, new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')].filter(Boolean).join('-'), record);
  toast({ key: 'logSaved' });
}

export const sendChat = (text: string) => run((ack) => socket.emit('chat:send', text, ack));

// --- Server events -------------------------------------------------------

function syncClock(): void {
  const sentAt = Date.now();
  socket.emit('client:ping', ({ serverTime }) => {
    clockOffset = serverTime - (sentAt + Date.now()) / 2;
    clientStore.set({ delay: Date.now() - sentAt });
  });
}
setInterval(() => socket.connected && !document.hidden && syncClock(), DELAY_CHECK_MS);

socket.on('server:hello', ({ protocol }) => {
  if (protocol !== PROTOCOL_VERSION) {
    clientStore.set({ connection: 'outdated', restoring: false });
    return;
  }
  note('Connected');
  clientStore.set({ connection: 'online' });
  syncClock();
  void restoreSeat();
});

socket.on('server:share', (share) => clientStore.set({ share }));

const onLost = (reason: string) => {
  // Reconnecting fails again and again. Once is enough for the log.
  if (clientStore.get().connection !== 'offline') note(`Connection lost: ${reason}`);
  clientStore.set({ connection: 'offline' });
};
socket.on('disconnect', onLost);
socket.on('connect_error', (error) => onLost(error.message));

socket.on('room:state', (room) => {
  if (room.code !== clientStore.get().room?.code) return;
  if (room.status === 'lobby') {
    showNow(null, clientStore.get().playerId);
    // As on the server: the next game counts its log lines from the start again.
    clientStore.set({ chat: clientStore.get().chat.map((message) => ({ ...message, afterLogId: 0 })) });
  }
  const me = room.players.find((player) => player.id === clientStore.get().playerId);
  if (me) countResults(me);
  clientStore.set({ room });
});
socket.on('game:state', (game) => {
  if (clientStore.get().room) enqueue(game);
});
socket.on('room:closed', (reason) => {
  const seat = tabSeat();
  const removed = reason.key === 'closedRemoved';
  // That seat is gone, so do not offer it on the home screen.
  if (removed && seat) forgetSeat(seat.sessionToken);
  releaseTabSeat();
  exitRoom();
  if (removed) clientStore.set({ notice: reason });
  else toast(reason);
});
socket.on('game:emote', ({ playerId, emote }) => {
  const bubble = { id: nextId++, playerId, emote };
  const others = clientStore.get().emotes.filter((other) => other.playerId !== playerId);
  clientStore.set({ emotes: [...others, bubble] });
  setTimeout(() => {
    clientStore.set({ emotes: clientStore.get().emotes.filter(({ id }) => id !== bubble.id) });
  }, EMOTE_MS);
});
socket.on('chat:message', (message) => {
  const { chat, playerId } = clientStore.get();
  clientStore.set({ chat: [...chat, message].slice(-CHAT_LIMIT) });
  if (message.playerId !== playerId) play('message');
});
