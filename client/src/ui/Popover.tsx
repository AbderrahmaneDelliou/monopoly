import { useEffect, useRef, useState, type ReactNode } from 'react';

interface Props {
  label: string;
  /** What the button shows. */
  button: ReactNode;
  buttonClassName: string;
  panelClassName?: string;
  children: (close: () => void) => ReactNode;
}

/** A button that opens a small panel under it. Closes on a click elsewhere and on Escape. */
export function Popover({ label, button, buttonClassName, panelClassName = '', children }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !ref.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={label} title={label} className={buttonClassName}>
        {button}
      </button>
      {open && (
        <div className={`absolute top-full end-0 z-30 mt-1 rounded-xl border border-white/15 bg-night p-1.5 text-paper shadow-xl ${panelClassName}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
