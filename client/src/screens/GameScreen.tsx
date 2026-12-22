import {
  actingPlayerId,
  getPlayer,
  type PublicGameState,
  type RoomState,
  type TradeOffer,
} from '@lanternport/shared';
import { ArrowLeftRight, Building2, MessageCircle } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Board } from '../board/Board.tsx';
import { Dice } from '../board/Dice.tsx';
import { clientStore } from '../lib/client.ts';
import { viewStore } from '../lib/playback.ts';
import { useStore } from '../lib/store.ts';
import { ActionPanel } from '../panels/ActionPanel.tsx';
import { AuctionPanel } from '../panels/AuctionPanel.tsx';
import { CardReveal } from '../panels/CardReveal.tsx';
import { ChatPanel } from '../panels/ChatPanel.tsx';
import { LandBar } from '../panels/LandBar.tsx';
import { ManageDrawer } from '../panels/ManageDrawer.tsx';
import { PlayerList } from '../panels/PlayerList.tsx';
import { TileModal } from '../panels/TileModal.tsx';
import { Toolbar } from '../panels/Toolbar.tsx';
import { TradeModal } from '../panels/TradeModal.tsx';
import { TradeOffers } from '../panels/TradeOffers.tsx';
import { Button } from '../ui/Button.tsx';
import { Modal } from '../ui/Modal.tsx';
import { VersionTag } from '../ui/VersionTag.tsx';
import { GameOver } from './GameOver.tsx';
import { useT } from '../lib/language.ts';

type Dialog =
  | { type: 'tile'; index: number }
  | { type: 'manage' }
  | { type: 'chat' }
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
  const chat = useStore(clientStore, (state) => state.chat);
  // Small screens open the chat on request, so count what came in since.
  const newestId = chat.at(-1)?.id ?? 0;
  const [seenId, setSeenId] = useState(newestId);
  const unread = chat.filter((message) => message.id > seenId && message.playerId !== playerId).length;
  const close = () => {
    if (dialog?.type === 'chat') setSeenId(newestId);
    setDialog(null);
  };
  const openTile = useCallback((index: number) => setDialog({ type: 'tile', index }), []);
  const openManage = () => setDialog({ type: 'manage' });

  const me = getPlayer(game, playerId);
  const actingId = actingPlayerId(game);
  const landInPlay = game.auction?.tileIndex ?? positions[actingId ?? playerId] ?? me.position;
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
            <div aria-hidden className="hidden h-[26%] shrink-0 @2xl:block" />
          </div>
          <CardReveal card={card} game={game} />
        </Board>
      </div>
      <LandBar game={game} index={landInPlay} onOpen={openTile} />

      <aside className="glass flex min-h-0 flex-col gap-3 rounded-2xl p-3 lg:min-w-0 lg:max-w-md lg:flex-1">
        <Toolbar code={room.code} canLeaveFreely={!isPlaying} />
        <div className="flex min-h-0 flex-col gap-3 lg:overflow-y-auto lg:p-0.5">
          <TradeOffers game={game} playerId={playerId} onCounter={(counterTo) => setDialog({ type: 'trade', counterTo })} />
          <PlayerList
            game={game}
            playerId={playerId}
            actingId={actingId}
            isHost={room.hostId === playerId}
            onOpenTile={openTile}
          />
        </div>
        <ChatPanel game={game} playerId={playerId} className="h-80 lg:h-auto lg:min-h-56 lg:flex-1" />
        {isPlaying ? (
          <div className="sticky bottom-0 z-10 grid grid-cols-[1fr_1fr_auto] gap-2 lg:grid-cols-2 max-lg:-mx-3 max-lg:-mb-3 max-lg:rounded-b-2xl max-lg:bg-night max-lg:p-3">
            <Button onClick={openManage}>
              <Building2 size={18} aria-hidden />
              {t('properties')}
            </Button>
            <Button onClick={() => setDialog({ type: 'trade', counterTo: null })}>
              <ArrowLeftRight size={18} aria-hidden />
              {t('trade')}
            </Button>
            <Button
              aria-label={unread ? `${t('chat')}, ${t('chatUnread', { count: unread })}` : t('chat')}
              onClick={() => setDialog({ type: 'chat' })}
              className="relative lg:hidden"
            >
              <MessageCircle size={20} aria-hidden />
              {unread > 0 && (
                <span aria-hidden className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-lamp px-1 text-xs font-bold text-ink">
                  {unread}
                </span>
              )}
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
      {dialog?.type === 'chat' && (
        <Modal title={t('chat')} variant="drawer" onClose={close}>
          <ChatPanel game={game} playerId={playerId} className="h-full" />
        </Modal>
      )}
      {dialog?.type === 'trade' && isPlaying && (
        <TradeModal game={game} playerId={playerId} counterTo={dialog.counterTo} onClose={close} />
      )}
      {game.status === 'finished' && !busy && (
        <GameOver game={game} playerId={playerId} isHost={room.hostId === playerId} />
      )}
    </main>
  );
}
