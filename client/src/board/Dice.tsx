import type { DiceRoll } from '@lanternport/shared';
import { useT } from '../lib/language.ts';

/** Which of the nine cells of a face have a pip. */
const PIPS: Record<number, number[]> = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

/** Where each face sits on the cube, and the turn that brings it to the front. */
const FACES = [
  { value: 1, place: '', turn: [0, 0] },
  { value: 2, place: 'rotateY(90deg)', turn: [0, -90] },
  { value: 3, place: 'rotateX(90deg)', turn: [-90, 0] },
  { value: 4, place: 'rotateX(-90deg)', turn: [90, 0] },
  { value: 5, place: 'rotateY(-90deg)', turn: [0, 90] },
  { value: 6, place: 'rotateY(180deg)', turn: [0, 180] },
] as const;

function Die({ value, spins }: { value: number; spins: number }) {
  const [x, y] = FACES[value - 1]!.turn;
  return (
    <div className="die">
      <div
        className="die-cube"
        style={{ transform: `rotateX(${x + spins * 720}deg) rotateY(${y + spins * 360}deg)` }}
      >
        {FACES.map((face) => (
          <div
            key={face.value}
            className="die-face"
            style={{ transform: `${face.place} translateZ(calc(var(--die) / 2))` }}
          >
            {Array.from({ length: 9 }, (_, cell) => (
              <span
                key={cell}
                className={PIPS[face.value]!.includes(cell + 1) ? 'm-[12%] rounded-full bg-ink' : ''}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Dice({ roll, rollCount, shaking }: { roll: DiceRoll; rollCount: number; shaking: boolean }) {
  const t = useT();
  return (
    <div role="img" aria-label={t('dice', { first: roll[0], second: roll[1] })} className={`on-table flex gap-[calc(var(--die)*0.4)] ${shaking ? 'dice-shaking' : ''}`}>
      <Die value={roll[0]} spins={rollCount} />
      <Die value={roll[1]} spins={-rollCount} />
    </div>
  );
}
