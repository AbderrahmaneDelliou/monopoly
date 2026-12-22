import { PLAYER_COLORS, TOKENS, type PlayerProfile, type Standing } from '@lanternport/shared';

export interface SavedSeat {
  code: string;
  sessionToken: string;
  name: string;
  /** The results the server had for this seat when they were last added to this browser's own. */
  counted?: Standing;
}

const SEATS_KEY = 'lanternport:seats';
const TAB_KEY = 'lanternport:tab-seat';
const TAB_WATCH_KEY = 'lanternport:tab-watch';
const PROFILE_KEY = 'lanternport:profile';
const STANDING_KEY = 'lanternport:standing';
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
  const known = savedSeats().find((other) => other.sessionToken === seat.sessionToken);
  const others = savedSeats().filter((other) => other.sessionToken !== seat.sessionToken);
  const entry = { counted: known?.counted, ...seat };
  write(localStorage, SEATS_KEY, [entry, ...others].slice(0, MAX_SAVED_SEATS));
  write(sessionStorage, TAB_KEY, entry);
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

/** Every game this browser has finished. */
export function savedStanding(): Standing {
  const saved = read<Partial<Standing>>(localStorage, STANDING_KEY);
  return { wins: saved?.wins ?? 0, losses: saved?.losses ?? 0 };
}

export function addResults({ wins, losses }: Standing): void {
  const total = savedStanding();
  write(localStorage, STANDING_KEY, { wins: total.wins + wins, losses: total.losses + losses });
}

/** Adds what is new since last time, so that a refresh never counts a game twice. */
export function countResults({ wins, losses }: Standing): void {
  const seat = tabSeat();
  if (!seat) return;
  const counted = seat.counted ?? { wins, losses };
  if (seat.counted && counted.wins === wins && counted.losses === losses) return;
  addResults({ wins: Math.max(0, wins - counted.wins), losses: Math.max(0, losses - counted.losses) });
  saveSeat({ ...seat, counted: { wins, losses } });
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
