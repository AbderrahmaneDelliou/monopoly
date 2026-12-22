import type { ClientToServerEvents, ServerToClientEvents } from '@lanternport/shared';
import { io, type Socket } from 'socket.io-client';

/** Unset in development: Vite proxies /socket.io to the local server. */
const SERVER_URL: string | undefined = import.meta.env.VITE_SERVER_URL || undefined;

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/**
 * Straight to a WebSocket, which saves several trips to the server when connecting. The slower way
 * is still there for networks that block it.
 */
const OPTIONS = { transports: ['websocket', 'polling'], tryAllTransports: true };

export const socket: GameSocket = io(SERVER_URL ?? '', OPTIONS);
