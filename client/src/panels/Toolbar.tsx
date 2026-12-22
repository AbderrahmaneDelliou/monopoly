import { EMOTES } from '@lanternport/shared';
import { Gauge, LogOut, Smile, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { leaveRoom, sendEmote, toast } from '../lib/client.ts';
import { soundStore, toggleMute } from '../lib/sound.ts';
import { SPEED_NAME, nextSpeed, speedStore } from '../lib/speed.ts';
import { useStore } from '../lib/store.ts';
import { Button } from '../ui/Button.tsx';
import { LanguagePicker } from '../ui/LanguagePicker.tsx';
import { Modal } from '../ui/Modal.tsx';
import { EMOTE_CHAR } from '../ui/theme.ts';
import { useT } from '../lib/language.ts';

const ICON_BUTTON =
  'grid size-10 cursor-pointer place-items-center rounded-lg text-mist transition hover:bg-white/10 hover:text-paper';

export function Toolbar({ code, canLeaveFreely }: { code: string; canLeaveFreely: boolean }) {
  const t = useT();
  const muted = useStore(soundStore, (state) => state.muted);
  const speed = useStore(speedStore, (state) => state.speed);
  const speedLabel = t('speed', { speed: { key: SPEED_NAME[speed] } });
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex items-center justify-between">
      <p className="font-display text-lg font-bold">
        {t('room')} <span className="tracking-widest text-lamp">{code}</span>
      </p>
      <div className="flex">
        <LanguagePicker iconOnly />
        <EmoteMenu />
        <button
          type="button"
          onClick={() => toast({ key: 'speed', params: { speed: { key: SPEED_NAME[nextSpeed()] } } })}
          aria-label={speedLabel}
          title={speedLabel}
          className={ICON_BUTTON}
        >
          <Gauge size={20} />
        </button>
        <button type="button" onClick={toggleMute} aria-pressed={muted} aria-label={t('mute')} title={t('mute')} className={ICON_BUTTON}>
          {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
        <button
          type="button"
          onClick={() => (canLeaveFreely ? leaveRoom() : setConfirming(true))}
          aria-label={t('leaveGame')}
          title={t('leaveGame')}
          className={ICON_BUTTON}
        >
          <LogOut size={20} className="rtl:-scale-x-100" />
        </button>
      </div>
      {confirming && (
        <Modal title={t('leaveTitle')} onClose={() => setConfirming(false)}>
          <p>{t('leaveWarning')}</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button onClick={() => setConfirming(false)}>{t('stay')}</Button>
            <Button tone="danger" onClick={leaveRoom}>{t('leaveForGood')}</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function EmoteMenu() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !ref.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={t('react')} title={t('react')} className={ICON_BUTTON}>
        <Smile size={20} />
      </button>
      {open && (
        <div className="absolute top-full end-0 z-20 mt-1 grid w-52 grid-cols-4 gap-1 rounded-xl border border-white/15 bg-night p-2 shadow-xl">
          {EMOTES.map((emote) => (
            <button
              key={emote}
              type="button"
              aria-label={t.emote(emote)}
              onClick={() => {
                sendEmote(emote);
                setOpen(false);
              }}
              className="grid aspect-square cursor-pointer place-items-center rounded-lg text-2xl hover:bg-white/10"
            >
              {EMOTE_CHAR[emote]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
