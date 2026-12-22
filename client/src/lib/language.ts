import { LANGUAGES, translatorFor, type Language, type Translator } from '@lanternport/shared';
import { clientStore } from './client.ts';
import { createStore, useStore } from './store.ts';

const LANGUAGE_KEY = 'lanternport:language';

export const languageStore = createStore<{ language: Language }>({ language: savedLanguage() });

/** English is the default. Each player picks their own language, even within one room. */
function savedLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    return LANGUAGES.find((language) => language === saved) ?? 'en';
  } catch {
    return 'en';
  }
}

export function setLanguage(language: Language): void {
  languageStore.set({ language });
  applyLanguage();
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    // Not remembered next time, which is fine.
  }
}

/** Tells the browser about the language, for reading direction, fonts and screen readers. */
export function applyLanguage(): void {
  const { language, dir } = translatorFor(languageStore.get().language);
  document.documentElement.lang = language;
  document.documentElement.dir = dir;
}

/** Speaks the player's language, with the place names of the edition their room plays. */
export function useT(): Translator {
  const language = useStore(languageStore, (state) => state.language);
  const edition = useStore(clientStore, (state) => state.room?.rules.edition);
  return translatorFor(language, edition);
}
