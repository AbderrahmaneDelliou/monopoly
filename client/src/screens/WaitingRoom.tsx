import {
  EDITION_IDS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  STARTING_CASH_OPTIONS,
  TURN_TIMER_OPTIONS,
  type EditionId,
  type HouseRules,
  type RoomState,
  type TextKey,
} from '@lanternport/shared';
import { Check, Copy, Crown, Eye, UserX, WifiOff } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  clientStore,
  invite,
  joinRoom,
  kickPlayer,
  leaveRoom,
  setProfile,
  setReady,
  setRules,
  startGame,
  toast,
  type Invite,
} from '../lib/client.ts';
import { EDITION_NAME } from '../board/TableTop.tsx';
import { Scene } from '../art/Scene.tsx';
import { ChatPanel } from '../panels/ChatPanel.tsx';
import { RulesButton } from '../panels/RulesModal.tsx';
import { Button } from '../ui/Button.tsx';
import { LanguagePicker } from '../ui/LanguagePicker.tsx';
import { ProfilePicker } from '../ui/ProfilePicker.tsx';
import { VersionTag } from '../ui/VersionTag.tsx';
import { StandingBadge } from '../ui/StandingBadge.tsx';
import { TokenDisc } from '../ui/TokenDisc.tsx';
import { savedProfile } from '../lib/session.ts';
import { useT } from '../lib/language.ts';
import { useStore } from '../lib/store.ts';

