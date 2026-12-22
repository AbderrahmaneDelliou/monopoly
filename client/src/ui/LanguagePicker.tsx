import { LANGUAGES, LANGUAGE_NAMES, type Language } from '@lanternport/shared';
import { Languages } from 'lucide-react';
import { setLanguage, useT } from '../lib/language.ts';

/** `iconOnly` hides the current language's name, for tight spots. */
export function LanguagePicker({ iconOnly = false }: { iconOnly?: boolean }) {
  const t = useT();
  return (
    <label className="relative inline-flex h-10 items-center rounded-lg text-mist transition hover:bg-white/10 hover:text-paper">
      <Languages size={20} aria-hidden className="pointer-events-none absolute start-2.5" />
      <select
        aria-label={t('language')}
        value={t.language}
        onChange={(event) => setLanguage(event.target.value as Language)}
        title={t('language')}
        className={`h-full cursor-pointer appearance-none rounded-lg bg-transparent font-semibold ${iconOnly ? 'w-10 text-transparent' : 'ps-10 pe-3'}`}
      >
        {LANGUAGES.map((language) => (
          <option key={language} value={language} lang={language} className="bg-night text-paper">
            {LANGUAGE_NAMES[language]}
          </option>
        ))}
      </select>
    </label>
  );
}
