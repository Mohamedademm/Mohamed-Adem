import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Seo from '../seo/Seo.jsx';
import { storedLang } from './I18nContext.jsx';
import { DEFAULT_LANG, LANGS } from './langs.js';
import { localize } from './paths.js';

/** Langue de depart de la racine : choix memorise, sinon langue du navigateur, sinon FR. */
export function preferredLang() {
  try {
    if (LANGS.includes(localStorage.getItem('lang'))) return storedLang();
  } catch {
    /* stockage indisponible */
  }
  const nav = typeof navigator === 'undefined' ? '' : String(navigator.language ?? '').slice(0, 2).toLowerCase();
  return LANGS.includes(nav) ? nav : DEFAULT_LANG;
}

const LABELS = { fr: 'Français', en: 'English' };

/**
 * Page racine "/" : redirection vers /fr/ ou /en/. Contenu neutre (deux liens) pour les robots et sans JS ;
 * canonical vers /fr/ et hors sitemap (voir Seo root). Un vrai 301 releve de l'hebergement.
 */
export default function RootRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(localize(preferredLang(), '/'), { replace: true });
  }, [navigate]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <Seo route="root" path="/" root />
      <h1 className="page-title">BEN AMARA Mohamed</h1>
      <ul className="m-0 flex list-none gap-4 p-0">
        {LANGS.map((l) => (
          <li key={l}>
            <Link to={localize(l, '/')} lang={l} hrefLang={l} className="inline-flex min-h-touch items-center text-accent underline underline-offset-4">
              {LABELS[l]}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
