import type { EditionId } from '@lanternport/shared';
import type { ReactNode } from 'react';

const WIDTH = 880;
const GROUND = 240;

/** Width, height and roof of each city building, drawn from left to right. */
const BUILDINGS: [width: number, height: number, roof?: 'mast' | 'slope' | 'dome'][] = [
  [46, 70], [34, 118, 'slope'], [52, 92], [30, 150, 'mast'], [44, 108], [58, 64, 'dome'], [36, 172],
  [40, 128, 'slope'], [28, 214, 'mast'], [50, 146], [62, 84, 'dome'], [38, 188, 'slope'], [44, 120],
  [30, 162, 'mast'], [56, 78], [40, 136], [48, 96, 'slope'], [34, 124], [60, 58, 'dome'], [50, 90],
];

/** Which windows have the light on. Fixed, so the picture never flickers. */
const isLit = (building: number, row: number, column: number) => (building * 7 + row * 5 + column * 3) % 4 === 0;

function City() {
  let x = 0;
  return BUILDINGS.map(([width, height, roof], i) => {
    const left = x;
    const top = GROUND - height;
    const middle = left + width / 2;
    x += width;
    const columns = Math.floor((width - 8) / 10);
    const rows = Math.floor((height - 12) / 16);
    return (
      <g key={left}>
        <g className="fill-scenery" opacity={i % 2 ? 1 : 0.7}>
          <rect x={left} y={top} width={width} height={height} />
          {roof === 'mast' && <rect x={middle - 1.5} y={top - 24} width={3} height={24} />}
          {roof === 'slope' && <path d={`M${left} ${top}V${top - 16}L${left + width} ${top}Z`} />}
          {roof === 'dome' && <circle cx={middle} cy={top} r={width / 3} />}
        </g>
        {Array.from({ length: rows * columns }, (_, n) => {
          const [row, column] = [Math.floor(n / columns), n % columns];
          return (
            <rect
              key={n}
              x={middle - columns * 5 + column * 10 + 2}
              y={top + 10 + row * 16}
              width={6}
              height={8}
              className={isLit(i, row, column) ? 'fill-window-lit' : 'fill-window'}
            />
          );
        })}
      </g>
    );
  });
}

/** Position, width and wall height of each harbour house. They stand on the quay. */
const HOUSES: [left: number, width: number, height: number][] = [
  [150, 44, 52], [198, 36, 74], [238, 50, 46], [292, 38, 64], [334, 46, 84], [384, 30, 50],
  [506, 36, 48], [546, 44, 78], [594, 40, 54],
];
const QUAY = 196;

function Harbour() {
  return (
    <>
      <path d="M0 160C90 96 180 120 280 104S470 60 600 118 800 150 880 120V240H0z" className="fill-scenery" opacity={0.45} />
      {HOUSES.map(([left, width, height], i) => {
        const top = QUAY - height;
        const middle = left + width / 2;
        return (
          <g key={left}>
            <path
              d={`M${left} ${QUAY}V${top}L${middle} ${top - 24}L${left + width} ${top}V${QUAY}z`}
              className="fill-scenery"
              opacity={i % 2 ? 1 : 0.8}
            />
            {[0, 1, 2, 3].map((n) => (
              <rect
                key={n}
                x={middle - 11 + (n % 2) * 14}
                y={top + 6 + Math.floor(n / 2) * 20}
                width={8}
                height={11}
                className={isLit(i, n, 1) || isLit(i, n, 2) ? 'fill-window-lit' : 'fill-window'}
              />
            ))}
          </g>
        );
      })}
      {/* The lighthouse on its rock, with the beam over the bay. */}
      <path d="M452 47L190 6v66z" className="fill-window-lit" opacity={0.2} />
      <path d="M410 200c12-24 88-24 100 0z" className="fill-scenery" />
      <path d="M444 62h32l8 134h-48zM438 56h44v7h-44zM442 36l18-16 18 16z" className="fill-scenery" />
      <rect x={448} y={37} width={24} height={19} className="fill-window-lit" />
      <path d="M0 196H630l12 10H880V240H0z" className="fill-water" />
      {/* Two moored boats. */}
      <path d="M40 206h84l-14 20H54zM80 130v70h-4v-70zM84 136l34 58H84zM72 146l-26 48h26z" className="fill-scenery" />
      <path d="M660 214h56l-9 14h-38zM688 168v42h-3v-42zM691 172l20 34h-20z" className="fill-scenery" />
      <path
        d="M150 214h60M250 226h80M380 212h50M470 228h90M590 216h40M740 222h70M20 234h60"
        className="stroke-window-lit"
        strokeWidth={2.5}
        strokeLinecap="round"
        opacity={0.35}
      />
    </>
  );
}

/** Left edge, width and height of each peak, from back to front. */
const PEAKS: [left: number, width: number, height: number][] = [
  [-60, 330, 150], [520, 380, 170], [150, 400, 205], [330, 340, 150], [690, 300, 135],
];
/** Middle, height and ground of the pines. */
const PINES: [x: number, height: number, ground: number][] = [
  [40, 70, 222], [78, 52, 228], [120, 84, 226], [205, 60, 230], [640, 64, 228], [684, 88, 226], [728, 58, 230], [800, 76, 226], [842, 54, 230],
];

