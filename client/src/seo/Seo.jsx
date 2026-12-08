import { useEffect } from 'react';
import { useI18n } from '../i18n/I18nContext.jsx';
import { buildHead } from './head.js';
import { siteUrl } from './site.js';

const MARK = 'data-seo';

/** <head> gere a la main (aucune dependance) a partir de buildHead (fonction pure, partagee avec le prerendu).
 *  route = cle de META ; title/description la surchargent (pages projet). path = chemin LOGIQUE sans langue ni query. */
export default function Seo({ route, title, description, path = '/', noindex = false, jsonLd = [], root = false }) {
  const { lang } = useI18n();
  const tags = buildHead({ route, lang, path, title, description, noindex, jsonLd, root });
  const key = JSON.stringify(tags);

  useEffect(() => {
    const hasBase = Boolean(siteUrl());
    // Hors production, signale (attribut sur <html>) que l'URL du site est encore provisoire .
    const pending = !hasBase && import.meta.env.DEV;
    if (pending) document.documentElement.setAttribute('data-site-url-pending', '');
    // Les balises par defaut de index.html (lisibles sans JS) cedent la place a celles de la route.
    document.head.querySelectorAll('[data-seo-default]').forEach((el) => el.remove());
    const prevTitle = document.title;
    const added = [];
    for (const { tag, attrs = {}, text } of JSON.parse(key)) {
      if (tag === 'title') {
        document.title = text;
        continue;
      }
      const el = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      if (text !== undefined) el.textContent = text;
      el.setAttribute(MARK, '');
      document.head.appendChild(el);
      added.push(el);
    }
    return () => {
      for (const el of added) el.remove();
      if (pending) document.documentElement.removeAttribute('data-site-url-pending');
      document.title = prevTitle;
    };
  }, [key]);

  return null;
}
