import { type DrawnCard, type PublicGameState } from '@lanternport/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { DECK_ICON } from '../board/tiles.ts';
import { dismissCard } from '../lib/playback.ts';
import { useT } from '../lib/language.ts';

const SHOW_MS = 5000;

/** The card someone just drew, on top of the middle of the board. Click it to put it away. */
export function CardReveal({ card, game }: { card: DrawnCard | null; game: PublicGameState }) {
  const t = useT();
  useEffect(() => {
    if (!card) return;
    const timer = setTimeout(dismissCard, SHOW_MS);
    return () => clearTimeout(timer);
  }, [card]);

  const drawer = game.players.find((player) => player.id === card?.playerId);
  const Icon = DECK_ICON[game.rules.edition][card?.deck ?? 'tide'];

  return (
    <AnimatePresence>
      {card && (
        <motion.button
          key={card.id}
          type="button"
          aria-live="polite"
          onClick={dismissCard}
          initial={{ opacity: 0, rotateY: 90, y: 20 }}
          animate={{ opacity: 1, rotateY: 0, y: 0, rotate: -2 }}
          exit={{ opacity: 0, y: -30 }}
          transition={{ duration: 0.35 }}
          className="on-table absolute inset-0 z-10 m-auto h-fit w-[min(20rem,88%)] cursor-pointer rounded-xl bg-paper p-4 text-start text-ink shadow-[0_18px_50px_rgb(0_0_0/0.6)]"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-felt-light">
            <Icon size={17} aria-hidden />
            {drawer && t('drawnBy', { deck: { deck: card.deck }, player: drawer.name })}
          </span>
          <span className="mt-2 block font-display text-xl leading-tight font-extrabold">{t.card(card.cardId).title}</span>
          <span className="mt-1 block leading-snug">{t.card(card.cardId).text}</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
