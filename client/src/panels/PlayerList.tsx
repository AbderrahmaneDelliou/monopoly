import {
  boardOf,
  isOwnable,
  netWorth,
  type EditionId,
  type OwnableTile,
  type Player,
  type PropertyState,
  type PublicGameState,
} from '@lanternport/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { KeyRound, Lock, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ChipLevel } from '../art/Level.tsx';
import { tileColor } from '../board/tiles.ts';
import { clientStore } from '../lib/client.ts';
import { spotlight, useSpotlit } from '../lib/spotlight.ts';
import { useStore } from '../lib/store.ts';
import { EMOTE_CHAR, PLAYER_HEX } from '../ui/theme.ts';
import { RemoveButton } from '../ui/RemoveButton.tsx';
import { StandingBadge } from '../ui/StandingBadge.tsx';
import { TokenDisc } from '../ui/TokenDisc.tsx';
import { useT } from '../lib/language.ts';

interface Props {
  game: PublicGameState;
  playerId: string | null;
  actingId: string | null;
  isHost: boolean;
  onOpenTile: (index: number) => void;
}

/** With more players than this, rows get tighter so that everyone fits. */
const ROOMY_LIMIT = 5;
/** With more than this, the second line has room for lands only. */
export const CROWDED_LIMIT = 7;

export function PlayerList({ game, playerId, actingId, isHost, onOpenTile }: Props) {
  const compact = game.players.length > ROOMY_LIMIT;
  const crowded = game.players.length > CROWDED_LIMIT;
  const seated = useStore(clientStore, (state) => state.room?.players);
  return (
    <ul className={compact ? 'space-y-1' : 'space-y-1.5'}>
      {game.players.map((player) => (
        <PlayerRow
          key={player.id}
          game={game}
          player={player}
          compact={compact}
          crowded={crowded}
          isMe={player.id === playerId}
          isActing={player.id === actingId}
          canRemove={isHost && player.id !== playerId && seated?.some(({ id }) => id === player.id) === true}
          onOpenTile={onOpenTile}
        />
      ))}
    </ul>
  );
}

interface RowProps {
  game: PublicGameState;
  player: Player;
  compact: boolean;
  crowded: boolean;
  isMe: boolean;
  isActing: boolean;
  canRemove: boolean;
  onOpenTile: (index: number) => void;
}

function PlayerRow({ game, player, compact, crowded, isMe, isActing, canRemove, onOpenTile }: RowProps) {
  const t = useT();
  const emote = useStore(clientStore, (state) => state.emotes.find((bubble) => bubble.playerId === player.id));
  const worth = t('netWorth', { amount: { money: netWorth(game, player.id) } });
  const owned = boardOf(game).filter(isOwnable).filter((tile) => game.properties[tile.index]?.ownerId === player.id);

  const chips = owned.length > 0 && (
    <div className={`flex flex-wrap gap-1 ${compact ? '' : 'mt-2'}`}>
      {owned.map((tile) => (
        <LandChip key={tile.index} edition={game.rules.edition} tile={tile} property={game.properties[tile.index]!} compact={compact} onOpen={onOpenTile} />
      ))}
    </div>
  );

  return (
    <li
      aria-current={isActing || undefined}
      className={`relative rounded-xl border-s-6 px-3 transition-colors ${crowded ? 'py-0.5' : compact ? 'py-1' : 'py-2.5'} ${isActing ? 'ring-2 ring-lamp' : ''} ${player.bankrupt ? 'opacity-45' : ''}`}
      style={{
        borderColor: PLAYER_HEX[player.color],
        backgroundColor: `color-mix(in srgb, ${PLAYER_HEX[player.color]} ${isActing ? 34 : 17}%, rgb(0 0 0 / 0.3))`,
      }}
    >
      <div title={crowded ? worth : undefined} className="flex items-center gap-3" {...spotlight(...owned.map((tile) => tile.index))}>
        <TokenDisc color={player.color} token={player.token} className={crowded ? 'size-6' : compact ? 'size-7' : 'size-9'} />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex items-center gap-1.5 font-semibold">
            <span className="truncate">{player.name}</span>
            {isMe && <span className="font-normal text-mist">{t('you')}</span>}
            <StandingBadge playerId={player.id} />
            {player.lockupTurns !== null && <Lock size={14} aria-label={t('waitLockup')} className="shrink-0 text-lamp" />}
            {player.releasePasses.length > 0 && (
              <KeyRound size={14} aria-label={t('hasReleasePass')} className="shrink-0 text-lamp" />
            )}
            {!player.connected && !player.bankrupt && (
              <WifiOff size={14} aria-label={t('away')} className="shrink-0 text-alarm" />
            )}
            {canRemove && (
              <RemoveButton id={player.id} name={player.name} isPlaying={!player.bankrupt && game.status === 'active'} size={15} className="p-0.5" />
            )}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 text-sm text-mist tabular-nums">
            {player.bankrupt ? t('outOfGame') : !crowded && worth}
            {compact && chips}
          </div>
        </div>
        {!player.bankrupt && <Cash amount={player.cash} />}
      </div>
      {!compact && chips}
      <AnimatePresence>
        {emote && (
          <motion.span
            key={emote.id}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            className="absolute -top-2 start-8 text-3xl leading-none"
          >
            {EMOTE_CHAR[emote.emote]}
          </motion.span>
        )}
      </AnimatePresence>
    </li>
  );
}

interface ChipProps {
  edition: EditionId;
  tile: OwnableTile;
  property: PropertyState;
  compact: boolean;
  onOpen: (index: number) => void;
}

/** One land somebody owns. It lights up together with its place on the board. */
function LandChip({ edition, tile, property: { mortgaged, buildings }, compact, onOpen }: ChipProps) {
  const t = useT();
  const spotlit = useSpotlit(tile.index);
  return (
    <button
      type="button"
      {...spotlight(tile.index)}
      title={t.tile(tile.index)}
      aria-label={mortgaged ? `${t.tile(tile.index)}, ${t('mortgaged')}` : t.tile(tile.index)}
      onClick={() => onOpen(tile.index)}
      className={`flex cursor-pointer items-center justify-center rounded text-[11px] font-bold text-ink transition-transform ${compact ? 'h-4 min-w-5' : 'h-6 min-w-8'} ${mortgaged ? 'opacity-35' : ''} ${spotlit ? 'scale-125 ring-2 ring-lamp' : ''}`}
      style={{ backgroundColor: tileColor(tile) }}
    >
      <ChipLevel edition={edition} buildings={buildings} />
    </button>
  );
}

/** Cash, with a short note of what was just gained or lost. */
function Cash({ amount }: { amount: number }) {
  const t = useT();
  const previous = useRef(amount);
  const [change, setChange] = useState<{ id: number; delta: number } | null>(null);

  useEffect(() => {
    const delta = amount - previous.current;
    previous.current = amount;
    if (delta === 0) return;
    setChange({ id: Date.now(), delta });
    const timer = setTimeout(() => setChange(null), 2200);
    return () => clearTimeout(timer);
  }, [amount]);

  return (
    <span className="relative font-display text-xl font-extrabold tabular-nums">
      {t.money(amount)}
      <AnimatePresence>
        {change && (
          <motion.span
            key={change.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`absolute top-full end-0 z-10 rounded bg-night px-1.5 text-sm whitespace-nowrap ${change.delta > 0 ? 'text-lamp' : 'text-alarm'}`}
          >
            {t.money(change.delta, { signed: true })}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
