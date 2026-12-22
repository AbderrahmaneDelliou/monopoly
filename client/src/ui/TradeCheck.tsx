import { sideValue, tradeLoser, type PublicGameState, type TradeOffer } from '@lanternport/shared';
import { TriangleAlert } from 'lucide-react';
import { useT } from '../lib/language.ts';

type Sides = Pick<TradeOffer, 'fromId' | 'toId' | 'give' | 'receive'>;

/** What each side of a trade is worth, as one of the two sees it, and a warning when it is far from even. */
export function TradeCheck({ game, trade, playerId, className = '' }: { game: PublicGameState; trade: Sides; playerId: string; className?: string }) {
  const t = useT();
  const isSender = trade.fromId === playerId;
  const given = sideValue(game, isSender ? trade.give : trade.receive);
  const gained = sideValue(game, isSender ? trade.receive : trade.give);
  const loserId = tradeLoser(game, trade);
  const loser = game.players.find(({ id }) => id === loserId);
  return (
    <div className={`text-sm ${className}`}>
      <p className="tabular-nums opacity-75">{t('tradeValues', { given: { money: given }, gained: { money: gained } })}</p>
      {loser && (
        <p role="alert" className="mt-1.5 flex items-start gap-2 rounded-lg bg-alarm px-2.5 py-1.5 font-semibold text-[#17211f]">
          <TriangleAlert size={18} aria-hidden className="mt-px shrink-0" />
          {loser.id === playerId ? t('tradeBadForYou') : t('tradeBadForOther', { player: loser.name })}
        </p>
      )}
    </div>
  );
}
