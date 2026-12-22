import { PLAYER_COLORS, TOKENS, type PlayerProfile } from '@lanternport/shared';

export interface SavedSeat {
  code: string;
  sessionToken: string;
  name: string;
}

const SEATS_KEY = 'lanternport:seats';
const TAB_KEY = 'lanternport:tab-seat';
const TAB_WATCH_KEY = 'lanternport:tab-watch';
const PROFILE_KEY = 'lanternport:profile';
const MAX_SAVED_SEATS = 5;

function read<T>(storage: Storage, key: string): T | null {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

function write(storage: Storage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be blocked or full. The game still works, only rejoining does not.
  }
}

/** Seats this browser has held, newest first. Shared by all tabs. */
export function savedSeats(): SavedSeat[] {
  return read<SavedSeat[]>(localStorage, SEATS_KEY) ?? [];
}

/** The seat this very tab holds. It survives a refresh but is not shared with other tabs. */
export function tabSeat(): SavedSeat | null {
  return read<SavedSeat>(sessionStorage, TAB_KEY);
}

/** The room this tab watches without a seat, if any. */
export function tabWatch(): string | null {
  return read<string>(sessionStorage, TAB_WATCH_KEY);
}

export function saveTabWatch(code: string | null): void {
  write(sessionStorage, TAB_WATCH_KEY, code);
}

export function saveSeat(seat: SavedSeat): void {
  const others = savedSeats().filter((other) => other.sessionToken !== seat.sessionToken);
  write(localStorage, SEATS_KEY, [seat, ...others].slice(0, MAX_SAVED_SEATS));
  write(sessionStorage, TAB_KEY, seat);
}

export function forgetSeat(sessionToken: string): void {
  const others = savedSeats().filter((seat) => seat.sessionToken !== sessionToken);
  write(localStorage, SEATS_KEY, others);
  if (tabSeat()?.sessionToken === sessionToken) releaseTabSeat();
}

/** Lets go of the seat in this tab, but keeps it available for rejoining. */
export function releaseTabSeat(): void {
  write(sessionStorage, TAB_KEY, null);
}

export function savedProfile(): PlayerProfile {
  const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;
  const saved = read<Partial<PlayerProfile>>(localStorage, PROFILE_KEY);
  return {
    name: saved?.name ?? '',
    color: PLAYER_COLORS.find((color) => color === saved?.color) ?? pick(PLAYER_COLORS),
    token: TOKENS.find((token) => token === saved?.token) ?? pick(TOKENS),
  };
}

export function saveProfile(profile: PlayerProfile): void {
  write(localStorage, PROFILE_KEY, profile);
}
