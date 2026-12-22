/**
 * One silhouette for every place in Pinewhistle, by board index. Each district has a single drawing:
 * its first land shows one of it, the next two, the last three. That keeps the board calm.
 */
import { o, r, type Shape } from './shapes.ts';

/** Drawings of a district stand on the ground at 0,0 and are about 40 high. */
const TOADSTOOL: Shape[] = [
  ['fill', 'M-18-17C-18-45 18-45 18-17zM-6-18H6l2 18H-8z'],
  ['cut', o(-7, -26, 2.8) + o(5, -31, 3.2) + o(10, -22, 2.2)],
];
const DAISY: Shape[] = [
  ['fill', 'M0-16V0', 3],
  ['fill', 'M0-2c2-8 8-10 13-9-1 6-6 10-13 9z'],
  ['fill', [0, 1, 2, 3, 4, 5, 6, 7].map((n) => o(9 * Math.cos((n * Math.PI) / 4), -26 + 9 * Math.sin((n * Math.PI) / 4), 4.6)).join('')],
  ['cut', o(0, -26, 4.4)],
];
const PEAR: Shape[] = [
  ['fill', 'M0-31c5 0 6 6 7 10 2 5 7 6 7 12 0 6-6 9-14 9s-14-3-14-9c0-6 5-7 7-12 1-4 2-10 7-10z'],
  ['fill', 'M0-30c0-4 1-6 2-9', 2.6],
  ['fill', 'M3-34c3-5 8-5 12-3-3 5-8 6-12 3z'],
];
const TROUT: Shape[] = [
  ['fill', 'M-19-20C-11-33 5-32 11-21L20-29V-10L11-18C5-8-11-7-19-20z'],
  ['cut', o(-11, -21.5, 1.9)],
  ['cut', 'M-4-27c3 4 3 10 0 14', 2],
];
const PINE: Shape[] = [['fill', `M0-41L10-27H5L14-15H8L16-5H-16L-8-15H-14L-5-27H-10z${r(-2.5, -6, 5, 6)}`]];
const SWALLOW: Shape[] = [
  ['fill', 'M-20-32C-11-34-4-29 0-22 4-29 11-34 20-32 12-28 8-22 5-15L8-4 0-11-8-4-5-15C-8-22-12-28-20-32z'],
];
const CRAG: Shape[] = [
  ['fill', 'M-20 0L-5-36 2-25 6-29 20 0z'],
  ['cut', 'M-12-19l5 4 4-5 5 5 5-5 5 4', 2.4],
];
const HALF_MOON: Shape[] = [
  ['fill', o(0, -20, 18)],
  ['cut', o(9, -24, 15)],
];
const FULL_MOON: Shape[] = [
  ['fill', o(0, -20, 18)],
  ['cut', o(-6, -26, 3.6) + o(6, -15, 4.6) + o(-5, -11, 2.2) + o(7, -29, 2)],
];

/** Where one, two or three of the same thing stand: middle, ground and size of each. */
const GROUPS: Record<1 | 2 | 3, [x: number, y: number, scale: number][]> = {
  1: [[32, 42, 1]],
  2: [[17, 42, 0.8], [47, 42, 0.8]],
  3: [[11, 42, 0.56], [32, 42, 0.56], [53, 42, 0.56]],
};

const group = (drawing: Shape[], count: 1 | 2 | 3): Shape[] =>
  GROUPS[count].flatMap(([x, y, scale]) =>
    drawing.map(([ink, path, line]): Shape => [ink, path, line, `translate(${x} ${y}) scale(${scale})`]),
  );

