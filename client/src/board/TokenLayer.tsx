import { LOCKUP_INDEX, type Player, type PlayerId } from '@lanternport/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { clientStore } from '../lib/client.ts';
import { HOP_MS, speedStore } from '../lib/speed.ts';
import { useStore } from '../lib/store.ts';
import { EMOTE_CHAR } from '../ui/theme.ts';
import { TokenDisc } from '../ui/TokenDisc.tsx';
import { tokenSpot } from './tiles.ts';

/** Spreads tokens that share a tile, in units of a token's width. */
function offsets(count: number, place: number): [number, number] {
  if (count === 1) return [0, 0];
  const columns = count > 9 ? 4 : count > 4 ? 3 : 2;
  const rows = Math.ceil(count / columns);
  return [(place % columns) - (columns - 1) / 2, Math.floor(place / columns) - (rows - 1) / 2];
}

interface Props {
  players: Player[];
  positions: Record<PlayerId, number>;
  actingId: PlayerId | null;
}

export function TokenLayer({ players, positions, actingId }: Props) {
  const emotes = useStore(clientStore, (state) => state.emotes);
  const speed = useStore(speedStore, (state) => state.speed);
  const present = players.filter((player) => !player.bankrupt);

  return (
    <div className="pointer-events-none absolute inset-0">
      {present.map((player) => {
        const position = positions[player.id] ?? player.position;
        const sharing = present.filter((other) => (positions[other.id] ?? other.position) === position);
        const [dx, dy] = offsets(sharing.length, sharing.indexOf(player));
        const { left, top } = tokenSpot(position);
        const emote = emotes.find((bubble) => bubble.playerId === player.id);
        const lockedUp = player.lockupTurns !== null && position === LOCKUP_INDEX;
        return (
          <motion.div
            key={player.id}
            initial={false}
            animate={{ left: `${left + dx * 2.9}%`, top: `${top + dy * 2.9}%` }}
            transition={{ duration: Math.min(0.3, (HOP_MS[speed] / 1000) * 0.7), ease: 'easeInOut' }}
            className="absolute"
            style={{ zIndex: player.id === actingId ? 2 : 1 }}
          >
            <motion.div
              key={position}
              initial={{ y: '-90%', scale: 1.15 }}
              animate={{ y: '-50%', scale: 1 }}
              transition={{ duration: Math.min(0.28, (HOP_MS[speed] / 1000) * 0.65), ease: 'easeIn' }}
              style={{ x: '-50%' }}
            >
              <TokenDisc
                color={player.color}
                token={player.token}
                className={`size-[max(20px,3.9cqmin)] ${player.id === actingId ? 'token-acting' : ''} ${lockedUp ? 'grayscale-50' : ''}`}
              />
            </motion.div>
            <AnimatePresence>
              {emote && (
                <motion.span
                  key={emote.id}
                  initial={{ opacity: 0, y: 0, x: '-50%', scale: 0.4 }}
                  animate={{ opacity: 1, y: '-150%', x: '-50%', scale: 1 }}
                  exit={{ opacity: 0, y: '-200%', x: '-50%' }}
                  className="absolute text-[max(24px,4.5cqmin)] leading-none"
                >
                  {EMOTE_CHAR[emote.emote]}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </div>
  );
}
