/** Passes the links from `scripts/host.mjs`, which starts this server, on to every player. */
import type { ShareInfo } from '@lanternport/shared';
import type { GameServer } from './rooms/gateway.ts';

interface ShareMessage {
  type: 'share';
  share: ShareInfo;
}

const isShare = (message: unknown): message is ShareMessage =>
  typeof message === 'object' && message !== null && 'type' in message && message.type === 'share';

export function connectHost(io: GameServer): void {
  let share: ShareInfo | null = null;
  // Only the parent process can send these. Without one, nothing ever arrives.
  process.on('message', (message) => {
    if (!isShare(message)) return;
    share = message.share;
    io.emit('server:share', share);
  });
  io.on('connection', (socket) => {
    if (share) socket.emit('server:share', share);
  });
}
