// <head> : fonction pure (aucun DOM) partagee par Seo.jsx (navigateur) et, plus tard, le prerendu (serveur).
// Retourne une liste de balises { tag, attrs?, text? } ; l'echappement HTML est fait par le consommateur.
import { CATALOG } from '../i18n/catalog.js';
import { DEFAULT_LANG, LANGS } from '../i18n/langs.js';
import { serializeLd } from './jsonld.js';
import { META } from './meta.js';
import { siteUrl } from './site.js';
import { alternatesFor, pagePath, pageUrl } from './urls.js';

export const OG_LOCALE = Object.freeze({ fr: 'fr_FR', en: 'en_US' });
export const OG_IMAGE_PATH = '/og/default.jpg'; // fichier fourni par T6.3a (client/public/og/default.jpg)
export const SITE_NAME = 'BEN AMARA Mohamed';

/** D4 : un build marque VITE_NOINDEX=1 (contenu provisoire autorise) n'est jamais indexable. */
export const noindexForced = () => String(import.meta.env.VITE_NOINDEX ?? '') === '1';

/**
 * buildHead({ route, lang, path, project, noindex }) -> balises.
 * route = cle de META ; title/description surchargent (pages projet) ; path = chemin LOGIQUE sans langue ni query ('/about').
 * root : page racine de redirection (canonical /fr/, pas de hreflang) ; refresh : ajoute le repli meta refresh (prerendu).
 */
export function buildHead({ route, lang, path = '/', title, description, noindex = false, jsonLd = [], base = siteUrl(), root = false, refresh = false }) {
  const meta = META[route]?.[lang];
  const finalTitle = title ?? meta?.title ?? '';
  const finalDesc = description ?? meta?.description ?? '';
  const hidden = noindex || noindexForced();
  const tags = [];
  const m = (name, content) => tags.push({ tag: 'meta', attrs: { name, content } });
  const og = (property, content) => tags.push({ tag: 'meta', attrs: { property, content } });
  const alt = LANGS.find((l) => l !== lang);

  tags.push({ tag: 'title', text: finalTitle });
  m('description', finalDesc);
  m('robots', hidden ? 'noindex, follow' : 'index, follow');
  og('og:type', 'website');
  og('og:site_name', SITE_NAME);
  og('og:title', finalTitle);
  og('og:description', finalDesc);
  og('og:locale', OG_LOCALE[lang] ?? OG_LOCALE[DEFAULT_LANG]);
  if (!root && alt) og('og:locale:alternate', OG_LOCALE[alt]);
  m('twitter:card', base ? 'summary_large_image' : 'summary');

  if (base && !hidden) {
    const url = root ? pageUrl(base, DEFAULT_LANG, '/') : pageUrl(base, lang, path);
    tags.push({ tag: 'link', attrs: { rel: 'canonical', href: url } });
    og('og:url', url);
    if (!root) for (const a of alternatesFor(base, path)) tags.push({ tag: 'link', attrs: { rel: 'alternate', hreflang: a.hreflang, href: a.href } });
  }
  if (base) {
    og('og:image', `${base}${OG_IMAGE_PATH}`);
    og('og:image:alt', CATALOG[lang]?.common?.['og.alt'] ?? CATALOG[DEFAULT_LANG].common['og.alt']);
  }
  if (root && refresh) tags.push({ tag: 'meta', attrs: { 'http-equiv': 'refresh', content: `1;url=${pagePath(DEFAULT_LANG, '/')}` } });
  const ld = serializeLd(jsonLd);
  if (ld !== '[]') tags.push({ tag: 'script', attrs: { type: 'application/ld+json' }, text: ld });
  return tags;
}
