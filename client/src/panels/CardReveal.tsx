import { LOCKUP_INDEX, findCard, type DrawnCard, type PublicGameState } from '@lanternport/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { Picture, deckTile } from '../art/Picture.tsx';
import { dismissCard } from '../lib/playback.ts';
import { useT } from '../lib/language.ts';
import { Button } from '../ui/Button.tsx';

const SHOW_MS = 5000;

/** A card that sends you somewhere shows that place. The others show their deck. */
function cardPicture({ cardId, deck }: DrawnCard, { rules }: PublicGameState): number {
  const effect = findCard(cardId)?.effect;
  if (effect?.type === 'moveTo') return effect.tileIndex;
  return effect?.type === 'goToLockup' ? LOCKUP_INDEX : deckTile(rules.edition, deck);
}

/** The card someone just drew, on top of the middle of the board. It goes by itself, or at once with the button. */
export function CardReveal({ card, game }: { card: DrawnCard | null; game: PublicGameState }) {
  const t = useT();
  useEffect(() => {
    if (!card) return;
    const timer = setTimeout(dismissCard, SHOW_MS);
    return () => clearTimeout(timer);
  }, [card]);

  const drawer = game.players.find((player) => player.id === card?.playerId);

  return (
    <AnimatePresence>
      {card && (
        <motion.div
          key={card.id}
          role="status"
          initial={{ opacity: 0, rotateY: 90, y: 20 }}
          animate={{ opacity: 1, rotateY: 0, y: 0, rotate: -2 }}
          exit={{ opacity: 0, y: -30 }}
          transition={{ duration: 0.35 }}
          className="on-table absolute inset-0 z-10 m-auto h-fit w-[min(20rem,88%)] rounded-xl bg-paper p-4 text-start text-ink shadow-[0_18px_50px_rgb(0_0_0/0.6)]"
        >
          <Picture edition={game.rules.edition} index={cardPicture(card, game)} className="mb-3 h-20 w-full" />
          <span className="block text-sm font-semibold text-ink/70">
            {drawer && t('drawnBy', { deck: { deck: card.deck }, player: drawer.name })}
          </span>
          <span className="mt-2 block font-display text-xl leading-tight font-extrabold">{t.card(card.cardId).title}</span>
          <span className="mt-1 block leading-snug">{t.card(card.cardId).text}</span>
          <Button tone="primary" size="sm" className="mt-3 w-full" onClick={dismissCard}>
            {t('skip')}
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
