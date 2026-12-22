/**
 * The small vocabulary that every picture in the game is drawn with. Pictures are silhouettes: one
 * colour, the colour of the text around them, with details cut out.
 */

/** `fill` adds to the silhouette, `cut` takes away from what was drawn before it. */
export type Ink = 'fill' | 'cut';

/** One step of a picture: an SVG path that is filled, or drawn as a line of the given width, perhaps moved. */
export type Shape = readonly [ink: Ink, path: string, line?: number, transform?: string];

/** Pictures are drawn in a box this wide and high. Things stand on the ground at y = 42. */
export const PICTURE_SIZE = { width: 64, height: 44 } as const;

/** A circle. Drawn clockwise like `r`, so that overlapping shapes in one path add up. */
export const o = (x: number, y: number, radius: number): string =>
  `M${x - radius} ${y}a${radius} ${radius} 0 1 1 ${radius * 2} 0a${radius} ${radius} 0 1 1 ${-radius * 2} 0z`;

/** A rectangle. */
export const r = (x: number, y: number, width: number, height: number): string =>
  `M${x} ${y}h${width}v${height}h${-width}z`;

/** Where one, two or three of the same thing stand: middle, ground and size of each. */
const GROUPS: Record<1 | 2 | 3, [x: number, y: number, scale: number][]> = {
  1: [[32, 42, 1]],
  2: [[17, 42, 0.8], [47, 42, 0.8]],
  3: [[11, 42, 0.56], [32, 42, 0.56], [53, 42, 0.56]],
};

/**
 * A district with one drawing for all its lands: its first land shows one of it, the next two, the last three.
 * The drawing stands on the ground at 0,0 and is about 40 high.
 */
export const group = (drawing: Shape[], count: 1 | 2 | 3): Shape[] =>
  GROUPS[count].flatMap(([x, y, scale]) =>
    drawing.map(([ink, path, line]): Shape => [ink, path, line, `translate(${x} ${y}) scale(${scale})`]),
  );
