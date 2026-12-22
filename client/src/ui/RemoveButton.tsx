import { UserX } from 'lucide-react';
import { useState } from 'react';
import { kickPerson } from '../lib/client.ts';
import { useT } from '../lib/language.ts';
import { Button } from './Button.tsx';
import { Modal } from './Modal.tsx';

interface Props {
  id: string;
  name: string;
  /** True for someone who is still in the game, because they lose what they own. */
  isPlaying?: boolean;
  size?: number;
  className?: string;
}

/** For the host: sends someone away, after asking once more. */
export function RemoveButton({ id, name, isPlaying = false, size = 18, className = 'p-1.5' }: Props) {
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  const label = t('removePlayer', { player: name });
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => setConfirming(true)}
        className={`shrink-0 cursor-pointer rounded text-mist hover:bg-white/10 hover:text-alarm ${className}`}
      >
        <UserX size={size} />
      </button>
      {confirming && (
        <Modal title={t('removeTitle', { player: name })} onClose={() => setConfirming(false)}>
          <div className="space-y-2 text-base">
            {isPlaying && <p>{t('removeWarning')}</p>}
            <p>{t('removeReturn')}</p>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button onClick={() => setConfirming(false)}>{t('removeCancel')}</Button>
            <Button
              tone="danger"
              onClick={() => {
                setConfirming(false);
                void kickPerson(id);
              }}
            >
              {t('remove')}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
