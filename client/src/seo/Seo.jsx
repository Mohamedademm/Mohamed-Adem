import { useEffect } from 'react';
import { useI18n } from '../i18n/I18nContext.jsx';
import { META } from './meta.js';
import { serializeLd } from './jsonld.js';
import { siteUrl } from './site.js';

const OG_LOCALE = { fr: 'fr_FR', en: 'en_US' };
const MARK = 'data-seo';

/** <head> gere a la main (aucune dependance) : titre, description, robots, canonical, hreflang, Open Graph, JSON-LD.
 *  route = cle de META ; title/description la surchargent (pages projet). path = chemin sans query (canonical). */
export default function Seo({ route, title, description, path = '/', noindex = false, jsonLd = [] }) {
  const { lang } = useI18n();
  const meta = META[route]?.[lang];
  const finalTitle = title ?? meta?.title ?? '';
  const finalDesc = description ?? meta?.description ?? '';
  const ldKey = serializeLd(jsonLd);

  useEffect(() => {
    const base = siteUrl();
    const url = base ? `${base}${path === '/' ? '/' : path}` : '';
    // Hors production, signale (attribut sur <html>) que l'URL du site est encore provisoire .
    const pending = !base && import.meta.env.DEV;
    if (pending) document.documentElement.setAttribute('data-site-url-pending', '');
    const added = [];
    const add = (tag, attrs) => {
      const el = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      el.setAttribute(MARK, '');
      document.head.appendChild(el);
      added.push(el);
      return el;
    };
    const prevTitle = document.title;
    document.title = finalTitle;
    const m = (name, content) => add('meta', { name, content });
    const og = (property, content) => add('meta', { property, content });

    m('description', finalDesc);
    m('robots', noindex ? 'noindex, follow' : 'index, follow');
    og('og:type', route === 'home' ? 'profile' : 'website');
    og('og:site_name', 'BEN AMARA Mohamed');
    og('og:title', finalTitle);
    og('og:description', finalDesc);
    og('og:locale', OG_LOCALE[lang] ?? OG_LOCALE.fr);
    m('twitter:card', 'summary');
    if (url && !noindex) {
      add('link', { rel: 'canonical', href: url });
      og('og:url', url);
      // La langue n'est pas encore adressable par l'URL : les alternates pointent la meme URL (voir rapport).
      for (const l of ['fr', 'en', 'x-default']) add('link', { rel: 'alternate', hreflang: l, href: url });
    }
    if (ldKey !== '[]') {
      const script = add('script', { type: 'application/ld+json' });
      script.textContent = ldKey;
    }
    return () => {
      for (const el of added) el.remove();
      if (pending) document.documentElement.removeAttribute('data-site-url-pending');
      document.title = prevTitle;
    };
  }, [finalTitle, finalDesc, path, noindex, lang, route, ldKey]);

  return null;
}
