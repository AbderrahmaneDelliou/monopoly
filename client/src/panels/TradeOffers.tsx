import {
  getPlayer,
  isEmptySide,
  takeoverInterest,
  type PublicGameState,
  type TradeOffer,
  type TradeSide,
  type Translator,
} from '@lanternport/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { act } from '../lib/client.ts';
import { Button } from '../ui/Button.tsx';
import { TokenDisc } from '../ui/TokenDisc.tsx';
import { useT } from '../lib/language.ts';

interface Props {
  game: PublicGameState;
  playerId: string;
  onCounter: (trade: TradeOffer) => void;
}

/** Open offers to and from this player. */
export function TradeOffers({ game, playerId, onCounter }: Props) {
  const mine = game.trades.filter(({ fromId, toId }) => fromId === playerId || toId === playerId);
  return (
    <AnimatePresence initial={false}>
      {mine.map((trade) => (
        <motion.div
          key={trade.id}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="shrink-0 overflow-hidden"
        >
          <OfferCard game={game} trade={trade} playerId={playerId} incoming={trade.toId === playerId} onCounter={onCounter} />
        </motion.div>
      ))}
    </AnimatePresence>
  );
}

function describe(side: TradeSide, t: Translator): string {
  if (isEmptySide(side)) return t('nothing');
  return [
    side.cash > 0 && t.money(side.cash),
    ...side.tiles.map(t.tile),
    side.releasePasses > 0 && t('releasePass'),
  ]
    .filter(Boolean)
    .join(t.dir === 'rtl' ? '، ' : ', ');
}

interface CardProps {
  game: PublicGameState;
  trade: TradeOffer;
  playerId: string;
  incoming: boolean;
  onCounter: (trade: TradeOffer) => void;
}

function OfferCard({ game, trade, playerId, incoming, onCounter }: CardProps) {
  const t = useT();
  const [pending, setPending] = useState(false);
  const other = getPlayer(game, incoming ? trade.fromId : trade.toId);
  const send = async (type: 'acceptTrade' | 'declineTrade' | 'cancelTrade') => {
    setPending(true);
    await act({ type, tradeId: trade.id });
    setPending(false);
  };

  return (
    <section aria-label={t('tradeWith', { player: other.name })} className="rounded-xl bg-paper p-3 text-ink">
      <h3 className="flex items-center gap-2 font-semibold">
        <TokenDisc color={other.color} token={other.token} className="size-7" />
        {t(!incoming ? 'waitingAnswer' : trade.isCounter ? 'madeCounter' : 'offersTrade', { player: other.name })}
      </h3>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[0.95rem] leading-snug">
        <dt className="text-ink/65">{t('youGet')}</dt>
        <dd className="font-semibold">{describe(incoming ? trade.give : trade.receive, t)}</dd>
        <dt className="text-ink/65">{t('youGive')}</dt>
        <dd className="font-semibold">{describe(incoming ? trade.receive : trade.give, t)}</dd>
      </dl>
      {[
        { player: getPlayer(game, playerId), tiles: incoming ? trade.give.tiles : trade.receive.tiles },
        { player: other, tiles: incoming ? trade.receive.tiles : trade.give.tiles },
      ].map(({ player, tiles }) => {
        const amount = takeoverInterest(game, tiles);
        return (
          amount > 0 && (
            <p key={player.id} className="mt-1.5 text-sm text-ink/75">
              {t('tradeInterest', { player: player.name, amount: { money: amount } })}
            </p>
          )
        );
      })}
      <div className="mt-2.5 flex gap-1.5">
        {incoming ? (
          <>
            <Button size="sm" tone="primary" disabled={pending || game.auction !== null} onClick={() => send('acceptTrade')}>
              {t('accept')}
            </Button>
            <Button size="sm" className="bg-ink/12! text-ink!" disabled={pending} onClick={() => onCounter(trade)}>
              {t('counter')}
            </Button>
            <Button size="sm" className="bg-ink/12! text-ink!" disabled={pending} onClick={() => send('declineTrade')}>
              {t('decline')}
            </Button>
          </>
        ) : (
          <Button size="sm" className="bg-ink/12! text-ink!" disabled={pending} onClick={() => send('cancelTrade')}>
            {t('withdraw')}
          </Button>
        )}
      </div>
    </section>
  );
}
