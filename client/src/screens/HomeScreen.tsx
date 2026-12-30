import {
  EDITIONS,
  GAME_NAME,
  ROOM_CODE_LENGTH,
  type OwnableTile,
  type PlayerProfile,
} from '@lanternport/shared';
import { Eye } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { createRoom, invitedCode, joinRoom, resumeSeat, toast, watchRoom } from '../lib/client.ts';
import { saveProfile, savedProfile, savedSeats, type SavedSeat } from '../lib/session.ts';
import { Scene } from '../art/Scene.tsx';
import { RulesButton } from '../panels/RulesModal.tsx';
import { AppDownload } from '../ui/AppDownload.tsx';
import { Button } from '../ui/Button.tsx';
import { Deed } from '../ui/Deed.tsx';
import { LanguagePicker } from '../ui/LanguagePicker.tsx';
import { ProfilePicker } from '../ui/ProfilePicker.tsx';
import { VersionTag } from '../ui/VersionTag.tsx';
import { useT } from '../lib/language.ts';

const SHOWCASE = [
  { index: 19, className: '-rotate-12 left-0 top-10' },
  { index: 24, className: 'rotate-3 left-40 top-0' },
  { index: 32, className: 'rotate-[16deg] left-80 top-14' },
];

export function HomeScreen() {
  const t = useT();
  const [profile, setProfile] = useState(savedProfile);
  const [code, setCode] = useState(invitedCode);
  const [seats, setSeats] = useState(savedSeats);
  const [pending, setPending] = useState(false);
  const invited = invitedCode() !== '';
  const hasName = profile.name.trim() !== '';

  const change = (next: PlayerProfile) => {
    setProfile(next);
    saveProfile(next);
  };
  const run = async (task: () => Promise<unknown>) => {
    setPending(true);
    await task();
    setPending(false);
  };
  const join = (event: FormEvent) => {
    event.preventDefault();
    void run(() => joinRoom(code, profile));
  };
  const rejoin = (seat: SavedSeat) =>
    run(async () => {
      const result = await resumeSeat(seat, false);
      if (result.ok) return;
      toast(result.error, 'error');
      setSeats(savedSeats());
    });

  const createButton = (
    <Button
      tone={invited ? 'plain' : 'primary'}
      size="lg"
      className="w-full"
      disabled={pending || !hasName}
      onClick={() => run(() => createRoom(profile))}
    >
      {t('createRoom')}
    </Button>
  );
  const joinForm = (
    <form onSubmit={join} className="flex gap-2">
      <input
        dir="ltr"
        aria-label={t('roomCode')}
        placeholder={t('codePlaceholder')}
        value={code}
        onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, ROOM_CODE_LENGTH))}
        autoComplete="off"
        autoCapitalize="characters"
        className="h-12 w-full min-w-0 rounded-lg text-center font-display text-2xl font-bold tracking-[0.3em] placeholder:text-mist/50"
      />
      <Button
        type="submit"
        size="lg"
        tone={invited ? 'primary' : 'plain'}
        disabled={pending || !hasName || code.length !== ROOM_CODE_LENGTH}
      >
        {t('join')}
      </Button>
    </form>
  );

  const watchButton = (
    <Button tone="ghost" className="w-full" disabled={pending || code.length !== ROOM_CODE_LENGTH} onClick={() => run(() => watchRoom(code))}>
      <Eye size={18} aria-hidden /> {t('watch')}
    </Button>
  );

  return (
    <>
    <Scene edition="harbour" className="fixed inset-x-0 bottom-0 h-[34dvh] w-full opacity-80" />
    <main className="relative mx-auto grid min-h-dvh max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-[1fr_26rem] lg:gap-16">
      <div>
        <h1 className="font-display text-6xl leading-none font-extrabold tracking-tight sm:text-8xl">
          {GAME_NAME}
        </h1>
        <p className="mt-4 max-w-md text-xl text-mist">
          {t('tagline')}
        </p>
        <div aria-hidden dir="ltr" className="relative mt-12 hidden h-96 lg:block">
          {SHOWCASE.map(({ index, className }) => (
            <div key={index} dir={t.dir} className={`absolute w-56 text-[0.85rem] ${className}`}>
              <Deed tile={EDITIONS.harbour.board[index] as OwnableTile} />
            </div>
          ))}
        </div>
      </div>
      <section aria-label={t('play')} className="space-y-3">
        <div className="flex items-center justify-between">
          <VersionTag />
          <div className="flex items-center gap-1">
            <RulesButton />
            <LanguagePicker />
          </div>
        </div>
        <div className="glass space-y-6 rounded-3xl p-6">
        <ProfilePicker profile={profile} onChange={change} />
        <div className="space-y-3">
          {invited ? joinForm : createButton}
          {invited && watchButton}
          <p className="text-center text-sm text-mist">{invited ? t('orCreate') : t('orJoin')}</p>
          {invited ? createButton : joinForm}
          {!invited && watchButton}
          {!hasName && <p className="text-center text-sm text-mist">{t('enterNickname')}</p>}
        </div>
        {seats.length > 0 && (
          <div className="border-t border-white/15 pt-4">
            <h2 className="mb-2 font-semibold">{t('resumeTitle')}</h2>
            <div className="flex flex-wrap gap-2">
              {seats.slice(0, 3).map((seat) => (
                <Button key={seat.sessionToken} size="sm" disabled={pending} onClick={() => rejoin(seat)}>
                  {t('resumeSeat', { code: seat.code, player: seat.name })}
                </Button>
              ))}
            </div>
          </div>
        )}
        </div>
        <AppDownload />
      </section>
    </main>
    </>
  );
}