export function WaitingRoom({ room, playerId }: { room: RoomState; playerId: string | null }) {
  const t = useT();
  const isHost = room.hostId === playerId;
  const me = room.players.find((player) => player.id === playerId);
  const others = room.players.filter((player) => player.id !== playerId);
  const notReady = others.filter((player) => !(player.id === room.hostId || (player.ready && player.connected)));
  const hasResults = room.players.some((player) => player.wins + player.losses > 0);
  const ranking = room.players.toSorted((a, b) => b.wins - a.wins || a.losses - b.losses);
  const status =
    room.players.length < MIN_PLAYERS
      ? t('sendCode')
      : notReady.length > 0
        ? t('waitingFor', { players: t.list(notReady.map((player) => player.name)) })
        : isHost
          ? t('everyoneReady')
          : t('waitingHost');

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-semibold text-mist">{t('roomCode')}</p>
          <h1 className="font-display text-7xl leading-none font-extrabold tracking-[0.12em] text-lamp">{room.code}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <RulesButton rules={room.rules} />
          <LanguagePicker />
          <CopyLink code={room.code} />
        </div>
      </header>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <section className="glass rounded-3xl p-5">
          <h2 className="font-display text-xl font-bold">
            {t('players')} <span className="font-sans text-base font-medium text-mist">{t('playerCount', { count: room.players.length, max: MAX_PLAYERS })}</span>
          </h2>
          <ul className="mt-3 space-y-1.5">
            {ranking.map((player) => (
              <li key={player.id} className="flex items-center gap-3 rounded-xl bg-black/20 px-3 py-2">
                <TokenDisc color={player.color} token={player.token} />
                <span className="min-w-0 flex-1 truncate text-lg font-semibold">
                  {player.name}
                  {player.id === playerId && <span className="text-base font-normal text-mist"> {t('you')}</span>}
                </span>
                <StandingBadge playerId={player.id} />
                {!player.connected && <WifiOff size={18} aria-label={t('away')} className="text-alarm" />}
                {player.id === room.hostId ? (
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-lamp">
                    <Crown size={16} aria-hidden /> {t('host')}
                  </span>
                ) : (
                  <span className={`flex items-center gap-1.5 text-sm font-semibold ${player.ready ? 'text-lamp' : 'text-mist'}`}>
                    {player.ready && <Check size={16} aria-hidden />}
                    {player.ready ? t('ready') : t('notReady')}
                  </span>
                )}
                {isHost && player.id !== playerId && (
                  <button
                    type="button"
                    aria-label={t('removePlayer', { player: player.name })}
                    title={t('removePlayer', { player: player.name })}
                    onClick={() => kickPlayer(player.id)}
                    className="cursor-pointer rounded p-1.5 text-mist hover:bg-white/10 hover:text-alarm"
                  >
                    <UserX size={18} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {hasResults && <p className="mt-2 text-sm text-mist">{t('rankingNote')}</p>}
          {room.watching > 0 && (
            <p className="mt-3 flex items-center gap-2 text-mist">
              <Eye size={18} aria-hidden /> {t('watchers', { count: room.watching })}
            </p>
          )}
          {me && (
            <div className="mt-5 border-t border-white/15 pt-4">
              <ProfilePicker
                showName={false}
                profile={{ name: me.name, color: me.color, token: me.token }}
                onChange={setProfile}
                takenColors={others.map((player) => player.color)}
                takenTokens={others.map((player) => player.token)}
              />
            </div>
          )}
        </section>

        <section className="glass rounded-3xl p-5">
          <h2 className="font-display text-xl font-bold">
            {t('houseRules')}{' '}
            {!isHost && <span className="font-sans text-base font-medium text-mist">{t('chosenByHost')}</span>}
          </h2>
          <EditionPicker selected={room.rules.edition} disabled={!isHost} />
          <RulesForm rules={room.rules} disabled={!isHost} />
        </section>
        <ChatPanel playerId={playerId} className="glass h-64 rounded-3xl! p-2 lg:col-span-2" />
      </div>

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <Button tone="ghost" onClick={leaveRoom}>{t('leaveRoom')}</Button>
        <div className="flex flex-wrap items-center justify-end gap-4">
          <p role="status" className="text-mist">{status}</p>
          {!me ? (
            <Button tone="primary" size="lg" disabled={room.players.length >= MAX_PLAYERS} onClick={() => joinRoom(room.code, savedProfile())}>
              {t('takeSeat')}
            </Button>
          ) : isHost ? (
            <Button
              tone="primary"
              size="lg"
              disabled={room.players.length < MIN_PLAYERS || notReady.length > 0}
              onClick={startGame}
            >
              {t('startGame')}
            </Button>
          ) : (
            <Button tone={me.ready ? 'plain' : 'primary'} size="lg" onClick={() => setReady(!me.ready)}>
              {me.ready ? t('undoReady') : t('imReady')}
            </Button>
          )}
        </div>
      </footer>
      <VersionTag className="mt-6 text-center" />
    </main>
  );
}

const REACH_NOTES: Partial<Record<Invite['reach'], TextKey>> = {
  anyone: 'linkOnline',
  unconfirmed: 'linkUnconfirmed',
  wifi: 'linkWifiOnly',
  nobody: 'linkNobody',
  local: 'linkLocal',
};

function CopyLink({ code }: { code: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const share = useStore(clientStore, (state) => state.share);
  const { link, reach } = invite(code, share);
  const note = REACH_NOTES[reach];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access needs https or localhost, so on a home network show the link instead.
      toast(link);
    }
  };
  return (
    <div>
      <Button size="lg" onClick={copy} disabled={reach === 'pending' || reach === 'nobody'}>
        {copied ? <Check size={20} aria-hidden /> : <Copy size={20} aria-hidden />}
        {reach === 'pending' ? t('linkPending') : copied ? t('linkCopied') : t('copyLink')}
      </Button>
      {note && (
        <p role="status" className={`mt-1.5 max-w-64 text-center text-sm ${reach === 'anyone' ? 'text-lamp' : 'text-alarm'}`}>
          {t(note)}
        </p>
      )}
    </div>
  );
}

function EditionPicker({ selected, disabled }: { selected: EditionId; disabled: boolean }) {
  const t = useT();
  return (
    <fieldset disabled={disabled} className="mt-3">
      <legend className="mb-1.5 font-semibold">{t('edition')}</legend>
      <div className="grid gap-2 grid-cols-3">
        {EDITION_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === selected}
            onClick={() => setRules({ edition: id })}
            className="cursor-pointer overflow-hidden rounded-xl border-2 border-white/15 bg-black/20 text-start hover:bg-black/30 disabled:cursor-default aria-pressed:border-lamp"
          >
            <span data-edition={id} className="block bg-felt">
              <span className="board-light block bg-linear-to-b from-felt-light to-felt pt-2">
                <Scene edition={id} className="h-24 w-full" />
              </span>
            </span>
            <span className="flex items-center justify-between gap-1 px-1.5 py-2 font-display text-[0.8rem] sm:px-2.5 sm:text-[0.95rem] leading-tight font-bold">
              {t(EDITION_NAME[id])}
              {id === selected && <Check size={16} aria-hidden className="shrink-0 text-lamp max-sm:hidden" />}
            </span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const TOGGLES: { key: 'auctions' | 'jackpot' | 'doubleRentOnFullSet' | 'evenBuilding' | 'noRentInLockup'; label: TextKey; detail: TextKey }[] = [
  { key: 'auctions', label: 'ruleAuctions', detail: 'ruleAuctionsDetail' },
  { key: 'jackpot', label: 'ruleJackpot', detail: 'ruleJackpotDetail' },
  { key: 'doubleRentOnFullSet', label: 'ruleDoubleRent', detail: 'ruleDoubleRentDetail' },
  { key: 'evenBuilding', label: 'ruleEven', detail: 'ruleEvenDetail' },
  { key: 'noRentInLockup', label: 'ruleNoRent', detail: 'ruleNoRentDetail' },
];

function RulesForm({ rules, disabled }: { rules: HouseRules; disabled: boolean }) {
  const t = useT();
  return (
    <fieldset disabled={disabled} className="mt-3 space-y-4">
      <Choice label={t('startingCash')}>
        {STARTING_CASH_OPTIONS.map((amount) => (
          <ChoiceButton key={amount} selected={rules.startingCash === amount} onSelect={() => setRules({ startingCash: amount })}>
            {t.money(amount)}
          </ChoiceButton>
        ))}
      </Choice>
      <Choice label={t('turnTimer')}>
        {TURN_TIMER_OPTIONS.map((seconds) => (
          <ChoiceButton key={seconds} selected={rules.turnTimerSeconds === seconds} onSelect={() => setRules({ turnTimerSeconds: seconds })}>
            {seconds === null ? t('timerOff') : t('timerSeconds', { count: seconds })}
          </ChoiceButton>
        ))}
      </Choice>
      <div className="space-y-1">
        {TOGGLES.map(({ key, label, detail }) => (
          <label key={key} className={`flex items-center justify-between gap-4 rounded-lg py-2 ${disabled ? '' : 'cursor-pointer'}`}>
            <span>
              <span className="block font-semibold">{t(label)}</span>
              <span className="block text-sm text-mist">{t(detail)}</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={rules[key]}
              onChange={(event) => setRules({ [key]: event.target.checked })}
              className="relative h-7 w-12 shrink-0 cursor-[inherit] appearance-none rounded-full transition before:absolute before:top-0.5 before:start-0.5 before:size-5 before:rounded-full before:bg-paper before:transition checked:bg-lamp! checked:before:translate-x-5 rtl:checked:before:-translate-x-5 checked:before:bg-ink disabled:opacity-80"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 font-semibold">{label}</p>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/25 p-1">{children}</div>
    </div>
  );
}

function ChoiceButton({ selected, onSelect, children }: { selected: boolean; onSelect: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className="min-h-9 cursor-pointer rounded-md font-semibold tabular-nums hover:bg-white/10 disabled:cursor-default aria-pressed:bg-lamp aria-pressed:text-ink"
    >
      {children}
    </button>
  );
}
