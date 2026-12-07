import { useCallback } from 'react';
import { CATALOG, NAMESPACES } from './catalog.js';
import { useI18n } from './I18nContext.jsx';

/** useT('home') -> t('cle'). Cle manquante : renvoie la cle ; leve une erreur en test (echec visible). */
export function useT(namespace) {
  const { lang } = useI18n();
  return useCallback(
    (key) => {
      const messages = CATALOG[lang]?.[namespace];
      if (!NAMESPACES.includes(namespace) || !messages) throw new Error(`Namespace i18n inconnu : "${namespace}"`);
      const value = messages[key];
      if (typeof value === 'string') {
        // Texte provisoire : le prefixe "Texte provisoire :" n'existe qu'en developpement (jamais visible en production).
        if (import.meta.env.DEV && key.startsWith('provisional.')) return `${CATALOG[lang].common['badge.prefix']}${value}`;
        return value;
      }
      const msg = `Cle i18n manquante : ${namespace}.${key} (${lang})`;
      if (import.meta.env.MODE === 'test') throw new Error(msg);
      if (import.meta.env.DEV) console.error(msg);
      return key;
    },
    [lang, namespace],
  );
}
