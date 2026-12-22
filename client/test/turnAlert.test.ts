import type { PublicGameState } from '@lanternport/shared';
import { beforeEach, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
vi.stubGlobal('document', { hidden: true });

const { enqueue, showNow } = await import('../src/lib/playback.ts');
const { turnAlertStore } = await import('../src/lib/turnAlert.ts');

let logId = 0;
let version = 0;
const turnLine = (playerId: string) => ({ id: ++logId, kind: 'turn', playerId });
const state = (...log: object[]) =>
  ({ version: ++version, players: [], moves: [], turn: { lastRoll: null }, rollCount: 0, lastCard: null, log }) as unknown as PublicGameState;

const flashesFor = async (game: PublicGameState) => {
  turnAlertStore.set({ flashing: false });
  enqueue(game);
  await vi.advanceTimersByTimeAsync(1000);
  return turnAlertStore.get().flashing;
};

beforeEach(() => {
  vi.useFakeTimers();
  showNow(state(), 'me');
});

it('alerts only the player whose turn begins', async () => {
  expect(await flashesFor(state(turnLine('friend')))).toBe(false);
  expect(await flashesFor(state(turnLine('me')))).toBe(true);
});

it('stays quiet for another roll in the same turn, and after a refresh', async () => {
  const mine = state(turnLine('me'));
  expect(await flashesFor(mine)).toBe(true);
  expect(await flashesFor(state({ id: ++logId, kind: 'roll', playerId: 'me' }))).toBe(false);
  turnAlertStore.set({ flashing: false });
  showNow(mine, 'me');
  await vi.advanceTimersByTimeAsync(1000);
  expect(turnAlertStore.get().flashing).toBe(false);
  expect(await flashesFor(mine)).toBe(false);
});
