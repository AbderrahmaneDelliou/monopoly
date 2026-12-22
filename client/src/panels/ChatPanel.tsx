import { CHAT_MAX_LENGTH, type LogEntry, type Player, type PublicGameState } from '@lanternport/shared';
import { ArrowDown, ArrowDownToLine, SendHorizontal } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { timeline } from '../lib/chat.ts';
import { clientStore, sendChat } from '../lib/client.ts';
import { followStore, setFollowing } from '../lib/follow.ts';
import { useT } from '../lib/language.ts';
import { useStore } from '../lib/store.ts';
import { PLAYER_HEX } from '../ui/theme.ts';

/** Closer to the end than this counts as reading the newest line. */
const NEAR_END_PX = 40;

interface Props {
  /** `null` for someone who watches: they can read, not write. */
  playerId: string | null;
  /** Without a game, as in the waiting room, there is only chat. */
  game?: PublicGameState;
  className?: string;
}

/** What people say and what happens in the game, in one place. The newest is at the bottom. */
export function ChatPanel({ playerId, game, className = '' }: Props) {
  const t = useT();
  const chat = useStore(clientStore, (state) => state.chat);
  const [chatOnly, setChatOnly] = useState(false);
  const items = timeline(chatOnly || !game ? [] : game.log, chat);

  // Both count: the log trails the dice, so its lines can appear above a newer message.
  const newestKey = `${chatOnly ? 0 : game?.log.at(-1)?.id} ${chat.at(-1)?.id}`;

  const following = useStore(followStore, (state) => state.following);
  const scroller = useRef<HTMLDivElement>(null);
  const nearEnd = useRef(true);
  const lastTop = useRef(0);
  const [behind, setBehind] = useState(false);
  const toNewest = useCallback(() => {
    nearEnd.current = true;
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
    setBehind(false);
  }, []);
  const onScroll = () => {
    const { scrollTop, clientHeight, scrollHeight } = scroller.current!;
    const atEnd = scrollHeight - scrollTop - clientHeight < NEAR_END_PX;
    // Only scrolling up leaves the end. The list also moves by itself when its size changes.
    if (atEnd || scrollTop < lastTop.current) nearEnd.current = atEnd;
    lastTop.current = scrollTop;
    if (atEnd) setBehind(false);
  };

  // Someone who scrolled up to read is left alone, and so is everyone who turned following off.
  const followingNow = useRef(following);
  followingNow.current = following;
  useLayoutEffect(() => {
    const { scrollHeight, clientHeight } = scroller.current!;
    if (followingNow.current && nearEnd.current) toNewest();
    else if (scrollHeight > clientHeight) setBehind(true);
  }, [newestKey, toNewest]);
  // The list shrinks when the players above it get more lands.
  useEffect(() => {
    const observer = new ResizeObserver(() => followingNow.current && nearEnd.current && toNewest());
    observer.observe(scroller.current!);
    return () => observer.disconnect();
  }, [toNewest]);
  // The first look always starts at the newest line.
  useLayoutEffect(toNewest, [toNewest, chatOnly]);

  return (
    <section aria-label={t('chat')} className={`flex min-h-0 flex-col overflow-hidden rounded-xl bg-black/20 ${className}`}>
      <div className="flex shrink-0 gap-1 p-1.5">
        {game ? (
          [false, true].map((only) => (
            <button
              key={String(only)}
              type="button"
              aria-pressed={chatOnly === only}
              onClick={() => setChatOnly(only)}
              className="min-h-8 flex-1 cursor-pointer rounded-lg text-sm font-semibold text-mist hover:text-paper aria-pressed:bg-control aria-pressed:text-paper"
            >
              {t(only ? 'chat' : 'chatAll')}
            </button>
          ))
        ) : (
          <h2 className="flex-1 self-center px-2 font-semibold">{t('chat')}</h2>
        )}
        <button
          type="button"
          role="switch"
          aria-checked={following}
          aria-label={t('autoScroll')}
          title={t('autoScroll')}
          onClick={() => {
            setFollowing(!following);
            if (!following) toNewest();
          }}
          className="grid h-8 w-10 shrink-0 cursor-pointer place-items-center rounded-lg text-mist hover:text-paper aria-checked:bg-lamp aria-checked:text-ink"
        >
          <ArrowDownToLine size={16} />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={scroller} onScroll={onScroll} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-2">
        <ol role="log" className="mt-auto space-y-1.5 text-sm leading-snug">
          {items.length === 0 && <li className="text-mist">{t('chatEmpty')}</li>}
          {items.map((item) =>
            item.type === 'log' ? (
              <EventLine key={`log${item.entry.id}`} entry={item.entry} players={game!.players} />
            ) : (
              <li
                key={`chat${item.chat.id}`}
                className={`w-fit max-w-[88%] rounded-2xl px-3 py-1.5 text-[0.95rem] ${item.chat.playerId === playerId ? 'ms-auto rounded-ee-sm bg-control-hover' : 'rounded-es-sm bg-control'}`}
              >
                {item.chat.playerId !== playerId && (
                  <span className="block text-sm font-bold" style={{ color: PLAYER_HEX[item.chat.color] }}>
                    <bdi>{item.chat.name}</bdi>
                  </span>
                )}
                <span dir="auto" className="block wrap-anywhere">{item.chat.text}</span>
              </li>
            ),
          )}
        </ol>
      </div>
      {behind && (
        <button
          type="button"
          onClick={toNewest}
          className="absolute bottom-1.5 left-1/2 flex min-h-8 -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full bg-lamp px-3 text-sm font-semibold whitespace-nowrap text-ink shadow-lg"
        >
          <ArrowDown size={16} aria-hidden /> {t('chatLatest')}
        </button>
      )}
      </div>
      {playerId && <ChatForm onSent={toNewest} />}
    </section>
  );
}

function EventLine({ entry, players }: { entry: LogEntry; players: Player[] }) {
  const t = useT();
  const player = players.find(({ id }) => id === entry.playerId);
  return (
    <li className="flex gap-2 text-paper/75">
      <span
        aria-hidden
        className="mt-1.5 size-2 shrink-0 rounded-full"
        style={{ backgroundColor: player ? PLAYER_HEX[player.color] : 'var(--color-mist)' }}
      />
      {t.message(entry.message)}
    </li>
  );
}

function ChatForm({ onSent }: { onSent: () => void }) {
  const t = useT();
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending || !text.trim()) return;
    setPending(true);
    // Keep the words if they were not sent.
    if (await sendChat(text)) {
      setText('');
      onSent();
    }
    setPending(false);
  };
  return (
    <form onSubmit={submit} className="flex shrink-0 gap-1.5 p-1.5">
      <input
        dir="auto"
        aria-label={t('chatPlaceholder')}
        placeholder={t('chatPlaceholder')}
        value={text}
        readOnly={pending}
        onChange={(event) => setText(event.target.value)}
        maxLength={CHAT_MAX_LENGTH}
        autoComplete="off"
        enterKeyHint="send"
        className="h-10 w-full min-w-0 rounded-lg px-3 placeholder:text-mist"
      />
      <button
        type="submit"
        aria-label={t('chatSend')}
        title={t('chatSend')}
        disabled={pending || !text.trim()}
        className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg bg-lamp text-ink hover:bg-lamp-bright disabled:cursor-default disabled:opacity-45"
      >
        <SendHorizontal size={18} className="rtl:-scale-x-100" />
      </button>
    </form>
  );
}
