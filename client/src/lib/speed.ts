import type { TextKey } from '@lanternport/shared';
import { createStore } from './store.ts';

const SPEED_KEY = 'lanternport:speed';

/** How long a token rests on each tile it passes, in milliseconds. */
export const HOP_MS = { slow: 480, normal: 320, fast: 130 } as const;
export type Speed = keyof typeof HOP_MS;

export const SPEED_NAME: Record<Speed, TextKey> = { slow: 'speedSlow', normal: 'speedNormal', fast: 'speedFast' };
const ORDER: Speed[] = ['slow', 'normal', 'fast'];

function saved(): Speed {
  try {
    return ORDER.find((speed) => speed === localStorage.getItem(SPEED_KEY)) ?? 'normal';
  } catch {
    return 'normal';
  }
}

/** Each player picks their own: it only changes what they see, never the game. */
export const speedStore = createStore<{ speed: Speed }>({ speed: saved() });

/** Moves on to the next speed and returns it. */
export function nextSpeed(): Speed {
  const speed = ORDER[(ORDER.indexOf(speedStore.get().speed) + 1) % ORDER.length]!;
  speedStore.set({ speed });
  try {
    localStorage.setItem(SPEED_KEY, speed);
  } catch {
    // Not remembered next time, which is fine.
  }
  return speed;
}
