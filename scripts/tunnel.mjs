/**
 * Gives the game a temporary public https address, without an account. There are two ways out:
 *
 * 1. A Cloudflare quick tunnel. Its helper program is downloaded once from the official releases.
 * 2. localhost.run, through the `ssh` program that comes with Windows, macOS and most Linux systems.
 *
 * Home networks and antivirus programs block one or the other, so the second starts when the first
 * is slow or fails. A link counts as working only after this computer has opened the game through it.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, createWriteStream, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { arch, platform } from 'node:os';
import { join } from 'node:path';

const VERSION = '2026.12.2';
const RELEASE = `https://github.com/cloudflare/cloudflared/releases/download/${VERSION}`;
/** File and SHA-256 for each system. When you change VERSION, change these too. */
const DOWNLOADS = {
  'win32-x64': ['cloudflared-windows-amd64.exe', '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264'],
  'darwin-arm64': ['cloudflared-darwin-arm64.tgz', '9a01239dc2fbdb1af4b7ea7230db612069ae2e6a2ca4466ee70e18b04b7156e3'],
  'darwin-x64': ['cloudflared-darwin-amd64.tgz', 'f64432dc7b116f78f70853900cc2bb2fd8bc2d9b38acd704b23dcdce2cacfa97'],
  'linux-x64': ['cloudflared-linux-amd64', '758796d8fdea3c095a6899865e50a7a80b99d12d63a6e0e881ac14dcb1da51c2'],
  'linux-arm64': ['cloudflared-linux-arm64', '4dcab96c353485a9b7f3919c2762f2875560553469460c821a696b6f16e2d947'],
};
// Windows on ARM runs the ordinary Windows version.
DOWNLOADS['win32-arm64'] = DOWNLOADS['win32-x64'];

const DOWNLOAD_TIMEOUT_MS = 5 * 60_000;
const TIMING = {
  /** How long the first way gets before the second starts too. */
  headStart: 30_000,
  /** How long a helper may take to give an address. */
  address: 45_000,
  /** How long a new address may take to start working. */
  confirm: 40_000,
  confirmEvery: 2_000,
  /** How often a link in use is tested, and how many failures in a row replace it. */
  recheck: 30_000,
  recheckFailures: 4,
  retries: [2_000, 5_000, 15_000, 30_000, 60_000],
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Returns the path of the helper, downloading and checking it the first time. */
export async function installTunnel(folder) {
  if (process.env.CLOUDFLARED_PATH) return process.env.CLOUDFLARED_PATH;
  const download = DOWNLOADS[`${platform()}-${arch()}`];
  if (!download) throw new Error(`there is no internet helper for ${platform()} ${arch()}`);
  const [file, sha256] = download;
  const program = join(folder, `cloudflared-${VERSION}${platform() === 'win32' ? '.exe' : ''}`);
  if (existsSync(program)) return program;

  console.log('  Downloading the internet helper (20 to 60 MB, first time only)...');
  const response = await fetch(`${RELEASE}/${file}`, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`the download failed (${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex') !== sha256) {
    throw new Error('the download was damaged, so it was not used');
  }

  mkdirSync(folder, { recursive: true });
  if (file.endsWith('.tgz')) {
    const archive = join(folder, file);
    writeFileSync(archive, bytes);
    execFileSync('tar', ['-xzf', archive, '-C', folder]);
    rmSync(archive);
    renameSync(join(folder, 'cloudflared'), program);
  } else {
    writeFileSync(`${program}.part`, bytes);
    renameSync(`${program}.part`, program);
  }
  chmodSync(program, 0o755);
  return program;
}

/** The two ways out, in the order they are tried. Each prints an address when it is ready. */
export const ROUTES = [
  {
    name: 'Cloudflare',
    async command({ port, folder }) {
      const program = await installTunnel(folder);
      // Our own settings file, because a quick tunnel refuses to start with someone's own settings.
      const config = join(folder, 'tunnel.yml');
      writeFileSync(config, 'no-autoupdate: true\n');
      return [program, ['tunnel', '--no-autoupdate', '--config', config, '--url', `http://127.0.0.1:${port}`]];
    },
    // "api." is the service itself, which shows up in error messages.
    address: /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/g,
    // It retries for ever after Cloudflare has dropped the address, so start again instead.
    dead: /tunnel not found/i,
  },
  {
    name: 'localhost.run',
    async command({ port, folder }) {
      const options = [
        'BatchMode=yes',
        'StrictHostKeyChecking=accept-new',
        // ssh splits this value at spaces, and Windows user names can have them.
        `UserKnownHostsFile="${join(folder, 'known_hosts').replaceAll('\\', '/')}"`,
        'ExitOnForwardFailure=yes',
        'ConnectTimeout=15',
        'ServerAliveInterval=15',
        'ServerAliveCountMax=3',
      ];
      return [
        process.env.SSH_PATH ?? 'ssh',
        ['-T', ...options.flatMap((option) => ['-o', option]), '-R', `80:127.0.0.1:${port}`, 'nokey@localhost.run'],
      ];
    },
    address: /https:\/\/[a-z0-9.-]+\.lhr\.(?:life|rocks)/g,
  },
];

/** The newest address in a helper's output, or null. */
export const findAddress = (route, output) => output.match(route.address)?.at(-1) ?? null;

/**
 * Waits until a new name exists, asking a public name service. Opening it too early would make this
 * computer or the router remember for a while that it does not exist.
 */
