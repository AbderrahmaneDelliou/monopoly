import { clientStore } from '../lib/client.ts';
import { useT } from '../lib/language.ts';
import { useStore } from '../lib/store.ts';

/** Which version is running, and how long a message to the host and back takes. */
export function VersionTag({ className = '' }: { className?: string }) {
  const t = useT();
  const delay = useStore(clientStore, (state) => state.delay);
  return (
    <p className={`text-sm text-mist tabular-nums ${className}`}>
      <span dir="ltr">v{__APP_VERSION__}</span>
      {delay !== null && <> · {t('delay', { count: delay })}</>}
    </p>
  );
}
