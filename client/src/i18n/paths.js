import { LANGS } from './langs.js';

/** '/en/projects/x/' -> { lang: 'en', rest: '/projects/x' } ; sans prefixe valide : { lang: null, rest: pathname }. */
export function splitLangPath(pathname = '/') {
  const m = /^\/([a-z]{2})(\/.*)?$/i.exec(pathname);
  const lang = m?.[1].toLowerCase();
  if (!lang || !LANGS.includes(lang)) return { lang: null, rest: pathname };
  const rest = (m[2] ?? '/').replace(/\/+$/, '') || '/';
  return { lang, rest };
}

/** Chemin localise ('/about' -> '/en/about/'). Les chemins relatifs, absolus externes et ancres sont rendus tels quels. */
export function localize(lang, to) {
  const s = String(to);
  if (!s.startsWith('/') || s.startsWith('//')) return s;
  const i = s.search(/[?#]/);
  const path = (i < 0 ? s : s.slice(0, i)).replace(/\/+$/, '');
  const tail = i < 0 ? '' : s.slice(i);
  return `/${lang}${path === '' ? '' : path}/${tail}`;
}

/** Meme page dans une autre langue, query et hash conserves. */
export function switchLangPath(location, next) {
  const { lang, rest } = splitLangPath(location.pathname);
  // Chemin sans prefixe de langue (404) : pas de page equivalente, on vise l accueil de la langue cible.
  if (!lang) return localize(next, '/');
  return `${localize(next, rest)}${location.search ?? ''}${location.hash ?? ''}`;
}
