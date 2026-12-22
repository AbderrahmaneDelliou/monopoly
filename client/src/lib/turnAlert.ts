/** Tells a player that their turn has begun: a sound, a short vibration and a flash on the screen. */
import { play } from './sound.ts';
import { createStore } from './store.ts';

const VIBRATION_KEY = 'lanternport:vibration';
const VIBRATION_PATTERN = [140, 90, 220];
const FLASH_MS = 1800;

/** Desktop browsers accept the call but have nothing to shake. */
export const canVibrate = 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;

function savedVibration(): boolean {
  try {
    return localStorage.getItem(VIBRATION_KEY) !== 'false';
  } catch {
    return true;
  }
}

export const turnAlertStore = createStore({ vibration: savedVibration(), flashing: false });

let flashTimer: ReturnType<typeof setTimeout> | undefined;

/** Call once for each turn, not for the extra roll after a double. */
export function announceTurn(): void {
  play('turn');
  vibrate();
  clearTimeout(flashTimer);
  turnAlertStore.set({ flashing: true });
  flashTimer = setTimeout(() => turnAlertStore.set({ flashing: false }), FLASH_MS);
}

function vibrate(): void {
  if (canVibrate && turnAlertStore.get().vibration) navigator.vibrate(VIBRATION_PATTERN);
}

export function toggleVibration(): void {
  const vibration = !turnAlertStore.get().vibration;
  turnAlertStore.set({ vibration });
  // Lets the player feel what they just turned on.
  vibrate();
  try {
    localStorage.setItem(VIBRATION_KEY, String(vibration));
  } catch {
    // Not remembered next time, which is fine.
  }
}
