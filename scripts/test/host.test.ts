import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pickAddress } from '../network.mjs';
import { ROUTES, findAddress, openLink } from '../tunnel.mjs';

const ipv4 = (address: string, internal = false) => ({ family: 'IPv4', internal, address });

describe('the Wi-Fi address', () => {
  it('skips virtual adapters, which friends cannot reach', () => {
    const interfaces = {
      'vEthernet (WSL)': [ipv4('172.20.0.1')],
      'VirtualBox Host-Only Network': [ipv4('192.168.56.1')],
      'Wi-Fi': [{ family: 'IPv6', internal: false, address: 'fe80::1' }, ipv4('192.168.1.20')],
      Loopback: [ipv4('127.0.0.1', true)],
    };
    expect(pickAddress(interfaces, '172.20.0.1')).toBe('192.168.1.20');
  });

  it('prefers the adapter that reaches the internet', () => {
    const interfaces = { Ethernet: [ipv4('10.0.0.5')], 'Wi-Fi': [ipv4('192.168.1.20')] };
    expect(pickAddress(interfaces, '192.168.1.20')).toBe('192.168.1.20');
  });

  it('is null without a home network', () => {
    expect(pickAddress({ lo: [ipv4('127.0.0.1', true)] }, null)).toBeNull();
  });
});

describe('the internet link', () => {
  const helper = fileURLToPath(new URL('fake-tunnel.mjs', import.meta.url));
  const timing = {
    headStart: 60_000, address: 1_000, confirm: 100, confirmEvery: 20, recheck: 30, recheckFailures: 2, retries: [50],
  };
  /** Names of helpers whose addresses do not open the game. */
  let blocked: string[];
  let close = () => {};

  beforeEach(() => {
    blocked = [];
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.includes('dns-query')) return Response.json({ Answer: [{}] });
      if (blocked.some((name) => url.includes(`//${name}-`))) throw new Error('unreachable');
      return Response.json({ game: 'Lanternport' });
    });
  });
  afterEach(() => {
    close();
    vi.unstubAllGlobals();
  });

  const run = (first: string, second: string, change = {}) => {
    const route = (name: string, mode: string) => ({
      name,
      command: async () => [process.execPath, [helper, name, mode]] as [string, string[]],
      address: /https:\/\/[a-z0-9-]+\.example\.test/g,
      dead: /tunnel not found/i,
    });
    const onChange = vi.fn();
    const link = openLink({
      port: 3001,
      folder: mkdtempSync(join(tmpdir(), 'lanternport-')),
      onChange,
      routes: [route('first', first), route('second', second)],
      timing: { ...timing, ...change },
    });
    close = link.close;
    const settles = (state: object) =>
      vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining(state)), 5000);
    return { onChange, link, settles };
  };
  const from = (name: string) => expect.stringContaining(`//${name}-`);

  it('reads the addresses the real helpers print', () => {
    const [cloudflare, localhostRun] = ROUTES;
    expect(findAddress(cloudflare, 'Post "https://api.trycloudflare.com/tunnel" failed')).toBeNull();
    expect(findAddress(cloudflare, '|  https://a-b-c1.trycloudflare.com  |')).toBe('https://a-b-c1.trycloudflare.com');
    const banner = 'manage custom domains go to https://admin.localhost.run/\n';
    expect(findAddress(localhostRun, banner)).toBeNull();
    const first = `${banner}a1b2.lhr.life tunneled with tls termination, https://a1b2.lhr.life\n`;
    expect(findAddress(localhostRun, first)).toBe('https://a1b2.lhr.life');
    expect(findAddress(localhostRun, `${first}c3.app.lhr.life tunneled, https://c3.app.lhr.life\n`)).toBe('https://c3.app.lhr.life');
  });

  it('is confirmed only after opening the game through it', async () => {
    const { settles } = run('ok', 'ok');
    await settles({ online: from('first'), confirmed: true, opening: false });
  });

  it('uses the second way when the first is refused', async () => {
    const { settles, link } = run('refused', 'ok');
    await settles({ online: from('second'), confirmed: true });
    expect(link.problems()).toEqual(['first: failed to request quick Tunnel: no such host']);
  });

  it('uses the second way when the first gives a link that does not open', async () => {
    blocked = ['first'];
    await run('ok', 'ok').settles({ online: from('second'), confirmed: true });
  });

  it('starts the second way when the first is slow', async () => {
    await run('silent', 'ok', { headStart: 50, address: 60_000 }).settles({ online: from('second'), confirmed: true });
  });

  it('offers an unconfirmed link, marked as such, when nothing better exists', async () => {
    blocked = ['first'];
    await run('ok', 'refused').settles({ online: from('first'), confirmed: false, opening: false });
  });

  it('says there is no link when both ways fail, and keeps trying', async () => {
    const { settles } = run('refused', 'refused');
    await settles({ online: null, confirmed: false, opening: false });
  });

  it('is replaced when it stops working', async () => {
    const { settles } = run('ok', 'ok');
    await settles({ online: from('first'), confirmed: true });
    blocked = ['first'];
    await settles({ online: from('second'), confirmed: true });
  });

  it('is replaced when the service drops it', async () => {
    const { settles, onChange } = run('drops', 'ok');
    await settles({ online: from('second'), confirmed: true });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ online: from('first'), confirmed: true }));
  });
});
