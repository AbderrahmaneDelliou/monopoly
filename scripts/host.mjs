/**
 * `npm run host`: this computer becomes the game server, and friends join with a link.
 * Uses only what comes with Node.js, because it also does the first install.
 */
import { fork, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { wifiAddress } from './network.mjs';
import { ROUTES, openLink } from './tunnel.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FOLDER = join(ROOT, '.host');
const FIRST_PORT = Number(process.env.PORT ?? 3001);
const PORTS_TO_TRY = 10;
const wifiOnly = process.argv.includes('--wifi');
/** Tries the second way first, for when a friend's network blocks the usual link. */
const otherLink = process.argv.includes('--other-link');
/** `host-game.cmd` asks for this, so that the same folder always holds the newest version. */
const getUpdate = process.argv.includes('--update');
const openBrowser = !process.argv.includes('--no-open');

function fail(message) {
  console.error(`\n  ${message}\n`);
  process.exit(1);
}

// --- Install and build, only when something changed ----------------------

function hashOf(paths) {
  const hash = createHash('sha256');
  const add = (path) => {
    const full = join(ROOT, path);
    const entries = path.includes('.') ? null : readdirSync(full, { withFileTypes: true });
    if (!entries) return void hash.update(path).update(readFileSync(full));
    for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const child = `${path}/${entry.name}`;
      if (entry.isDirectory()) add(child);
      else hash.update(child).update(readFileSync(join(ROOT, child)));
    }
  };
  paths.forEach(add);
  return hash.digest('hex');
}

function step(name, paths, outputs, title, command) {
  const stamp = join(FOLDER, `${name}.hash`);
  const hash = hashOf(paths);
  const done = existsSync(stamp) && readFileSync(stamp, 'utf8') === hash;
  if (done && outputs.every((path) => existsSync(join(ROOT, path)))) return;
  console.log(`  ${title}`);
  const { status } = spawnSync(command, { cwd: ROOT, shell: true, stdio: 'inherit' });
  if (status !== 0) fail(`That did not work. The lines above say why. (${command})`);
  writeFileSync(stamp, hash);
}

/** Brings a folder made with `git clone` up to date. Anything that stops it is no reason not to play. */
function updateFolder() {
  if (!existsSync(join(ROOT, '.git'))) return;
  console.log('  Looking for a newer version...');
  const { status } = spawnSync('git', ['pull', '--ff-only', '--quiet'], {
    cwd: ROOT,
    stdio: 'ignore',
    timeout: 30_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  if (status !== 0) console.log('  Could not check, so this starts the version you have.');
}

function prepare() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 12)) {
    fail(`Lanternport needs Node.js 22.12 or newer, and this is ${process.versions.node}. Get it from https://nodejs.org`);
  }
  mkdirSync(FOLDER, { recursive: true });
  const manifests = ['package.json', 'package-lock.json', 'client/package.json', 'server/package.json', 'shared/package.json'];
  step('install', manifests, ['node_modules'], 'Installing the game (first time only, a minute or two)...', 'npm install --no-audit --no-fund');
  step(
    'build',
    [...manifests, 'client/src', 'client/public', 'client/index.html', 'client/vite.config.ts', 'server/src', 'shared/src'],
    ['client/dist/index.html', 'server/dist/index.js'],
    'Preparing the game...',
    'npm run build',
  );
}

// --- Port ----------------------------------------------------------------

const isFree = (port) =>
  new Promise((resolve) => {
    const probe = createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, () => probe.close(() => resolve(true)));
  });

async function choosePort() {
  for (let port = FIRST_PORT; port < FIRST_PORT + PORTS_TO_TRY; port += 1) {
    if (await isFree(port)) return port;
  }
  return fail(`Ports ${FIRST_PORT} to ${FIRST_PORT + PORTS_TO_TRY - 1} are all in use. Close another copy of the game and try again.`);
}

// --- Browser -------------------------------------------------------------

function open(url) {
  const [command, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', url]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]];
  spawn(command, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

// --- Main ----------------------------------------------------------------

if (getUpdate) updateFolder();
const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
console.log(`\n  LANTERNPORT v${version}\n`);
prepare();
const port = await choosePort();
const home = `http://localhost:${port}`;
const address = await wifiAddress();
const share = { opening: !wifiOnly, online: null, confirmed: false, wifi: address && `http://${address}:${port}` };

const server = fork(join(ROOT, 'server/dist/index.js'), {
  cwd: ROOT,
  env: { ...process.env, PORT: String(port) },
  // Its own output would only repeat the address. Errors still show.
  stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
});
let closeLink = () => {};
let closing = false;

function stop(code) {
  if (closing) return;
  closing = true;
  closeLink();
  if (server.connected) server.disconnect();
  setTimeout(() => process.exit(code), 300);
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    if (!closing) console.log('\n  Closing the game. Goodbye!\n');
    stop(0);
  });
}
server.once('exit', () => {
  if (closing) return;
  console.error('\n  The game server stopped unexpectedly, so this game has ended.\n');
  stop(1);
});

function update(change) {
  Object.assign(share, change);
  if (server.connected) server.send({ type: 'share', share });
}

await new Promise((resolve) => server.once('message', resolve));
update({});

console.log(`  You play here:            ${home}`);
if (share.wifi) console.log(`  Friends on your Wi-Fi:    ${share.wifi}`);
if (openBrowser) open(home);

const line = '  ' + '='.repeat(66);
let lastLink = null;
let warned = false;

function showLink({ online, confirmed, opening }) {
  update({ online, confirmed, opening });
  if (online && online !== lastLink) {
    console.log(`\n${line}`);
    console.log(confirmed ? '  ONLINE. Friends anywhere can open this link:' : '  NOT CONFIRMED. This link may not work. Try it on a phone without Wi-Fi:');
    console.log(`\n      ${online}\n`);
    if (lastLink) console.log('  This replaces the earlier link, so send friends the new one.');
    if (!confirmed) showProblems();
    console.log(line);
    lastLink = online;
  } else if (online && confirmed) {
    console.log('  ONLINE. The link above now works from anywhere.');
  } else if (!online && !opening && !warned) {
    warned = true;
    console.log(`\n${line}`);
    console.log('  NOT ONLINE. Friends on other networks cannot join yet. Still trying...');
    showProblems();
    console.log(line);
  }
  if (confirmed) warned = false;
}

function showProblems() {
  for (const problem of link.problems()) console.log(`  - ${problem}`);
}

let link;
if (wifiOnly) {
  if (!share.wifi) console.log('  No home network was found, so friends cannot join yet.');
} else {
  console.log('  Friends anywhere:         getting a link, please wait...');
  link = openLink({
    port,
    folder: FOLDER,
    routes: otherLink ? ROUTES.toReversed() : ROUTES,
    onChange: showLink,
  });
  closeLink = link.close;
}

console.log('\n  Create a room, then press "Copy invite link" and send it.');
console.log('  Keep this window open and the computer awake. Closing it ends the game (Ctrl+C).\n');
