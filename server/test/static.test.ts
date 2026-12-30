import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import express from 'express';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { serveClient } from '../src/static.ts';

let server: Server;
let url: string;

beforeAll(async () => {
  const folder = mkdtempSync(join(tmpdir(), 'client-'));
  mkdirSync(join(folder, 'assets'));
  writeFileSync(join(folder, 'index.html'), '<p>home</p>');
  writeFileSync(join(folder, 'assets/app.js'), 'plain');
  writeFileSync(join(folder, 'assets/app.js.gz'), gzipSync('compressed'));
  mkdirSync(join(folder, '.well-known'));
  writeFileSync(join(folder, '.well-known/assetlinks.json'), '[]');
  writeFileSync(join(folder, 'lanternport.apk'), 'PK');
  const app = express().use(serveClient(folder));
  await new Promise<void>((resolve) => (server = app.listen(0, () => resolve())));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => void server.close());

const get = (path: string, encoding: string) => fetch(url + path, { headers: { 'accept-encoding': encoding } });

it('sends the compressed copy to browsers that can read it, and keeps it for good', async () => {
  const response = await get('/assets/app.js?x=1', 'gzip, br');
  expect(response.headers.get('content-encoding')).toBe('gzip');
  expect(response.headers.get('content-type')).toContain('javascript');
  expect(response.headers.get('cache-control')).toContain('immutable');
  expect(await response.text()).toBe('compressed');
});

it('sends the plain file otherwise', async () => {
  expect(await (await get('/assets/app.js', 'identity')).text()).toBe('plain');
});

it('always checks for a new page, so an update shows at once', async () => {
  const response = await get('/?room=ABCD', 'gzip');
  expect(await response.text()).toBe('<p>home</p>');
  expect(response.headers.get('cache-control')).toBe('no-cache');
});

it('sends the file that lets the Android app open invite links', async () => {
  const response = await get('/.well-known/assetlinks.json', 'gzip');
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toContain('application/json');
});

it('sends the Android app as one, so that phones offer to install it', async () => {
  const response = await get('/lanternport.apk', 'gzip, br');
  expect(response.headers.get('content-type')).toBe('application/vnd.android.package-archive');
  expect(response.headers.get('content-encoding')).toBeNull();
});
