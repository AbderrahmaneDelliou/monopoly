/**
 * Turns server snapshots into something you can watch.
 *
 * The server sends the final result of a roll at once. Showing it at once would spoil the dice, so
 * snapshots wait in a queue while the dice tumble and tokens hop, and only then replace the state
 * on screen. Nothing here decides anything: it only delays what is already true.
 */
import { BOARD_SIZE, LOG_LIMIT } from '@lanternport/shared';
import type { DiceRoll, DrawnCard, Move, PlayerId, PublicGameState } from '@lanternport/shared';
import { LOG_SOUNDS, play, type SoundName } from './sound.ts';
import { HOP_MS, speedStore } from './speed.ts';
import { createStore } from './store.ts';
import { announceTurn } from './turnAlert.ts';

/** From pressing the button until the dice lie still. Waiting for the server counts towards it. */
const DICE_MS = 950;
/** The last turn of the dice, once the result is known. */
const DICE_SETTLE_MS = 550;
/** Long trips, as with some cards, go by this much faster. */
const LONG_TRIP = { steps: 12, factor: 0.5 };
const CARD_MS = 1500;
const SOUND_GAP_MS = 260;
/** Skip the show when this many snapshots are waiting, for example after a slow connection. */
const MAX_QUEUE = 3;

export interface View {
  game: PublicGameState | null;
  /** Where tokens are drawn, which trails `game` while they move. */
  positions: Record<PlayerId, number>;
  dice: DiceRoll;
  rollCount: number;
  /** True from pressing the button until the server answers. */
  shaking: boolean;
  /** True while dice or tokens are moving. */
  busy: boolean;
  card: DrawnCard | null;
}

const EMPTY: View = { game: null, positions: {}, dice: [3, 4], rollCount: 0, shaking: false, busy: false, card: null };

export const viewStore = createStore<View>(EMPTY);

let queue: PublicGameState[] = [];
let running = false;
/** Changes when the view is replaced, so an animation in progress knows to stop. */
let generation = 0;
let ownPlayerId: PlayerId | null = null;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function positionsOf(game: PublicGameState): Record<PlayerId, number> {
  return Object.fromEntries(game.players.map((player) => [player.id, player.position]));
}

/** Shows a state straight away, with no animation or sound. */
export function showNow(game: PublicGameState | null, playerId: PlayerId | null): void {
  generation += 1;
  queue = [];
  running = false;
  ownPlayerId = playerId;
  viewStore.set(
    game
      ? {
          game,
          positions: positionsOf(game),
          dice: game.turn.lastRoll ?? EMPTY.dice,
          rollCount: game.rollCount,
          shaking: false,
          busy: false,
          card: null,
        }
      : EMPTY,
  );
  dismissedCardId = 0;
}

export function enqueue(game: PublicGameState): void {
  const newest = queue.at(-1) ?? viewStore.get().game;
  if (newest && game.version < newest.version) return;
  // Updates carry only new log lines, so add them to the ones we have.
  const known = newest?.log ?? [];
  const lastId = known.at(-1)?.id ?? 0;
  const log = [...known, ...game.log.filter(({ id }) => id > lastId)].slice(-LOG_LIMIT);
  queue.push({ ...game, log });
  if (!running) void run();
}

let shakenAt = 0;

/** Starts the dice at once, so that a slow connection does not feel like a dead button. */
export function shakeDice(): void {
  shakenAt = performance.now();
  play('dice');
  viewStore.set({ shaking: true });
}

/** The server said no, or did not answer. */
export function stopShaking(): void {
  if (viewStore.get().shaking) viewStore.set({ shaking: false });
}

let dismissedCardId = 0;
/** Ends the pause that gives everyone time to read a card. */
let stopReading = () => {};

/** Puts the card away. What it does happens anyway. */
export function dismissCard(): void {
  dismissedCardId = viewStore.get().card?.id ?? dismissedCardId;
  viewStore.set({ card: null });
  stopReading();
}

