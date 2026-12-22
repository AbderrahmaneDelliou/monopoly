import { AnimatePresence, motion } from 'framer-motion';
import { clientStore } from '../lib/client.ts';
import { useStore } from '../lib/store.ts';
import { useT } from '../lib/language.ts';

export function Toasts() {
  const t = useT();
  const toasts = useStore(clientStore, (state) => state.toasts);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-3">
      <AnimatePresence>
        {toasts.map(({ id, message, tone }) => (
          <motion.p
            key={id}
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`rounded-lg px-4 py-2 font-semibold shadow-lg ${tone === 'error' ? 'bg-alarm text-ink' : 'bg-paper text-ink'}`}
          >
            {typeof message === 'string' ? message : t.message(message)}
          </motion.p>
        ))}
      </AnimatePresence>
    </div>
  );
}
