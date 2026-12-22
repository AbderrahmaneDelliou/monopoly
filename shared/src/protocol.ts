import type { Message } from './i18n/types.ts';
import type {
  EmoteId,
  GameAction,
  HouseRules,
  PlayerColor,
  PlayerId,
  PublicGameState,
  TokenId,
} from './types.ts';

export interface PlayerProfile {
  name: string;
  color: PlayerColor;
  token: TokenId;
}

/** Games won and lost. The browser remembers them between rooms and brings them along. */
export interface Standing {
  wins: number;
  losses: number;
}

export interface LobbyPlayer extends PlayerProfile, Standing {
  id: PlayerId;
  ready: boolean;
  connected: boolean;
}

/** Someone who watches. They may not have given a name. */
export interface Watcher {
  id: string;
  name: string | null;
}

export interface RoomState {
  code: string;
  hostId: PlayerId;
  status: 'lobby' | 'playing' | 'finished';
  players: LobbyPlayer[];
  rules: HouseRules;
  /** People who watch without a seat, in the order they came. */
  watchers: Watcher[];
}

/** Something a player wrote. Name and colour are kept with it, because the player may leave. */
export interface ChatMessage {
  id: number;
  playerId: PlayerId;
  name: string;
  color: PlayerColor;
  text: string;
  /** The newest line of the game log when this was sent, so both can be shown in order. 0 before a game. */
  afterLogId: number;
}

/** Private to one player. The client keeps `sessionToken` in localStorage to reclaim its seat. */
export interface SeatGrant {
  playerId: PlayerId;
  sessionToken: string;
  room: RoomState;
  game: PublicGameState | null;
  chat: ChatMessage[];
}

/** For someone who watches: everything players see, but no seat. */
export type WatchGrant = Pick<SeatGrant, 'room' | 'game' | 'chat'>;

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: Message };
export type Ack<T = undefined> = (result: Result<T>) => void;

export interface ClientToServerEvents {
  'client:ping': (ack: (reply: { serverTime: number }) => void) => void;

  'room:create': (input: { profile: PlayerProfile; standing?: Standing }, ack: Ack<SeatGrant>) => void;
  'room:join': (
    input: { code: string; profile: PlayerProfile; standing?: Standing },
    ack: Ack<SeatGrant>,
  ) => void;
  /** `takeover` replaces a live connection to the seat, as when a tab is refreshed. */
  'room:resume': (
    input: { code: string; sessionToken: string; takeover: boolean },
    ack: Ack<SeatGrant>,
  ) => void;
  /** Leave with `room:leave`, or take a seat with `room:join`. */
  'room:watch': (input: { code: string; name?: string }, ack: Ack<WatchGrant>) => void;
  'room:profile': (profile: PlayerProfile, ack: Ack) => void;
  'room:leave': (ack: Ack) => void;
  'room:ready': (ready: boolean, ack: Ack) => void;
  'room:rules': (rules: Partial<HouseRules>, ack: Ack) => void;
  /** Only for the host. Takes the id of a player or of someone who watches. */
  'room:kick': (id: string, ack: Ack) => void;
  'room:start': (ack: Ack) => void;
  /** Takes a finished game back to the lobby. */
  'room:rematch': (ack: Ack) => void;

  'game:action': (action: GameAction, ack: Ack) => void;
  'game:emote': (emote: EmoteId) => void;
  'chat:send': (text: string, ack: Ack) => void;
  /** Everything that happened in the current or latest game, as text. For reporting problems. */
  'game:record': (ack: Ack<string>) => void;
  /** Something broke in the browser. */
  'client:error': (report: string) => void;
}

/** Where friends can open the game when a player's own computer is the server. */
export interface ShareInfo {
  /** True while the internet link is still being made. */
  opening: boolean;
  /** Works from anywhere. */
  online: string | null;
  /** True once the host's computer has opened the game through `online`. */
  confirmed: boolean;
  /** Works on the host's home network. */
  wifi: string | null;
}

export interface ServerToClientEvents {
  'server:hello': (info: { protocol: number; serverTime: number }) => void;
  /** Only sent by a server started with `npm run host`. */
  'server:share': (share: ShareInfo) => void;
  'room:state': (room: RoomState) => void;
  'room:closed': (reason: Message) => void;
  /** `log` holds only the lines added since the last update. A `SeatGrant` has all of them. */
  'game:state': (game: PublicGameState) => void;
  'game:emote': (event: { playerId: PlayerId; emote: EmoteId }) => void;
  'chat:message': (message: ChatMessage) => void;
}

/** Attached to each socket by the server once it is in a room. Without `playerId` it only watches. */
export interface SocketData {
  roomCode?: string;
  playerId?: PlayerId;
}