async function run(): Promise<void> {
  const own = generation;
  running = true;
  while (queue.length > 0 && own === generation) {
    const next = queue.shift()!;
    const skipShow = document.hidden || queue.length >= MAX_QUEUE || !viewStore.get().game;
    if (!skipShow) await animate(next, () => own === generation);
    if (own !== generation) return;
    commit(next);
  }
  if (own === generation) running = false;
}

async function animate(next: PublicGameState, isCurrent: () => boolean): Promise<void> {
  const previous = viewStore.get().game!;
  // The same moment again, for example because somebody refreshed. Its moves have been shown.
  if (next.version === previous.version) return;
  const rolled = next.rollCount !== previous.rollCount && next.turn.lastRoll;
  if (!rolled && next.moves.length === 0) return;

  viewStore.set({ busy: true, card: null });
  if (rolled) {
    const { shaking } = viewStore.get();
    if (!shaking) play('dice');
    const waited = shaking ? performance.now() - shakenAt : 0;
    if (shaking) await wait(DICE_MS - DICE_SETTLE_MS - waited);
    viewStore.set({ dice: rolled, rollCount: next.rollCount, shaking: false });
    await wait(shaking ? DICE_SETTLE_MS : DICE_MS);
  }
  for (const move of next.moves) {
    if (!isCurrent()) return;
    if (move.viaCard && next.lastCard) {
      play('card');
      viewStore.set({ card: next.lastCard });
      await Promise.race([wait(CARD_MS), new Promise<void>((resolve) => (stopReading = resolve))]);
    }
    await animateMove(move, isCurrent);
  }
}

async function animateMove({ playerId, from, to, mode }: Move, isCurrent: () => boolean) {
  const place = (position: number) =>
    viewStore.set({ positions: { ...viewStore.get().positions, [playerId]: position } });

  if (mode === 'jump' || reducedMotion()) {
    place(to);
    await wait(350);
    return;
  }
  const direction = mode === 'back' ? -1 : 1;
  const steps = ((to - from) * direction + BOARD_SIZE) % BOARD_SIZE;
  const hopMs = HOP_MS[speedStore.get().speed] * (steps > LONG_TRIP.steps ? LONG_TRIP.factor : 1);
  for (let step = 1; step <= steps && isCurrent(); step++) {
    play('hop');
    place((from + step * direction + BOARD_SIZE) % BOARD_SIZE);
    await wait(hopMs);
  }
  await wait(250);
}

function commit(game: PublicGameState): void {
  const { game: previous, card } = viewStore.get();
  const isNew = game.lastCard && game.lastCard.id !== previous?.lastCard?.id;
  const drewCard = isNew && game.lastCard?.id !== dismissedCardId;
  if (drewCard && card?.id !== game.lastCard?.id) play('card');
  playLogSounds(game, previous?.log.at(-1)?.id ?? 0);
  viewStore.set({
    game,
    positions: positionsOf(game),
    dice: game.turn.lastRoll ?? viewStore.get().dice,
    rollCount: game.rollCount,
    busy: false,
    card: drewCard ? game.lastCard : card,
  });
}

function playLogSounds(game: PublicGameState, lastHeardId: number): void {
  const names = new Set<SoundName>();
  let isOwnTurn = false;
  for (const entry of game.log) {
    if (entry.id <= lastHeardId) continue;
    if (entry.kind === 'turn') isOwnTurn = entry.playerId === ownPlayerId;
    const name = LOG_SOUNDS[entry.kind];
    if (name) names.add(name);
  }
  // Played one after another, so a salary and a purchase do not blur together.
  const sounds = [...names].slice(0, 3);
  sounds.forEach((name, index) => setTimeout(() => play(name), index * SOUND_GAP_MS));
  if (isOwnTurn) setTimeout(announceTurn, sounds.length * SOUND_GAP_MS);
}
