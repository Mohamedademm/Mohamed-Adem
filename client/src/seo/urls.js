// URLs canoniques : un seul endroit (canonical, hreflang, sitemap, prerendu). Sans import.meta : utilisable depuis Node.
// Convention (decision D1/D3) : prefixe de langue obligatoire et slash final : /fr/projects/<slug>/.
import { DEFAULT_LANG, LANGS } from '../i18n/langs.js';

/** '/about/' ou 'about' -> '/about' ; '/' et '' -> '/'. Query et hash retires. */
export function normalizePath(path = '/') {
  const clean = String(path).split(/[?#]/)[0].replace(/\/+/g, '/').replace(/\/$/, '');
  return clean ? (clean.startsWith('/') ? clean : `/${clean}`) : '/';
}

/** Chemin public d'une page dans une langue : ('fr', '/about') -> '/fr/about/'. */
export function pagePath(lang, path = '/') {
  const p = normalizePath(path);
  return p === '/' ? `/${lang}/` : `/${lang}${p}/`;
}

/** URL absolue d'une page (base sans slash final). */
export const pageUrl = (base, lang, path = '/') => `${base}${pagePath(lang, path)}`;

/** Alternates d'une page : une entree par langue + x-default (= langue par defaut). Memes valeurs pour toutes les langues. */
export function alternatesFor(base, path = '/') {
  return [...LANGS.map((l) => ({ hreflang: l, href: pageUrl(base, l, path) })), { hreflang: 'x-default', href: pageUrl(base, DEFAULT_LANG, path) }];
}
