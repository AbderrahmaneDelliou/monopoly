import { Crown } from 'lucide-react';
import { clientStore } from '../lib/client.ts';
import { useT } from '../lib/language.ts';
import { useStore } from '../lib/store.ts';

/** Crowns for games won, and games lost. Nothing until a player has finished a game. */
export function StandingBadge({ playerId, className = '' }: { playerId: string; className?: string }) {
  const t = useT();
  const player = useStore(clientStore, (state) => state.room?.players.find(({ id }) => id === playerId));
  if (!player || player.wins + player.losses === 0) return null;
  const label = `${t('crowns', { count: player.wins })}, ${t('losses', { count: player.losses })}`;
  return (
    <span role="img" aria-label={label} title={label} className={`inline-flex shrink-0 items-center gap-1 text-sm font-semibold tabular-nums ${className}`}>
      <span className="flex items-center gap-0.5 text-lamp">
        <Crown size={14} fill="currentColor" aria-hidden /> {player.wins}
      </span>
      <span className="font-medium opacity-70">/ {player.losses}</span>
    </span>
  );
}
