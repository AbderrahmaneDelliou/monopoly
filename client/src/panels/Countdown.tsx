import { Timer } from 'lucide-react';
import { useSecondsLeft } from '../lib/useSeconds.ts';
import { useT } from '../lib/language.ts';

export function Countdown({ deadline }: { deadline: number | null }) {
  const t = useT();
  const seconds = useSecondsLeft(deadline);
  if (seconds === null) return null;
  return (
    <span
      role="timer"
      aria-label={t('secondsLeft', { count: seconds })}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold tabular-nums ${seconds <= 5 ? 'bg-alarm text-ink' : 'bg-ink/70 text-paper'}`}
    >
      <Timer size={15} aria-hidden />
      {seconds}
    </span>
  );
}
