import { LANGUAGES, LANGUAGE_NAMES } from '@lanternport/shared';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { setLanguage, useT } from '../lib/language.ts';
import { Popover } from './Popover.tsx';

/** `short` shows the language's code instead of its name, for tight spots. */
export function LanguagePicker({ short = false }: { short?: boolean }) {
  const t = useT();
  return (
    <Popover
      label={t('language')}
      buttonClassName={`flex h-10 cursor-pointer items-center gap-1.5 rounded-lg font-semibold transition hover:bg-white/10 ${short ? 'px-1.5 text-sm text-mist hover:text-paper' : 'border border-white/20 bg-black/20 px-3'}`}
      panelClassName="w-44"
      button={
        <>
          <Globe size={18} aria-hidden />
          {short ? <span className="uppercase">{t.language}</span> : LANGUAGE_NAMES[t.language]}
          {!short && <ChevronDown size={14} aria-hidden />}
        </>
      }
    >
      {(close) =>
        LANGUAGES.map((language) => (
          <button
            key={language}
            type="button"
            lang={language}
            aria-pressed={language === t.language}
            onClick={() => {
              setLanguage(language);
              close();
            }}
            className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-start font-semibold hover:bg-white/10 aria-pressed:bg-lamp aria-pressed:text-ink"
          >
            {LANGUAGE_NAMES[language]}
            {language === t.language && <Check size={18} aria-hidden />}
          </button>
        ))
      }
    </Popover>
  );
}
