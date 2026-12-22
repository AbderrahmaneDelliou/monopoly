import {
  getPlayer,
  netWorth,
  type PublicGameState,
} from '@lanternport/shared';
import { motion } from 'framer-motion';
import { leaveRoom, rematch, saveLog } from '../lib/client.ts';
import { Scene } from '../art/Scene.tsx';
import { Button } from '../ui/Button.tsx';
import { StandingBadge } from '../ui/StandingBadge.tsx';
import { TokenDisc } from '../ui/TokenDisc.tsx';
import { useT } from '../lib/language.ts';

/** Left position in percent, delay in seconds, width in pixels. */
const LANTERNS = [
  [6, 0, 34], [17, 2.4, 22], [29, 1.1, 28], [42, 3.6, 20], [56, 0.6, 26],
  [68, 2.9, 36], [79, 1.7, 22], [91, 0.3, 30],
] as const;

interface Props {
  game: PublicGameState;
  playerId: string | null;
  isHost: boolean;
}

export function GameOver({ game, playerId, isHost }: Props) {
  const t = useT();
  const winner = getPlayer(game, game.winnerId ?? game.players[0]!.id);
  const standings = [winner.id, ...game.eliminatedIds.toReversed()].map((id) => getPlayer(game, id));

  return (
    <div className="fixed inset-0 z-40 grid place-items-center overflow-hidden bg-night/85 p-4 backdrop-blur-sm">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <Scene edition={game.rules.edition} className="absolute inset-x-0 bottom-0 h-[38dvh] w-full" />
        {LANTERNS.map(([left, delay, width]) => (
          <span
            key={left}
            className="absolute -bottom-16 rounded-[45%_45%_30%_30%] bg-lamp shadow-[0_0_40px_12px_rgb(243_201_105/0.45)]"
            style={{
              left: `${left}%`,
              width,
              height: width * 1.3,
              animation: `float-up 9s linear ${delay}s infinite both`,
            }}
          />
        ))}
      </div>
      <motion.section
        role="dialog"
        aria-label={t('gameOverTitle')}
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass relative w-full max-w-md rounded-3xl p-6 text-center sm:p-8"
      >
        <TokenDisc color={winner.color} token={winner.token} className="mx-auto size-20" />
        <h1 className="mt-4 font-display text-4xl leading-tight font-extrabold text-balance">
          {winner.id === playerId ? t('youWin') : t('playerWins', { player: winner.name })}
        </h1>
        <p className="mt-1 text-mist">
          {t('finalWorth', { amount: { money: netWorth(game, winner.id) }, count: game.turn.number })}
        </p>
        <ol className="mt-6 space-y-1.5 text-start">
          {standings.map((player, place) => (
            <li key={player.id} className="flex items-center gap-3 rounded-lg bg-black/25 px-3 py-2">
              <span className="w-5 font-display text-lg font-bold tabular-nums">{place + 1}</span>
              <TokenDisc color={player.color} token={player.token} className="size-8" />
              <span className="min-w-0 flex-1 truncate font-semibold">{player.name}</span>
              <StandingBadge playerId={player.id} />
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button onClick={leaveRoom}>{t('leave')}</Button>
          <Button onClick={saveLog}>{t('saveLog')}</Button>
          {isHost ? (
            <Button tone="primary" onClick={rematch}>{t('playAgain')}</Button>
          ) : (
            <p className="self-center text-mist">{t('hostRestarts')}</p>
          )}
        </div>
      </motion.section>
    </div>
  );
}
