import { type PublicGameState } from '@lanternport/shared';
import { PLAYER_HEX } from '../ui/theme.ts';
import { useT } from '../lib/language.ts';

/** Latest first, so the newest line never needs scrolling. */
export function Feed({ game, className = '' }: { game: PublicGameState; className?: string }) {
  const t = useT();
  return (
    <ol aria-label={t('feed')} className={`overflow-y-auto text-sm leading-snug ${className}`}>
      {game.log.toReversed().map((entry) => {
        const player = game.players.find(({ id }) => id === entry.playerId);
        return (
          <li key={entry.id} className="flex gap-2 py-1 text-paper/75 first:font-semibold first:text-paper">
            <span
              aria-hidden
              className="mt-1.5 size-2 shrink-0 rounded-full"
              style={{ backgroundColor: player ? PLAYER_HEX[player.color] : 'var(--color-mist)' }}
            />
            {t.message(entry.message)}
          </li>
        );
      })}
    </ol>
  );
}
