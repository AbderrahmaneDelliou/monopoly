import type { Watcher } from '@lanternport/shared';
import { useT } from '../lib/language.ts';
import { RemoveButton } from './RemoveButton.tsx';

/** Everyone who watches. The host can send them away. */
export function WatcherList({ watchers, isHost }: { watchers: Watcher[]; isHost: boolean }) {
  const t = useT();
  return (
    <ul className="space-y-1">
      {watchers.map(({ id, name }, index) => {
        const shown = name ?? t('guest', { number: index + 1 });
        return (
          <li key={id} className="flex min-h-9 items-center justify-between gap-3 rounded-lg bg-black/20 px-3">
            <bdi className="truncate">{shown}</bdi>
            {isHost && <RemoveButton id={id} name={shown} />}
          </li>
        );
      })}
    </ul>
  );
}
