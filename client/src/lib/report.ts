/** Remembers what went wrong in this browser, for the log that a player can save. */
import { ERROR_REPORT_MAX_LENGTH } from '@lanternport/shared';
import { socket } from './socket.ts';

const MAX_NOTES = 200;
const notes: string[] = [];

/** A line for the log: a refused request, a lost connection. */
export function note(text: string): void {
  notes.push(`${new Date().toISOString()} ${text}`);
  if (notes.length > MAX_NOTES) notes.shift();
}

/** Something broke. The server hears about it too, so that it ends up in the record of the game. */
export function reportError(where: string, error: unknown): void {
  const detail = error instanceof Error ? (error.stack ?? `${error.name}: ${error.message}`) : String(error);
  const text = `${where} (v${__APP_VERSION__}): ${detail}`.slice(0, ERROR_REPORT_MAX_LENGTH);
  note(`ERROR ${text}`);
  if (socket.connected) socket.emit('client:error', text);
}

export function watchForErrors(): void {
  window.addEventListener('error', (event) => reportError('page', event.error ?? event.message));
  window.addEventListener('unhandledrejection', (event) => reportError('promise', event.reason));
}

/** Hands the player a text file with this browser's notes and the game's own record. */
export function saveLogFile(name: string, record: string): void {
  const text = [
    `Lanternport v${__APP_VERSION__}, saved ${new Date().toISOString()}`,
    `Browser: ${navigator.userAgent}, ${innerWidth}x${innerHeight}, language ${document.documentElement.lang}`,
    '',
    '== This browser ==',
    ...(notes.length > 0 ? notes : ['Nothing went wrong']),
    '',
    '== The game ==',
    record,
    '',
  ].join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  link.download = `${name}.txt`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