function Valley() {
  return (
    <>
      <circle cx={655} cy={44} r={24} className="fill-window-lit" opacity={0.85} />
      {PEAKS.map(([left, width, height], i) => {
        const [middle, top] = [left + width * 0.46, GROUND - 24 - height];
        return (
          <g key={left} opacity={i % 2 ? 0.75 : 1}>
            <path d={`M${left} ${GROUND}L${middle} ${top}L${left + width} ${GROUND}z`} className="fill-scenery" />
            <path
              d={`M${middle} ${top}l${-width * 0.09} ${height * 0.23} ${width * 0.05} ${-height * 0.06} ${width * 0.05} ${height * 0.08} ${width * 0.045} ${-height * 0.07} ${width * 0.055} ${height * 0.05}z`}
              className="fill-window"
            />
          </g>
        );
      })}
      <path d="M0 214c120-26 240-14 340 2s260 20 340 0 140-18 200-8v32H0z" className="fill-scenery" />
      {PINES.map(([x, height, ground]) => (
        <path
          key={x}
          d={`M${x} ${ground - height}l${height * 0.17} ${height * 0.34}h${-height * 0.07}l${height * 0.14} ${height * 0.3}h${-height * 0.08}l${height * 0.13} ${height * 0.36}h${-height * 0.58}l${height * 0.13} ${-height * 0.36}h${-height * 0.08}l${height * 0.14} ${-height * 0.3}h${-height * 0.07}z`}
          className="fill-pine"
        />
      ))}
      {/* Two lodges with the light on. */}
      <path d="M392 228v-26l32-22 32 22v26zM486 232v-20l24-17 24 17v20z" className="fill-pine" />
      <path d="M408 206h9v10h-9zM430 206h9v10h-9zM505 214h9v9h-9z" className="fill-window-lit" />
    </>
  );
}

/** Left edge, width and height of the houses on both sides of the gorge. */
const CLIFF_HOUSES: [left: number, width: number, height: number][] = [
  [0, 44, 40], [40, 36, 62], [74, 48, 34], [118, 34, 54], [150, 46, 38],
  [682, 42, 44], [720, 36, 66], [754, 50, 36], [800, 34, 58], [832, 48, 42],
];
/** Where the cliffs end on top, and the bridge between them. */
const CLIFF = 112;
const GATES = [252, 612];

/** The hanging cable between the two gates, at x. */
const cable = (x: number) => 88 - 72 * ((x - 432) / 180) ** 2;
const HANGERS = Array.from({ length: 13 }, (_, i) => 288 + i * 24);

function Bridges() {
  return (
    <>
      <circle cx={432} cy={52} r={26} className="fill-window-lit" opacity={0.85} />
      <path d="M150 240c60-70 130-86 200-74s120-40 190-14 130 40 190 88z" className="fill-scenery" opacity={0.4} />
      {CLIFF_HOUSES.map(([left, width, height], i) => (
        <g key={left}>
          <rect x={left} y={CLIFF - height} width={width} height={height + 8} className="fill-scenery" opacity={i % 2 ? 1 : 0.75} />
          {[0, 1, 2, 3].map((n) => (
            <rect
              key={n}
              x={left + width / 2 - 11 + (n % 2) * 14}
              y={CLIFF - height + 8 + Math.floor(n / 2) * 15}
              width={8}
              height={9}
              className={isLit(i, n, 1) || isLit(i, n, 2) ? 'fill-window-lit' : 'fill-window'}
            />
          ))}
        </g>
      ))}
      {/* The two cliffs, with the river far below. */}
      <path d={`M0 ${CLIFF}h286l-8 26 14 22-10 30 22 50H0zM880 ${CLIFF}H578l10 24-16 26 12 28-24 50h320z`} className="fill-pine" />
      <path d="M300 228h266l8 12H292z" className="fill-water" />
      <path d="M330 234h40M420 234h70M520 234h24" className="stroke-window-lit" strokeWidth={2.5} strokeLinecap="round" opacity={0.4} />
      {/* The suspension bridge. */}
      <g className="stroke-pine" fill="none">
        <path d={`M176 ${CLIFF}L${GATES[0]} 16Q432 160 ${GATES[1]} 16L688 ${CLIFF}`} strokeWidth={4} />
        <path d={HANGERS.map((x) => `M${x} ${cable(x)}V${CLIFF}`).join('')} strokeWidth={2} />
      </g>
      <rect x={176} y={CLIFF - 3} width={512} height={9} className="fill-pine" />
      {GATES.map((x) => (
        <path
          key={x}
          d={`M${x - 17} 12h34v${CLIFF}h-34zM${x - 7} ${CLIFF - 3}V52a7 9 0 0 1 14 0v${CLIFF - 55}z`}
          fillRule="evenodd"
          className="fill-pine"
        />
      ))}
    </>
  );
}

const TOWNS: Record<EditionId, () => ReactNode> = { harbour: Harbour, city: City, valley: Valley, bridges: Bridges };

/** The edition's town along the bottom of whatever holds it. Its colours are in `index.css`. */
export function Scene({ edition, className = '' }: { edition: EditionId; className?: string }) {
  const Town = TOWNS[edition];
  return (
    <svg aria-hidden viewBox={`0 0 ${WIDTH} ${GROUND}`} preserveAspectRatio="xMidYMax slice" className={className}>
      <Town />
    </svg>
  );
}
