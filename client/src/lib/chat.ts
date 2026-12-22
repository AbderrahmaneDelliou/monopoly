import type { ChatMessage, LogEntry } from '@lanternport/shared';

export type TimelineItem = { type: 'chat'; chat: ChatMessage } | { type: 'log'; entry: LogEntry };

/** Puts what people said between the things that happened, oldest first. */
export function timeline(log: LogEntry[], chat: ChatMessage[]): TimelineItem[] {
  const items: TimelineItem[] = [];
  let next = 0;
  for (const entry of log) {
    while (next < chat.length && chat[next]!.afterLogId < entry.id) items.push({ type: 'chat', chat: chat[next++]! });
    items.push({ type: 'log', entry });
  }
  for (const message of chat.slice(next)) items.push({ type: 'chat', chat: message });
  return items;
}
