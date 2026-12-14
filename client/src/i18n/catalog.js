import commonFr from '../locales/common.fr.js';
import commonEn from '../locales/common.en.js';
import homeFr from '../locales/home.fr.js';
import homeEn from '../locales/home.en.js';
import aboutFr from '../locales/about.fr.js';
import aboutEn from '../locales/about.en.js';
import projectsFr from '../locales/projects.fr.js';
import projectsEn from '../locales/projects.en.js';
import contactFr from '../locales/contact.fr.js';
import contactEn from '../locales/contact.en.js';

export { LANGS, DEFAULT_LANG } from './langs.js';

// T9.6 : namespaces de la phase 9. Leurs fichiers de traduction appartiennent a d'autres taches (resume : T9.8,
// aboutV2 : T9.7) : on les branche par glob (fichier absent = namespace vide), sans que ces taches modifient ce fichier.
// adminContent, adminCv et adminBackup sont enregistres par le chunk admin (admin/registerLocales.js), comme "admin".
export const PUBLIC_EXTRA_NAMESPACES = ['resume', 'aboutV2'];
export const ADMIN_NAMESPACES = ['admin', 'adminContent', 'adminCv', 'adminBackup'];
export const NAMESPACES = ['common', 'home', 'about', 'projects', 'contact', ...PUBLIC_EXTRA_NAMESPACES, ...ADMIN_NAMESPACES];

const extraFiles = import.meta.glob('../locales/{resume,aboutV2}.{fr,en}.js', { eager: true });
const extra = (ns, lang) => extraFiles[`../locales/${ns}.${lang}.js`]?.default ?? {};
const empty = () => Object.fromEntries(ADMIN_NAMESPACES.map((ns) => [ns, {}]));

export const CATALOG = {
  fr: {
    common: commonFr,
    home: homeFr,
    about: aboutFr,
    projects: projectsFr,
    contact: contactFr,
    ...Object.fromEntries(PUBLIC_EXTRA_NAMESPACES.map((ns) => [ns, extra(ns, 'fr')])),
    ...empty(),
  },
  en: {
    common: commonEn,
    home: homeEn,
    about: aboutEn,
    projects: projectsEn,
    contact: contactEn,
    ...Object.fromEntries(PUBLIC_EXTRA_NAMESPACES.map((ns) => [ns, extra(ns, 'en')])),
    ...empty(),
  },
};

/**
 * Les namespaces "admin*" ne sont pas dans le bundle public : ils sont enregistres par le chunk admin
 * (admin/registerLocales.js, importe par AuthContext) avant tout rendu de page admin.
 */
export function registerNamespace(namespace, { fr, en }) {
  CATALOG.fr[namespace] = fr;
  CATALOG.en[namespace] = en;
}
