import { CHAT_MAX_LENGTH, type LogEntry, type Player, type PublicGameState } from '@lanternport/shared';
import { SendHorizontal } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { timeline } from '../lib/chat.ts';
import { clientStore, sendChat } from '../lib/client.ts';
import { useT } from '../lib/language.ts';
import { useStore } from '../lib/store.ts';
import { PLAYER_HEX } from '../ui/theme.ts';

interface Props {
  playerId: string;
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

  return (
    <section aria-label={t('chat')} className={`flex min-h-0 flex-col overflow-hidden rounded-xl bg-black/20 ${className}`}>
      {game && (
        <div className="grid shrink-0 grid-cols-2 gap-1 p-1.5">
          {[false, true].map((only) => (
            <button
              key={String(only)}
              type="button"
              aria-pressed={chatOnly === only}
              onClick={() => setChatOnly(only)}
              className="min-h-8 cursor-pointer rounded-lg text-sm font-semibold text-mist hover:text-paper aria-pressed:bg-control aria-pressed:text-paper"
            >
              {t(only ? 'chat' : 'chatAll')}
            </button>
          ))}
        </div>
      )}
      {/* A reversed column stays scrolled to the newest line by itself. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-3 py-2">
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
      <ChatForm />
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

function ChatForm() {
  const t = useT();
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending || !text.trim()) return;
    setPending(true);
    // Keep the words if they were not sent.
    if (await sendChat(text)) setText('');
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
