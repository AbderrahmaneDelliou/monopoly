/** One silhouette for every place in Cirta, by board index. Like in Pinewhistle, each district has a single drawing. */
import { group, o, r, type Shape } from './shapes.ts';

const WATER: Shape[] = [
  ['fill', 'M-20-30c7-6 13-6 20 0s13 6 20 0M-20-18c7-6 13-6 20 0s13 6 20 0M-20-6c7-6 13-6 20 0s13 6 20 0', 5],
];
const BLOSSOM: Shape[] = [
  ['fill', [0, 1, 2, 3, 4].map((n) => o(10 * Math.sin((n * Math.PI * 2) / 5), -21 - 10 * Math.cos((n * Math.PI * 2) / 5), 7.6)).join('')],
  ['cut', o(0, -21, 4.6)],
  ['fill', o(0, -21, 2.2)],
];
/** The Atlas cedar of the hills above the city, with its flat layers. */
const CEDAR: Shape[] = [
  ['fill', 'M-2.5-34h5V0h-5z'],
  ['fill', 'M0-41c5 1 9 4 11 8H-11c2-4 6-7 11-8zM-16-21c4-6 10-8 16-8s12 2 16 8zM-20-8c4-7 12-9 20-9s16 2 20 9z'],
];
/** A studded door under a horseshoe arch. */
const DOOR: Shape[] = [
  ['fill', 'M-18-40h36V0h-36z'],
  ['cut', 'M-9-2v-14c-9-10-1-20 9-20s18 10 9 20v14z'],
  ['fill', 'M-6-2v-15c-7-8-1-15 6-15s13 7 6 15v15z'],
  ['cut', 'M0-32V-2', 1.8],
];
const TOWERS: Shape[] = [
  ['fill', `${r(-18, -28, 15, 28)}${r(0, -40, 18, 40)}`],
  ['cut', [-23, -16, -9].map((y) => r(-14.5, y, 3, 3.6) + r(-9.5, y, 3, 3.6)).join('') + [-35, -28, -21, -14].map((y) => r(4, y, 3.4, 3.6) + r(10.6, y, 3.4, 3.6)).join('') + r(6.5, -6, 5, 6)],
];
const STREET_LAMP: Shape[] = [
  ['fill', `${r(-1.7, -20, 3.4, 18)}M-8 0c0-3 3-4 8-4s8 1 8 4z`],
  ['fill', 'M-8-35H8L5-20H-5zM-10-35L0-42 10-35z'],
  ['cut', 'M-4-32h8l-1.6 9h-4.8z'],
];
/** A copper coffee pot, as the city's coppersmiths make them. */
const COFFEE_POT: Shape[] = [
  ['fill', 'M-7-28H7C7-20 13-16 13-8c0 5-3 8-6 8H-7c-3 0-6-3-6-8 0-8 6-12 6-20z'],
  ['fill', `M-8-30c1-5 4-6 8-7 4 1 7 2 8 7z${o(0, -38.5, 2.3)}`],
  ['fill', 'M-11-12c-5-1-5-9-9-13', 4],
  ['fill', 'M8-25c12-3 13 12 4 15', 3],
  ['cut', 'M-7-23H7', 1.8],
];
const VILLA: Shape[] = [
  ['fill', 'M-20-22L-4-36 12-22V0h-32zM10-16h10V0H10z'],
  ['cut', `${r(-15, -18, 6, 6)}${r(-3, -18, 6, 6)}M-8 0v-5a4 4 0 0 1 8 0v5z`],
  ['fill', `${o(17, -20, 5.5)}`],
];

const STAIRS: Shape[] = [
  ['fill', 'M6 42V34h12v-8h12v-8h12v-8h16v32z'],
  ['fill', 'M8 22L36 3', 2.6],
  ['fill', 'M10 21v11M21 13v11M32 6v10', 2.2],
];
const BASKET: Shape[] = [
  ['fill', 'M8 22h48l-6 20H14z'],
  ['fill', 'M16 22C16-2 48-2 48 22', 3],
  ['cut', 'M12 29h40M14 36h36', 2],
  ['fill', `${o(23, 17, 5.5)}${o(34, 15, 6.5)}${o(43, 18, 4.5)}`],
];

