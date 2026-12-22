import { MotionConfig } from 'framer-motion';
import { useEffect } from 'react';
import { clientStore } from './lib/client.ts';
import { viewStore } from './lib/playback.ts';
import { unlockAudio } from './lib/sound.ts';
import { useStore } from './lib/store.ts';
import { GameScreen } from './screens/GameScreen.tsx';
import { HomeScreen } from './screens/HomeScreen.tsx';
import { WaitingRoom } from './screens/WaitingRoom.tsx';
import { Button } from './ui/Button.tsx';
import { Modal } from './ui/Modal.tsx';
import { Toasts } from './ui/Toasts.tsx';
import { useT } from './lib/language.ts';

export function App() {
  const t = useT();
  const connection = useStore(clientStore, (state) => state.connection);
  const edition = useStore(clientStore, (state) => state.room?.rules.edition);

  // Each edition has its own colours. See index.css.
  useEffect(() => {
    document.documentElement.dataset.edition = edition ?? 'harbour';
  }, [edition]);

  useEffect(() => {
    document.addEventListener('pointerdown', unlockAudio);
    document.addEventListener('keydown', unlockAudio);
    return () => {
      document.removeEventListener('pointerdown', unlockAudio);
      document.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <Toasts />
      <Notice />
      {connection === 'offline' && (
        <p role="alert" className="fixed inset-x-0 bottom-0 z-50 bg-alarm py-2 text-center font-semibold text-ink">
          {t('connectionLost')}
        </p>
      )}
      {connection === 'outdated' ? <OutdatedNotice /> : <CurrentScreen />}
    </MotionConfig>
  );
}

/** Something that must not be missed, so it stays until it is closed. */
function Notice() {
  const t = useT();
  const notice = useStore(clientStore, (state) => state.notice);
  if (!notice) return null;
  const close = () => clientStore.set({ notice: null });
  return (
    <Modal title={t.message(notice)} onClose={close}>
      <div className="flex justify-end">
        <Button tone="primary" onClick={close}>{t('close')}</Button>
      </div>
    </Modal>
  );
}

function CurrentScreen() {
  const t = useT();
  const room = useStore(clientStore, (state) => state.room);
  const playerId = useStore(clientStore, (state) => state.playerId);
  const restoring = useStore(clientStore, (state) => state.restoring);
  const connection = useStore(clientStore, (state) => state.connection);
  const game = useStore(viewStore, (state) => state.game);

  if (room && game) return <GameScreen game={game} room={room} playerId={playerId} />;
  if (room) return <WaitingRoom room={room} playerId={playerId} />;
  if (restoring && connection !== 'offline') {
    // A free host may need up to a minute to wake up, so say what is going on.
    return (
      <p role="status" className="grid min-h-dvh place-items-center text-lg text-mist">
        {t('loading')}
      </p>
    );
  }
  return <HomeScreen />;
}

function OutdatedNotice() {
  const t = useT();
  return (
    <p className="grid min-h-dvh place-items-center p-6 text-center text-lg">
      {t('outdated')}
    </p>
  );
}
