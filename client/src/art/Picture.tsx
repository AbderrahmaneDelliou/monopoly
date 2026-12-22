import { EDITIONS, type DeckId, type EditionId } from '@lanternport/shared';
import { useId } from 'react';
import { BRIDGES_PICTURES } from './bridges.ts';
import { CITY_PICTURES } from './city.ts';
import { HARBOUR_PICTURES } from './harbour.ts';
import { VALLEY_PICTURES } from './valley.ts';
import { PICTURE_SIZE, type Shape } from './shapes.ts';

const PICTURES: Record<EditionId, Record<number, readonly Shape[]>> = {
  harbour: HARBOUR_PICTURES,
  city: CITY_PICTURES,
  valley: VALLEY_PICTURES,
  bridges: BRIDGES_PICTURES,
};

interface Props {
  edition: EditionId;
  /** The place to show, by board index. */
  index: number;
  className?: string;
}

/** The silhouette that belongs to a place, in the text colour. Only decoration: the name is always next to it. */
export function Picture({ edition, index, className = '' }: Props) {
  const maskId = useId();
  const { width, height } = PICTURE_SIZE;
  return (
    <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className={className}>
      <mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={height}>
        {PICTURES[edition][index]?.map(([ink, path, line, transform], i) => {
          const paint = ink === 'fill' ? '#fff' : '#000';
          return line ? (
            <path key={i} d={path} transform={transform} fill="none" stroke={paint} strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <path key={i} d={path} transform={transform} fill={paint} />
          );
        })}
      </mask>
      <rect width={width} height={height} fill="currentColor" mask={`url(#${maskId})`} />
    </svg>
  );
}

/** A tile where cards of this deck are drawn, which carries the deck's picture. */
export function deckTile(edition: EditionId, deck: DeckId): number {
  return EDITIONS[edition].board.find((tile) => tile.kind === 'card' && tile.deck === deck)!.index;
}
