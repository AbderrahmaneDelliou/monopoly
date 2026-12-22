import {
  AUCTION_MIN_INCREMENT,
  getPlayer,
  getTile,
  isOwnable,
  type AuctionState,
  type PublicGameState,
} from '@lanternport/shared';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { Picture } from '../art/Picture.tsx';
import { tileColor } from '../board/tiles.ts';
import { act } from '../lib/client.ts';
import { Button } from '../ui/Button.tsx';
import { TokenDisc } from '../ui/TokenDisc.tsx';
import { Countdown } from './Countdown.tsx';
import { useT } from '../lib/language.ts';

const RAISES = [AUCTION_MIN_INCREMENT, 10, 50, 100];

interface Props {
  game: PublicGameState;
  auction: AuctionState;
  playerId: string;
  onOpenTile: (index: number) => void;
}

export function AuctionPanel({ game, auction, playerId, onOpenTile }: Props) {
  const t = useT();
  const [pending, setPending] = useState(false);
  const tile = getTile(game, auction.tileIndex);
  if (!isOwnable(tile)) return null;
  const player = getPlayer(game, playerId);
  const leader = auction.highestBidderId ? getPlayer(game, auction.highestBidderId) : null;
  const isLeading = leader?.id === playerId;
  const isBidding = auction.activeBidderIds.includes(playerId);

  const send = async (action: Parameters<typeof act>[0]) => {
    setPending(true);
    await act(action);
    setPending(false);
  };

  return (
    <motion.section
      aria-label={t('auction')}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      className="on-table w-full max-w-md overflow-hidden rounded-xl bg-paper text-ink shadow-[0_16px_40px_rgb(0_0_0/0.5)]"
    >
      <button
        type="button"
        onClick={() => onOpenTile(tile.index)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-2 text-start"
        style={{ backgroundColor: tileColor(tile) }}
      >
        <Picture edition={game.rules.edition} index={tile.index} className="h-11 shrink-0 rounded-md bg-white/85 p-0.5" />
        <span className="flex-1 font-display text-lg leading-tight font-extrabold">{t.tile(tile.index)}</span>
        <span className="text-sm font-semibold whitespace-nowrap">
          {t('worth', { amount: { money: tile.price } })}
        </span>
      </button>
      <div className="space-y-3 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5" aria-live="polite">
            {leader && <TokenDisc color={leader.color} token={leader.token} className="size-9" />}
            <div className="min-w-0 leading-tight">
              <p className="font-display text-2xl font-extrabold tabular-nums">
                {leader ? t.money(auction.highestBid) : t('noBids')}
              </p>
              {leader && <p className="truncate text-sm">{isLeading ? t('youLead') : t('playerLeads', { player: leader.name })}</p>}
            </div>
          </div>
          <Countdown deadline={auction.endsAt} />
        </div>
        {isBidding ? (
          <div className="grid grid-cols-5 gap-1.5 max-sm:gap-1">
            {RAISES.map((raise) => {
              const amount = auction.highestBid + raise;
              return (
                <Button
                  key={raise}
                  tone="primary"
                  className="px-0.5! max-sm:text-xs"
                  disabled={pending || isLeading || amount > player.cash}
                  onClick={() => send({ type: 'bid', amount })}
                >
                  {t.money(amount)}
                </Button>
              );
            })}
            <Button
              className="bg-ink/12! px-0.5! text-ink! max-sm:text-xs"
              disabled={pending || isLeading}
              onClick={() => send({ type: 'passAuction' })}
            >
              {t('pass')}
            </Button>
          </div>
        ) : (
          <p className="py-2 text-sm">{player.bankrupt ? t('watchingAuction') : t('youPassed')}</p>
        )}
      </div>
    </motion.section>
  );
}
