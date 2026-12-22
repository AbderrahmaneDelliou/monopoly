import type { ChatMessage, LogEntry } from '@lanternport/shared';
import { describe, expect, it } from 'vitest';
import { timeline } from '../src/lib/chat.ts';

const entry = (id: number) => ({ id }) as LogEntry;
const message = (id: number, afterLogId: number) => ({ id, afterLogId }) as ChatMessage;
const order = (log: LogEntry[], chat: ChatMessage[]) =>
  timeline(log, chat).map((item) => (item.type === 'log' ? `log${item.entry.id}` : `chat${item.chat.id}`));

describe('timeline', () => {
  it('puts each message after the line it followed', () => {
    expect(order([entry(1), entry(2), entry(3)], [message(1, 0), message(2, 2), message(3, 2), message(4, 3)])).toEqual([
      'chat1', 'log1', 'log2', 'chat2', 'chat3', 'log3', 'chat4',
    ]);
  });

  it('keeps messages whose line is already forgotten, or not on screen yet', () => {
    expect(order([entry(50)], [message(1, 3), message(2, 90)])).toEqual(['chat1', 'log50', 'chat2']);
    expect(order([], [message(1, 0)])).toEqual(['chat1']);
  });
});
