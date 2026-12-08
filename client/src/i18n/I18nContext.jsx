import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_LANG, LANGS } from './langs.js';

export const LANG_KEY = 'lang';
const I18nContext = createContext(null);

/** Langue memorisee (utilisee seulement par la racine "/" et hors prefixe : admin, 404 sans prefixe). */
export function storedLang() {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (LANGS.includes(stored)) return stored;
  } catch {
    /* stockage indisponible */
  }
  return DEFAULT_LANG;
}

/**
 * Langue courante, refletee dans <html lang>.
 * - `lang` fourni (routes /fr, /en) : l'URL est la seule source de verite, aucun etat local.
 * - sinon (admin, 404 sans prefixe) : langue memorisee, FR par defaut.
 * Le choix est memorise (localStorage) uniquement pour orienter la racine "/".
 */
export function I18nProvider({ children, lang: urlLang }) {
  const [local, setLocal] = useState(storedLang);
  const lang = LANGS.includes(urlLang) ? urlLang : local;

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    if (LANGS.includes(next)) setLocal(next);
  }, []);

  const value = useMemo(() => ({ lang, setLang, fromUrl: LANGS.includes(urlLang) }), [lang, setLang, urlLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n doit etre utilise dans <I18nProvider>');
  return ctx;
}
