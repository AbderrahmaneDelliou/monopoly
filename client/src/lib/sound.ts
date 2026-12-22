/** Every sound is synthesized with the Web Audio API, so there are no audio files to load. */
import type { LogKind } from '@lanternport/shared';
import { createStore } from './store.ts';

const MUTE_KEY = 'lanternport:muted';
const VOLUME = 0.35;

export const soundStore = createStore({ muted: readMuted() });

let context: AudioContext | null = null;
let output: GainNode | null = null;

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function toggleMute(): void {
  const muted = !soundStore.get().muted;
  soundStore.set({ muted });
  try {
    localStorage.setItem(MUTE_KEY, String(muted));
  } catch {
    // Not remembered next time, which is fine.
  }
}

/** Browsers allow sound only after the player has touched the page. */
export function unlockAudio(): void {
  if (!context) {
    context = new AudioContext();
    output = context.createGain();
    output.gain.value = VOLUME;
    output.connect(context.destination);
  }
  if (context.state === 'suspended') void context.resume();
}

interface Tone {
  frequency: number;
  /** Seconds from now. */
  at?: number;
  duration?: number;
  type?: OscillatorType;
  gain?: number;
  slideTo?: number;
}

function tone({ frequency, at = 0, duration = 0.12, type = 'sine', gain = 0.5, slideTo }: Tone): void {
  if (!context || !output) return;
  const start = context.currentTime + at;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(gain, start + 0.008);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(envelope).connect(output);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

/** A short burst of filtered noise, for knocks and rattles. */
function knock(at: number, pitch: number, gain = 0.5): void {
  if (!context || !output) return;
  const start = context.currentTime + at;
  const length = Math.floor(context.sampleRate * 0.05);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const level = context.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = pitch;
  level.gain.value = gain;
  source.connect(filter).connect(level).connect(output);
  source.start(start);
}

const SOUNDS = {
  dice: () => {
    for (let i = 0; i < 9; i++) knock(i * 0.085 + Math.random() * 0.03, 1400 + Math.random() * 1600, 1.1 - i * 0.06);
  },
  hop: () => tone({ frequency: 420 + Math.random() * 40, slideTo: 620, duration: 0.07, gain: 0.22 }),
  cash: () => {
    tone({ frequency: 1320, duration: 0.09, type: 'triangle' });
    tone({ frequency: 1760, at: 0.08, duration: 0.25, type: 'triangle' });
  },
  pay: () => {
    tone({ frequency: 520, duration: 0.1, type: 'triangle' });
    tone({ frequency: 390, at: 0.09, duration: 0.18, type: 'triangle' });
  },
  purchase: () => {
    knock(0, 500, 1.4);
    [523, 659, 784].forEach((frequency, i) => tone({ frequency, at: 0.05 + i * 0.07, duration: 0.2, type: 'triangle' }));
  },
  build: () => [0, 0.13, 0.26].forEach((at) => knock(at, 900, 1.4)),
  card: () => tone({ frequency: 700, slideTo: 1400, duration: 0.16, gain: 0.25 }),
  lockup: () => {
    tone({ frequency: 180, duration: 0.5, type: 'square', gain: 0.22, slideTo: 90 });
    [0, 0.12].forEach((at) => knock(at, 2600, 1.2));
  },
  bell: () => {
    tone({ frequency: 880, duration: 0.6, gain: 0.4 });
    tone({ frequency: 1320, duration: 0.4, gain: 0.2 });
  },
  bid: () => tone({ frequency: 980, duration: 0.07, type: 'square', gain: 0.14 }),
  turn: () => {
    // Two knocks, then a rising call that ends on a ringing note. Nothing else in the game sounds like it.
    [0, 0.11].forEach((at) => knock(at, 1100, 1.5));
    [494, 740, 988].forEach((frequency, i) => {
      const at = 0.24 + i * 0.13;
      const duration = i === 2 ? 0.9 : 0.2;
      tone({ frequency, at, duration, type: 'triangle', gain: 0.75 });
      tone({ frequency: frequency * 2, at, duration: duration * 0.7, gain: 0.18 });
    });
  },
  release: () => [587, 880].forEach((frequency, i) => tone({ frequency, at: i * 0.12, duration: 0.2 })),
  message: () => [740, 990].forEach((frequency, i) => tone({ frequency, at: i * 0.06, duration: 0.1, gain: 0.22 })),
  offer: () => [660, 830].forEach((frequency, i) => tone({ frequency, at: i * 0.1, duration: 0.2 })),
  out: () => [392, 330, 262, 196].forEach((frequency, i) => tone({ frequency, at: i * 0.16, duration: 0.28, type: 'triangle' })),
  win: () =>
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((frequency, i) =>
      tone({ frequency, at: i * 0.13, duration: i === 6 ? 0.8 : 0.22, type: 'triangle' }),
    ),
} satisfies Record<string, () => void>;

export type SoundName = keyof typeof SOUNDS;

export function play(name: SoundName): void {
  if (soundStore.get().muted || context?.state !== 'running') return;
  SOUNDS[name]();
}

/** Which sound goes with which event. Turn changes are handled apart, in `turnAlert.ts`. */
export const LOG_SOUNDS: Partial<Record<LogKind, SoundName>> = {
  salary: 'cash',
  income: 'cash',
  sell: 'cash',
  mortgage: 'cash',
  rent: 'pay',
  fine: 'pay',
  debt: 'pay',
  buy: 'purchase',
  build: 'build',
  jackpot: 'win',
  lockup: 'lockup',
  release: 'release',
  auction: 'bell',
  bid: 'bid',
  tradeOffer: 'offer',
  tradeDone: 'purchase',
  tradeDeclined: 'pay',
  bankrupt: 'out',
  win: 'win',
};