export const BRIDGES_PICTURES: Record<number, readonly Shape[]> = {
  // First November Square: a fountain
  0: [
    ['fill', 'M8 34h48c-2 6-7 8-12 8H20c-5 0-10-2-12-8zM29 18h6v16h-6zM20 18h24c-1 4-5 6-12 6s-11-2-12-6z'],
    ['fill', 'M32 16V6M32 7c-6-5-13-1-13 6M32 7c6-5 13-1 13 6', 2.6],
  ],
  1: group(WATER, 1),
  2: group(WATER, 2),
  3: STAIRS,
  4: group(BLOSSOM, 1),
  // Parking Fee
  5: [
    ['fill', 'M20 2h24c4 0 6 2 6 6v20c0 4-2 6-6 6H34v8h-4v-8H20c-4 0-6-2-6-6V8c0-4 2-6 6-6z'],
    ['cut', 'M27 28V9h7c8 0 8 11 0 11h-7', 4],
  ],
  // Mellah Slimane: a footbridge hung over the gorge
  6: [
    ['fill', `${r(9, 6, 4, 36)}${r(51, 6, 4, 36)}`],
    ['fill', 'M2 14L11 7Q32 34 53 7L62 14M2 30h60', 2.6],
    ['fill', 'M18 15v15M25 20v10M32 21v9M39 20v10M46 15v15', 1.6],
  ],
  7: group(BLOSSOM, 2),
  8: group(BLOSSOM, 3),
  9: BASKET,
  // Rhumel Gorge
  10: [
    ['fill', 'M0 6h20l3 9-4 8 5 9-3 10H0zM64 6H44l-4 10 5 8-4 8 3 10h20z'],
    ['fill', 'M20 9Q32 14 44 9', 2.4],
    ['fill', 'M27 41c3-3 6-3 9 0M29 34c2-2 4-2 6 0', 2.4],
  ],
  11: group(CEDAR, 1),
  12: STAIRS,
  13: group(CEDAR, 2),
  14: group(CEDAR, 3),
  // Cable Car
  15: [
    ['fill', 'M3 10L61 3M32 7v9', 2.6],
    ['fill', 'M20 15h24c5 0 7 3 8 8l1 9c0 6-3 9-8 9H19c-5 0-8-3-8-9l1-9c1-5 3-8 8-8z'],
    ['cut', `${r(17, 20, 13, 10)}${r(34, 20, 13, 10)}`],
  ],
  16: group(DOOR, 1),
  17: group(DOOR, 2),
  // El Kantara: one great arch
  18: [
    ['fill', 'M2 12h60v30h-8C54 14 10 14 10 42H2z'],
    ['cut', 'M4 17h56', 1.8],
    ['fill', 'M4 8h56M8 8v5M16 8v5M24 8v5M32 8v5M40 8v5M48 8v5M56 8v5', 2],
  ],
  19: group(DOOR, 3),
  // Ahmed Bey Palace: a gallery of arches around the garden
  20: [
    ['fill', 'M2 8h60v34H2zM26 8l6-6 6 6z'],
    ['cut', [13, 32, 51].map((x) => `M${x - 6} 42V25a6 7 0 0 1 12 0v17z`).join('')],
    ['cut', 'M5 13h54', 2],
  ],
  21: group(TOWERS, 1),
  22: group(TOWERS, 2),
  23: BASKET,
  24: group(TOWERS, 3),
  // Tramway
  25: [
    ['fill', 'M10 12h36c8 0 12 9 14 21H4V18c0-4 2-6 6-6zM18 12l6-8h8l6 8z'],
    ['cut', `${r(9, 17, 9, 8)}${r(21, 17, 9, 8)}${r(33, 17, 9, 8)}M45 17h3c3 0 5 4 6 8h-9z`],
    ['fill', `${o(15, 35, 3.4)}${o(46, 35, 3.4)}${r(2, 39.5, 60, 2.5)}`],
  ],
  26: group(STREET_LAMP, 1),
  // Sidi Rached: stone arches in a row
  27: [
    ['fill', 'M0 10h64v32H0z'],
    ['cut', [8, 20, 32, 44, 56].map((x) => `M${x - 4.4} 42V22a4.4 5 0 0 1 8.8 0v20z`).join('')],
    ['fill', 'M0 7h64', 2],
  ],
  28: group(STREET_LAMP, 2),
  29: group(STREET_LAMP, 3),
  // Thick Fog
  30: [
    ['fill', `${o(22, 14, 8)}${o(34, 11, 10)}${o(44, 16, 7)}${r(18, 14, 28, 9)}`],
    ['fill', 'M10 29h32M48 29h6M18 35h36M8 41h12M26 41h24', 3],
  ],
  31: group(COFFEE_POT, 1),
  32: group(COFFEE_POT, 2),
  33: STAIRS,
  34: group(COFFEE_POT, 3),
  35: BASKET,
  // Sidi M'Cid: the high suspension bridge between its two gates
  36: [
    ['fill', `M8 4h12v38H8zM44 4h12v38H44z${r(0, 28, 64, 4)}`],
    ['cut', 'M11.5 28V14a2.5 3 0 0 1 5 0v14zM47.5 28V14a2.5 3 0 0 1 5 0v14z'],
    ['fill', 'M0 14L8 6M20 6Q32 32 44 6M56 6l8 8', 2.2],
    ['fill', 'M26 17v11M32 19v9M38 17v11', 1.5],
  ],
  // Velvet Gandoura: a long embroidered dress
  37: [
    ['fill', 'M24 2h16l12 8-4 8-6-3 8 27H14l8-27-6 3-4-8z'],
    ['cut', 'M27 2c0 6 10 6 10 0z'],
    ['cut', 'M32 10v24M27 14c4 2 4 6 0 8M37 14c-4 2-4 6 0 8M18 38h28', 1.8],
  ],
  38: group(VILLA, 1),
  39: group(VILLA, 2),
};
