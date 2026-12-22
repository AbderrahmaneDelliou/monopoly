import { EDITIONS, type DeckId, type EditionId } from '@lanternport/shared';
import { CITY_PICTURES } from './city.ts';
import { HARBOUR_PICTURES } from './harbour.ts';
import { PAINT, PICTURE_SIZE, type Shape } from './shapes.ts';

const PICTURES: Record<EditionId, Record<number, readonly Shape[]>> = {
  harbour: HARBOUR_PICTURES,
  city: CITY_PICTURES,
};

interface Props {
  edition: EditionId;
  /** The place to show, by board index. */
  index: number;
  className?: string;
}

/** The drawing that belongs to a place. Only decoration: the name is always written next to it. */
export function Picture({ edition, index, className = '' }: Props) {
  return (
    <svg aria-hidden viewBox={`0 0 ${PICTURE_SIZE.width} ${PICTURE_SIZE.height}`} className={className}>
      {PICTURES[edition][index]?.map(([paint, path, line], i) =>
        line ? (
          <path key={i} d={path} fill="none" stroke={PAINT[paint]} strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path key={i} d={path} fill={PAINT[paint]} />
        ),
      )}
    </svg>
  );
}

/** A tile where cards of this deck are drawn, which carries the deck's picture. */
export function deckTile(edition: EditionId, deck: DeckId): number {
  return EDITIONS[edition].board.find((tile) => tile.kind === 'card' && tile.deck === deck)!.index;
}
