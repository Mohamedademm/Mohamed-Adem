import { Link } from 'react-router-dom';
import NavButton from '../components/home/NavButton.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { LANGS } from '../i18n/langs.js';
import { localize } from '../i18n/paths.js';
import { useT } from '../i18n/useT.js';
import Seo from '../seo/Seo.jsx';

const LABELS = { fr: 'Français', en: 'English' };

// Page 404 finale : noindex (le serveur de fichiers statiques doit aussi repondre 404 en production).
export default function NotFound() {
  const t = useT('common');
  const { fromUrl } = useI18n();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <Seo route="notFound" noindex />
      <p className="m-0 font-display text-6xl font-bold text-accent" aria-hidden="true">
        {t('notFound.code')}
      </p>
      <h1 className="page-title">{t('notFound.title')}</h1>
      <p className="mb-4 text-muted">{t('notFound.text')}</p>
      <NavButton href="/">{t('notFound.home')}</NavButton>
      {/* Chemin sans prefixe de langue (404.html statique) : liens explicites vers chaque langue, lisibles sans JS. */}
      {fromUrl ? null : (
        <ul className="m-0 mt-6 flex list-none gap-4 p-0">
          {LANGS.map((l) => (
            <li key={l}>
              <Link to={localize(l, '/')} lang={l} hrefLang={l} className="inline-flex min-h-touch items-center text-accent underline underline-offset-4">
                {LABELS[l]}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
