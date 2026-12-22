import {
  actingPlayerId,
  getPlayer,
  type PublicGameState,
  type RoomState,
  type TradeOffer,
} from '@lanternport/shared';
import { ArrowLeftRight, Building2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Board } from '../board/Board.tsx';
import { Dice } from '../board/Dice.tsx';
import { viewStore } from '../lib/playback.ts';
import { useStore } from '../lib/store.ts';
import { ActionPanel } from '../panels/ActionPanel.tsx';
import { AuctionPanel } from '../panels/AuctionPanel.tsx';
import { CardReveal } from '../panels/CardReveal.tsx';
import { Feed } from '../panels/Feed.tsx';
import { ManageDrawer } from '../panels/ManageDrawer.tsx';
import { PlayerList } from '../panels/PlayerList.tsx';
import { TileModal } from '../panels/TileModal.tsx';
import { Toolbar } from '../panels/Toolbar.tsx';
import { TradeModal } from '../panels/TradeModal.tsx';
import { TradeOffers } from '../panels/TradeOffers.tsx';
import { Button } from '../ui/Button.tsx';
import { VersionTag } from '../ui/VersionTag.tsx';
import { GameOver } from './GameOver.tsx';
import { useT } from '../lib/language.ts';

type Dialog =
  | { type: 'tile'; index: number }
  | { type: 'manage' }
  | { type: 'trade'; counterTo: TradeOffer | null };

interface Props {
  game: PublicGameState;
  room: RoomState;
  playerId: string;
}

export function GameScreen({ game, room, playerId }: Props) {
  const t = useT();
  const { positions, dice, rollCount, shaking, busy, card } = useStore(viewStore, (state) => state);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const openTile = useCallback((index: number) => setDialog({ type: 'tile', index }), []);
  const openManage = () => setDialog({ type: 'manage' });

  const me = getPlayer(game, playerId);
  const actingId = actingPlayerId(game);
  const isPlaying = !me.bankrupt && game.status === 'active';

  return (
    <main className="mx-auto flex max-w-[1800px] flex-col gap-3 p-2 lg:h-dvh lg:flex-row lg:justify-center lg:gap-4 lg:p-3">
      <div className="mx-auto w-full max-w-[calc(100dvh-1rem)] shrink-0 lg:mx-0 lg:w-[min(calc(100dvh-1.5rem),calc(100vw-22rem))] lg:self-center">
        <Board game={game} positions={positions} actingId={actingId} onOpenTile={openTile}>
          <div className="relative flex size-full flex-col items-center gap-[2cqw] px-[2cqw] pt-[3cqw] [--die:clamp(30px,8cqw,76px)]">
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[3cqw] self-stretch">
              {game.auction && !busy ? (
                <AuctionPanel game={game} auction={game.auction} playerId={playerId} onOpenTile={openTile} />
              ) : (
                <>
                  <Dice roll={dice} rollCount={rollCount} shaking={shaking} />
                  <ActionPanel
                    // A new step starts fresh, with nothing pending from the last one.
                    key={`${game.turn.number}-${game.turn.phase.type}-${game.rollCount}`}
                    game={game}
                    playerId={playerId}
                    busy={busy}
                    onManage={openManage}
                    onOpenTile={openTile}
                  />
                </>
              )}
            </div>
            <Feed game={game} className="hidden h-[30%] w-full max-w-lg shrink-0 rounded-t-xl bg-well px-4 py-2 @2xl:block" />
          </div>
          <CardReveal card={card} game={game} />
        </Board>
      </div>

      <aside className="glass flex min-h-0 flex-col gap-3 rounded-2xl p-3 lg:w-84 lg:min-w-0 lg:shrink">
        <Toolbar code={room.code} canLeaveFreely={!isPlaying} />
        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:overflow-y-auto lg:p-0.5">
          <TradeOffers game={game} playerId={playerId} onCounter={(counterTo) => setDialog({ type: 'trade', counterTo })} />
          <PlayerList
            game={game}
            playerId={playerId}
            actingId={actingId}
            isHost={room.hostId === playerId}
            onOpenTile={openTile}
          />
          <Feed game={game} className="max-h-48 rounded-xl bg-black/20 px-3 py-2 lg:hidden" />
        </div>
        {isPlaying ? (
          <div className="sticky bottom-0 grid grid-cols-2 gap-2 max-lg:-mx-3 max-lg:-mb-3 max-lg:rounded-b-2xl max-lg:bg-night max-lg:p-3">
            <Button onClick={openManage}>
              <Building2 size={18} aria-hidden />
              {t('properties')}
            </Button>
            <Button onClick={() => setDialog({ type: 'trade', counterTo: null })}>
              <ArrowLeftRight size={18} aria-hidden />
              {t('trade')}
            </Button>
          </div>
        ) : (
          me.bankrupt &&
          game.status === 'active' && (
            <p className="rounded-xl bg-black/30 p-3 text-center">
              {t('spectating')}
            </p>
          )
        )}
        <VersionTag className="text-center text-xs!" />
      </aside>

      {dialog?.type === 'tile' && <TileModal index={dialog.index} game={game} onClose={close} />}
      {dialog?.type === 'manage' && isPlaying && <ManageDrawer game={game} playerId={playerId} onClose={close} />}
      {dialog?.type === 'trade' && isPlaying && (
        <TradeModal game={game} playerId={playerId} counterTo={dialog.counterTo} onClose={close} />
      )}
      {game.status === 'finished' && !busy && (
        <GameOver game={game} playerId={playerId} isHost={room.hostId === playerId} />
      )}
    </main>
  );
}
