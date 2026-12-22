/** Width, height and roof of each building, drawn from left to right. */
const BUILDINGS: [width: number, height: number, roof?: 'mast' | 'slope' | 'dome'][] = [
  [46, 70], [34, 118, 'slope'], [52, 92], [30, 150, 'mast'], [44, 108], [58, 64, 'dome'], [36, 172],
  [40, 128, 'slope'], [28, 214, 'mast'], [50, 146], [62, 84, 'dome'], [38, 188, 'slope'], [44, 120],
  [30, 162, 'mast'], [56, 78], [40, 136], [48, 96, 'slope'], [34, 124], [60, 58, 'dome'], [40, 90],
];
const GROUND = 240;
const WIDTH = BUILDINGS.reduce((sum, [width]) => sum + width, 0);

/** Brassgate's skyline along the bottom of its otherwise open board. */
export function Skyline() {
  let x = 0;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WIDTH} ${GROUND}`}
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-x-0 bottom-0 h-[42%] w-full fill-current text-skyline"
    >
      {BUILDINGS.map(([width, height, roof], i) => {
        const left = x;
        const top = GROUND - height;
        const middle = left + width / 2;
        x += width;
        return (
          <g key={left} opacity={i % 2 ? 1 : 0.7}>
            <rect x={left} y={top} width={width} height={height} />
            {roof === 'mast' && <rect x={middle - 1.5} y={top - 24} width={3} height={24} />}
            {roof === 'slope' && <path d={`M${left} ${top}V${top - 16}L${left + width} ${top}Z`} />}
            {roof === 'dome' && <circle cx={middle} cy={top} r={width / 3} />}
          </g>
        );
      })}
    </svg>
  );
}
