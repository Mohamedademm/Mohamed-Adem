import { useCallback } from 'react';
import { useI18n } from './I18nContext.jsx';
import { localize } from './paths.js';

/** const lp = useLocalePath(); lp('/about') -> '/fr/about/' (langue courante). Seule facon de construire un lien interne public. */
export function useLocalePath() {
  const { lang } = useI18n();
  return useCallback((to) => localize(lang, to), [lang]);
}
