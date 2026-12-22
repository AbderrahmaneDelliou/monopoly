import { EMOTES, type HouseRules, type Watcher } from '@lanternport/shared';
import { Check, Eye, FileDown, Gauge, LogOut, Smile, Vibrate, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { leaveRoom, saveLog, sendEmote, toast } from '../lib/client.ts';
import { soundStore, toggleMute } from '../lib/sound.ts';
import { SPEED_NAME, nextSpeed, speedStore } from '../lib/speed.ts';
import { useStore } from '../lib/store.ts';
import { canVibrate, toggleVibration, turnAlertStore } from '../lib/turnAlert.ts';
import { RulesButton } from './RulesModal.tsx';
import { Button } from '../ui/Button.tsx';
import { LanguagePicker } from '../ui/LanguagePicker.tsx';
import { Modal } from '../ui/Modal.tsx';
import { Popover } from '../ui/Popover.tsx';
import { WatcherList } from '../ui/WatcherList.tsx';
import { EMOTE_CHAR } from '../ui/theme.ts';
import { useT } from '../lib/language.ts';

const ICON_BUTTON =
  'grid h-10 w-7.5 cursor-pointer place-items-center rounded-lg text-mist transition hover:bg-white/10 hover:text-paper';

interface Props {
  code: string;
  rules: HouseRules;
  watchers: Watcher[];
  isHost: boolean;
  /** False for someone who only watches. */
  hasSeat: boolean;
  canLeaveFreely: boolean;
}

export function Toolbar({ code, rules, watchers, isHost, hasSeat, canLeaveFreely }: Props) {
  const t = useT();
  const speed = useStore(speedStore, (state) => state.speed);
  const speedLabel = t('speed', { speed: { key: SPEED_NAME[speed] } });
  const [confirming, setConfirming] = useState(false);
  const [showsWatchers, setShowsWatchers] = useState(false);
  const watching = t('watchers', { count: watchers.length });

  return (
    <div className="flex flex-wrap items-center justify-between">
      <p className="flex items-center gap-1.5 font-display font-bold">
        <span className="tracking-wider text-lamp" aria-label={`${t('room')} ${code}`}>{code}</span>
        {watchers.length > 0 && (
          <button
            type="button"
            aria-label={watching}
            title={watching}
            onClick={() => setShowsWatchers(true)}
            className="flex h-10 cursor-pointer items-center gap-1 rounded-lg px-1 text-sm text-mist tabular-nums hover:bg-white/10 hover:text-paper"
          >
            <Eye size={16} aria-hidden /> {watchers.length}
          </button>
        )}
      </p>
      <div className="flex">
        <LanguagePicker short />
        {hasSeat && <EmoteMenu />}
        <button
          type="button"
          onClick={() => toast({ key: 'speed', params: { speed: { key: SPEED_NAME[nextSpeed()] } } })}
          aria-label={speedLabel}
          title={speedLabel}
          className={ICON_BUTTON}
        >
          <Gauge size={20} />
        </button>
        <AlertButton />
        <RulesButton rules={rules} className={ICON_BUTTON} />
        <button type="button" onClick={saveLog} aria-label={t('saveLog')} title={t('saveLog')} className={ICON_BUTTON}>
          <FileDown size={20} />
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
      {showsWatchers && watchers.length > 0 && (
        <Modal title={watching} onClose={() => setShowsWatchers(false)}>
          <WatcherList watchers={watchers} isHost={isHost} />
        </Modal>
      )}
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

/** One press mutes. On a phone that can vibrate it opens a small menu with both choices. */
function AlertButton() {
  const t = useT();
  const muted = useStore(soundStore, (state) => state.muted);
  const vibration = useStore(turnAlertStore, (state) => state.vibration);
  const icon = muted ? canVibrate && vibration ? <Vibrate size={20} /> : <VolumeX size={20} /> : <Volume2 size={20} />;

  if (!canVibrate) {
    return (
      <button type="button" onClick={toggleMute} aria-pressed={muted} aria-label={t('mute')} title={t('mute')} className={ICON_BUTTON}>
        {icon}
      </button>
    );
  }
  const choices = [
    { label: t('sound'), on: !muted, toggle: toggleMute },
    { label: t('vibration'), on: vibration, toggle: toggleVibration },
  ];
  return (
    <Popover label={t('alerts')} button={icon} buttonClassName={ICON_BUTTON} panelClassName="w-44">
      {() =>
        choices.map(({ label, on, toggle }) => (
          <button
            key={label}
            type="button"
            role="switch"
            aria-checked={on}
            onClick={toggle}
            className="flex h-11 w-full cursor-pointer items-center justify-between rounded-lg px-3 text-start hover:bg-white/10"
          >
            {label}
            {on && <Check size={18} aria-hidden className="text-lamp" />}
          </button>
        ))
      }
    </Popover>
  );
}

function EmoteMenu() {
  const t = useT();
  return (
    <Popover label={t('react')} button={<Smile size={20} />} buttonClassName={ICON_BUTTON} panelClassName="grid w-68 max-w-[80vw] grid-cols-6 gap-0.5">
      {(close) =>
        EMOTES.map((emote) => (
          <button
            key={emote}
            type="button"
            aria-label={t.emote(emote)}
            title={t.emote(emote)}
            onClick={() => {
              sendEmote(emote);
              close();
            }}
            className="grid aspect-square cursor-pointer place-items-center rounded-lg text-2xl hover:bg-white/10"
          >
            {EMOTE_CHAR[emote]}
          </button>
        ))
      }
    </Popover>
  );
}