const TRAIL_SIGN: Shape[] = [
  ['fill', `${r(30, 2, 4, 40)}M12 5h33l8 6-8 6H12zM52 21H19l-8 6 8 6h33z`],
  ['cut', 'M18 11h22M25 27h21', 2.4],
];
const LETTER: Shape[] = [
  ['fill', r(9, 8, 46, 30)],
  ['cut', 'M10 10l22 16 22-16', 3],
];
const CABLE_CAR: Shape[] = [
  ['fill', 'M3 7L61 2M32 5v8', 2.6],
  ['fill', 'M17 12h30c4 0 6 2 6 6v17c0 4-2 6-6 6H17c-4 0-6-2-6-6V18c0-4 2-6 6-6z'],
  ['cut', r(16, 18, 9, 10) + r(27.5, 18, 9, 10) + r(39, 18, 9, 10)],
];
const COINS: Shape[] = [
  ['fill', 'M24 11l-5-9h26l-5 9zM24 14h16c11 8 16 15 14 22-1 5-4 6-9 6H19c-5 0-8-1-9-6-2-7 3-14 14-22z'],
  ['cut', o(32, 28, 7)],
  ['fill', o(32, 28, 3.6)],
];

export const VALLEY_PICTURES: Record<number, readonly Shape[]> = {
  // Cowbell Green
  0: [
    ['fill', 'M25 11V8c0-7 14-7 14 0v3', 3.4],
    ['fill', `M21 11h22l10 23H11z${o(32, 37, 4.6)}`],
    ['cut', 'M15 29h34', 2.4],
  ],
  1: group(TOADSTOOL, 1),
  2: TRAIL_SIGN,
  3: group(TOADSTOOL, 2),
  4: CABLE_CAR,
  5: group(DAISY, 1),
  6: group(DAISY, 2),
  7: COINS,
  8: group(DAISY, 3),
  9: LETTER,
  // The Snowbound Hut
  10: [
    ['fill', 'M32 2L60 22l-3 4-3-2v18H10V24l-3 2-3-4z'],
    ['cut', r(27, 26, 10, 12) + r(15, 26, 7, 6) + r(42, 26, 7, 6)],
    ['fill', 'M0 42c6-9 13-6 18-3 5-6 10-5 15-1 6-6 12-4 16 0 5-4 10-3 15 4z'],
  ],
  11: group(PEAR, 1),
  12: group(PEAR, 2),
  // Old Watermill
  13: [
    ['fill', o(32, 20, 18)],
    ['cut', o(32, 20, 13)],
    ['fill', 'M32 3v34M15 20h34M20 8l24 24M44 8L20 32', 3],
    ['cut', o(32, 20, 2)],
    ['fill', 'M4 41c5-4 9-4 14 0s9 4 14 0 9-4 14 0 9 4 14 0', 3],
  ],
  14: group(PEAR, 3),
  15: TRAIL_SIGN,
  16: group(TROUT, 1),
  17: CABLE_CAR,
  18: group(TROUT, 2),
  19: group(TROUT, 3),
  // The Hot Spring
  20: [
    ['fill', 'M4 29h56c0 9-12 13-28 13S4 38 4 29z'],
    ['fill', 'M20 23c-6-6 5-10 0-18M32 23c-6-6 5-10 0-18M44 23c-6-6 5-10 0-18', 3.6],
  ],
  21: group(PINE, 1),
  22: group(PINE, 2),
  23: CABLE_CAR,
  24: group(PINE, 3),
  25: LETTER,
  26: group(SWALLOW, 1),
  27: group(SWALLOW, 2),
  28: group(SWALLOW, 3),
  // Ridge Windmill
  29: [
    ['fill', 'M26 42l3-24h6l3 24z'],
    ['fill', 'M32 17L20 3M32 17L46 5M32 17l12 14M32 17L18 29', 5],
    ['cut', o(32, 17, 2)],
  ],
  // Sudden Blizzard
  30: [
    ['fill', 'M32 2v40M14.7 12l34.6 20M49.3 12L14.7 32', 3.6],
    ['fill', 'M26 4l6 6 6-6M26 40l6-6 6 6M13 18l8-2-2-8M51 26l-8 2 2 8M51 18l-8-2 2-8M13 26l8 2-2 8', 3],
  ],
  31: group(CRAG, 1),
  32: TRAIL_SIGN,
  33: group(CRAG, 2),
  34: group(CRAG, 3),
  35: COINS,
  36: CABLE_CAR,
  37: LETTER,
  38: group(HALF_MOON, 1),
  39: group(FULL_MOON, 1),
};
