import { ADMIN_NAMESPACES, registerNamespace } from '../i18n/catalog.js';
import adminEn from '../locales/admin.en.js';
import adminFr from '../locales/admin.fr.js';

// Enregistre les textes admin a l'import du chunk admin (hors bundle d'entree public).
registerNamespace('admin', { fr: adminFr, en: adminEn });

// T9.6 : adminContent (T9.10), adminCv et adminBackup (T9.11). Leurs fichiers sont branches par glob : une tache qui
// ajoute adminCv.fr.js/.en.js n'a pas a modifier ce fichier ; fichier absent = namespace vide.
const files = import.meta.glob('../locales/{adminContent,adminCv,adminBackup}.{fr,en}.js', { eager: true });
for (const ns of ADMIN_NAMESPACES.filter((n) => n !== 'admin')) {
  registerNamespace(ns, {
    fr: files[`../locales/${ns}.fr.js`]?.default ?? {},
    en: files[`../locales/${ns}.en.js`]?.default ?? {},
  });
}
