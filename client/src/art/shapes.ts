/** The small vocabulary that every picture in the game is drawn with. */
export const PAINT = {
  ink: '#24343f',
  white: '#ffffff',
  cream: '#f6e7c8',
  sand: '#e0bf87',
  brown: '#8a5a3c',
  red: '#d9533f',
  orange: '#ee9440',
  gold: '#f4c04e',
  green: '#4f9358',
  leaf: '#86bd5a',
  teal: '#2f9c93',
  sky: '#8fcbe6',
  blue: '#3f7fb8',
  navy: '#2c4a6b',
  pink: '#ee9bb5',
  violet: '#8a6fc9',
  grey: '#93a1a9',
  pale: '#dbe4e8',
} as const;

export type Paint = keyof typeof PAINT;

/** One colour of a picture: an SVG path that is filled, or drawn as a line of the given width. */
export type Shape = readonly [paint: Paint, path: string, line?: number];

/** Pictures are drawn in a box this wide and high. Things stand on the ground at y = 42. */
export const PICTURE_SIZE = { width: 64, height: 44 } as const;

/** A circle. Drawn clockwise like `r`, so that overlapping shapes in one path add up. */
export const o = (x: number, y: number, radius: number): string =>
  `M${x - radius} ${y}a${radius} ${radius} 0 1 1 ${radius * 2} 0a${radius} ${radius} 0 1 1 ${-radius * 2} 0z`;

/** A rectangle. */
export const r = (x: number, y: number, width: number, height: number): string =>
  `M${x} ${y}h${width}v${height}h${-width}z`;
