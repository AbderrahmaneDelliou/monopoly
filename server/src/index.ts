import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import { GAME_NAME, PROTOCOL_VERSION } from '@lanternport/shared';
import { connectHost } from './host.ts';
import { serveClient } from './static.ts';
import { startGateway, type GameServer } from './rooms/gateway.ts';

const PORT = Number(process.env.PORT ?? 3001);
const CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

const app = express();
app.disable('x-powered-by');
app.get('/health', (_req, res) => {
  res.json({ ok: true, game: GAME_NAME, protocol: PROTOCOL_VERSION });
});

// When the client has been built, serve it too, so one free host is enough.
const clientDir = fileURLToPath(new URL('../../client/dist', import.meta.url));
if (existsSync(clientDir)) app.use(serveClient(clientDir));

const httpServer = createServer(app);
const io: GameServer = new Server(httpServer, {
  cors: { origin: CLIENT_ORIGINS },
  maxHttpBufferSize: 16_384,
  // Game updates shrink to a fraction, which matters when a home connection uploads them to everyone.
  perMessageDeflate: { threshold: 512 },
});
const stopGateway = startGateway(io);
connectHost(io);

httpServer.listen(PORT, () => {
  process.send?.({ type: 'ready' });
  console.log(`${GAME_NAME} server listening on http://localhost:${PORT}`);
});

function shutDown(): void {
  stopGateway();
  void io.close();
  process.exit(0);
}
process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
// Started by `npm run host`: end together with it, even if it was closed by force.
process.on('disconnect', shutDown);
