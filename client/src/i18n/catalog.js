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

export const LANGS = ['fr', 'en'];
export const DEFAULT_LANG = 'fr';
export const NAMESPACES = ['common', 'home', 'about', 'projects', 'contact'];

export const CATALOG = {
  fr: { common: commonFr, home: homeFr, about: aboutFr, projects: projectsFr, contact: contactFr },
  en: { common: commonEn, home: homeEn, about: aboutEn, projects: projectsEn, contact: contactEn },
};
