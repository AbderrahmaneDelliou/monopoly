import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useT } from '../lib/language.ts';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** `drawer` slides in from the end of the line and fills the height. */
  variant?: 'card' | 'drawer';
  wide?: boolean;
}

/** A native dialog, so focus handling and the Escape key work as people expect. */
export function Modal({ title, onClose, children, variant = 'card', wide = false }: Props) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const shape =
    variant === 'drawer'
      ? 'drawer ms-auto me-0 my-0 h-dvh max-h-none w-full max-w-md rounded-s-2xl'
      : `m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] rounded-2xl ${wide ? 'max-w-3xl' : 'max-w-md'}`;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className={`glass overflow-hidden text-paper ${shape}`}
    >
      <div className="flex h-full max-h-[inherit] flex-col">
        <header className="flex items-center justify-between gap-4 py-3 pe-3 ps-5">
          <h2 id={titleId} className="font-display text-xl font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="grid size-10 cursor-pointer place-items-center rounded-lg text-mist hover:bg-white/10 hover:text-paper"
          >
            <X size={20} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
      </div>
    </dialog>
  );
}
