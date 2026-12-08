import { registerNamespace } from '../i18n/catalog.js';
import adminEn from '../locales/admin.en.js';
import adminFr from '../locales/admin.fr.js';

// Enregistre les textes admin a l'import du chunk admin (hors bundle d'entree public).
registerNamespace('admin', { fr: adminFr, en: adminEn });