async function nameExists(address) {
  try {
    const name = new URL(address).hostname;
    const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${name}&type=A`, {
      headers: { accept: 'application/dns-json' },
      signal: AbortSignal.timeout(3_000),
    });
    return Boolean((await response.json()).Answer?.length);
  } catch {
    return true; // The name service is blocked here, so just try the address.
  }
}

/** Opens the game through its public address, as a friend would. */
async function reachesGame(address) {
  try {
    const response = await fetch(`${address}/health`, { signal: AbortSignal.timeout(8_000) });
    return (await response.json()).game === 'Lanternport';
  } catch {
    return false;
  }
}

/**
 * Keeps an internet link open. `onChange` gets `{ online, confirmed, opening }`. An address that this
 * computer could not open itself is offered, unconfirmed, only when no way out gave a working one.
 * Returns `close`, and `problems` for telling the person hosting what went wrong.
 */
export function openLink({ port, folder, onChange, routes = ROUTES, timing = TIMING }) {
  const ways = routes.map((route) => ({
    route, child: null, running: false, generation: 0, timer: undefined,
    address: null, confirmed: false, tried: false, failures: 0, problem: null,
  }));
  let closed = false;
  let published = '';

  function publish() {
    if (closed) return;
    const best = ways.find((way) => way.confirmed) ?? null;
    const opening = !best && ways.some((way) => !way.tried);
    const fallback = opening ? null : ways.find((way) => way.address);
    const state = { online: (best ?? fallback)?.address ?? null, confirmed: Boolean(best), opening };
    if (JSON.stringify(state) === published) return;
    published = JSON.stringify(state);
    onChange(state);
  }

  /** One working link is enough. Two would only confuse people. */
  function settle(way) {
    for (const other of ways) if (other !== way) halt(other);
    publish();
  }

  function halt(way) {
    way.generation += 1;
    clearTimeout(way.timer);
    way.child?.kill();
    Object.assign(way, { child: null, running: false, address: null, confirmed: false });
  }

  function fail(way, problem) {
    halt(way);
    way.problem = problem;
    way.tried = true;
    const delay = timing.retries[Math.min(way.failures, timing.retries.length - 1)];
    way.failures += 1;
    way.running = true; // Waiting to retry counts, so nobody starts it twice.
    way.timer = setTimeout(() => void start(way), delay);
    publish();
    startOthers(way);
  }

  function startOthers(way) {
    if (closed || ways.some(({ confirmed }) => confirmed)) return;
    for (const other of ways) if (other !== way && !other.running) void start(other);
  }

  async function start(way) {
    halt(way);
    way.running = true;
    const { generation, route } = way;
    const current = () => !closed && way.generation === generation;
    let command;
    try {
      command = await route.command({ port, folder });
    } catch (error) {
      if (current()) fail(way, error.message);
      return;
    }
    if (!current()) return;

    let child;
    try {
      // Standard input stays open, because ssh would take its end as a request to stop.
      child = spawn(command[0], command[1], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    } catch (error) {
      // Windows can refuse right here, for example when an antivirus program blocks the helper.
      return fail(way, error.message);
    }
    const log = createWriteStream(join(folder, `${route.name.toLowerCase()}.log`));
    way.child = child;
    child.stdin.on('error', () => {});
    let output = '';
    way.timer = setTimeout(() => current() && fail(way, 'it gave no address in time'), timing.address);

    const read = (chunk) => {
      log.write(chunk);
      if (!current()) return;
      output = (output + chunk).slice(-20_000);
      if (route.dead?.test(output)) return fail(way, 'the address stopped existing');
      const address = findAddress(route, output);
      if (!address || address === way.address) return;
      clearTimeout(way.timer);
      Object.assign(way, { address, confirmed: false });
      publish();
      void watch(way, address, current);
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.once('error', (error) => {
      if (current()) fail(way, error.code === 'ENOENT' ? `${command[0]} is not on this computer` : error.message);
    });
    child.once('close', () => {
      log.end();
      if (current()) fail(way, lastLine(output));
    });
  }

  /** Confirms a new address, then keeps testing it for as long as it is used. */
  async function watch(way, address, current) {
    const same = () => current() && way.address === address;
    const deadline = Date.now() + timing.confirm;
    let named = false;
    let misses = 0;
    while (same()) {
      named ||= await nameExists(address);
      const works = named && (await reachesGame(address));
      if (!same()) return;
      if (works) {
        misses = 0;
        way.failures = 0;
        way.tried = true;
        if (!way.confirmed) {
          way.confirmed = true;
          settle(way);
        }
      } else if (way.confirmed) {
        misses += 1;
        // When this computer is offline the helper reconnects by itself and keeps its address.
        if (misses >= timing.recheckFailures && (await isOnline()) && same()) {
          return fail(way, 'the link stopped working');
        }
      } else if (!way.tried && Date.now() > deadline) {
        way.tried = true;
        way.problem = 'this computer could not open the link it gave';
        publish();
        startOthers(way);
      }
      await sleep(way.confirmed ? timing.recheck : timing.confirmEvery);
    }
  }

  void start(ways[0]);
  const headStart = setTimeout(() => startOthers(ways[0]), timing.headStart);

  return {
    problems: () => ways.filter((way) => way.problem).map((way) => `${way.route.name}: ${way.problem}`),
    close: () => {
      closed = true;
      clearTimeout(headStart);
      ways.forEach(halt);
    },
  };
}

async function isOnline() {
  try {
    await fetch('https://www.gstatic.com/generate_204', { signal: AbortSignal.timeout(5_000) });
    return true;
  } catch {
    return false;
  }
}

/** The last thing a helper said before it stopped, without its time stamp. */
function lastLine(output) {
  const line = output.trim().split('\n').at(-1)?.trim() ?? '';
  return line.replace(/^\S+Z (ERR|INF|WRN) /, '').slice(0, 200) || 'it stopped without a reason';
}
