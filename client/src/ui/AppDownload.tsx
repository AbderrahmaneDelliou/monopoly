import type { TextKey } from '@lanternport/shared';
import { Download, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { clientStore } from '../lib/client.ts';
import { inApp } from '../lib/inApp.ts';
import { useT } from '../lib/language.ts';
import { useStore } from '../lib/store.ts';
import { Button } from './Button.tsx';
import { Modal } from './Modal.tsx';

/** `client/public/lanternport.apk`. The address stays the same for every version, so that shared links keep working. */
const APK = '/lanternport.apk';
const STEPS: TextKey[] = ['appStepDownload', 'appStepOpen', 'appStepWarning'];

/** Offers the Android app to people who are not in it already. */
export function AppDownload() {
  const t = useT();
  const [open, setOpen] = useState(false);
  // The app always shows the live site, so it cannot join a game on somebody's own computer.
  const isSelfHosted = useStore(clientStore, (state) => state.share !== null);
  if (inApp || isSelfHosted) return null;
  return (
    <>
      <Button className="w-full bg-felt-light!" onClick={() => setOpen(true)}>
        <Smartphone size={18} aria-hidden /> {t('getApp')}
      </Button>
      {open && (
        <Modal title={t('getApp')} onClose={() => setOpen(false)}>
          <p>{t('appAbout')}</p>
          <ol className="mt-3 list-decimal space-y-1.5 ps-5 marker:font-bold marker:text-lamp">
            {STEPS.map((step) => (
              <li key={step}>{t(step)}</li>
            ))}
          </ol>
          <a
            href={APK}
            download
            className="mt-5 flex min-h-12 items-center justify-center gap-2.5 rounded-lg bg-lamp px-6 text-lg font-semibold text-ink hover:bg-lamp-bright"
          >
            <Download size={20} aria-hidden /> {t('appDownload')}
          </a>
          <p className="mt-2 text-center text-sm text-mist">{t('appNeeds')}</p>
        </Modal>
      )}
    </>
  );
}
