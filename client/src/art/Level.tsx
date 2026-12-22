import { HOTEL_LEVEL, type EditionId } from '@lanternport/shared';
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { Hotel, House } from './Building.tsx';

/** How an edition shows what has been built: small buildings, or one star per step up to five. */
const HAS_STARS: Record<EditionId, boolean> = { harbour: false, city: false, valley: true, bridges: true };

export const hasStars = (edition: EditionId) => HAS_STARS[edition];

export function Star({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className}>
      <path
        d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.2L12 18l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z"
        fill="#fff6d6"
        stroke="#1c2536"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface Props {
  edition: EditionId;
  /** 1 to 4 houses, or `HOTEL_LEVEL`. */
  buildings: number;
}

/** What stands on a land, on its strip on the board. A new step pops up. */
export function BoardLevel({ edition, buildings }: Props) {
  const isHotel = buildings === HOTEL_LEVEL;
  if (HAS_STARS[edition]) {
    return (
      <>
        <span className="contents @max-2xl:hidden">
          {Array.from({ length: buildings }, (_, i) => (
            <Pop key={i}><Star className="size-[max(8px,1.5cqmin)]" /></Pop>
          ))}
        </span>
        {/* Five stars do not fit on a phone's narrow strip. */}
        <span className="flex items-center text-[8px] leading-none font-extrabold text-ink @2xl:hidden">
          {buildings}
          <Star className="size-[8px]" />
        </span>
      </>
    );
  }
  return Array.from({ length: isHotel ? 1 : buildings }, (_, i) => (
    // The key changes with the kind, so that a new hotel pops up too.
    <Pop key={`${isHotel}${i}`}>
      {isHotel ? <Hotel className="size-[max(11px,2.7cqmin)]" /> : <House className="size-[max(7px,1.8cqmin)]" />}
    </Pop>
  ));
}

function Pop({ children }: { children: ReactNode }) {
  return (
    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }}>
      {children}
    </motion.span>
  );
}

/** The same in a single symbol, for the small land chips in lists. */
export function ChipLevel({ edition, buildings }: Props) {
  if (buildings === 0) return null;
  if (HAS_STARS[edition]) {
    return (
      <>
        {buildings}
        <Star className="h-[70%]" />
      </>
    );
  }
  if (buildings === HOTEL_LEVEL) return <Hotel className="h-[85%]" />;
  return (
    <>
      {buildings}
      <House className="h-[70%]" />
    </>
  );
}
