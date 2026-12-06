import { Link } from 'react-router-dom';
import { useT } from '../i18n/useT.js';
import Seo from '../seo/Seo.jsx';

// Page 404 finale : noindex (le serveur de fichiers statiques doit aussi repondre 404 en production).
export default function NotFound() {
  const t = useT('common');
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <Seo route="notFound" noindex />
      <p className="m-0 font-display text-6xl font-bold text-accent" aria-hidden="true">
        {t('notFound.code')}
      </p>
      <h1 className="mb-2 font-display text-4xl font-bold">{t('notFound.title')}</h1>
      <p className="mb-4 text-muted">{t('notFound.text')}</p>
      <Link to="/" className="text-accent underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus">
        {t('notFound.home')}
      </Link>
    </div>
  );
}
