import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Link, useLocation } from 'react-router-dom';
import { useI18n } from './I18nContext.jsx';
import { LANGS } from './langs.js';
import { switchLangPath } from './paths.js';
import { useT } from './useT.js';

/** Bascule FR/EN : vrai lien vers la meme page dans l'autre langue (query et ancre conservees). Texte visible = langue cible. */
export default function LanguageToggle({ className }) {
  const { lang } = useI18n();
  const location = useLocation();
  const t = useT('common');
  // Prerendu : le HTML statique n'a ni query ni ancre. Elles ne sont ajoutees au lien qu'apres le montage (hydratation sans ecart).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const next = LANGS.find((l) => l !== lang) ?? lang;
  return (
    <Link
      to={switchLangPath(mounted ? location : { pathname: location.pathname }, next)}
      hrefLang={next}
      lang={next}
      aria-label={t('lang.switch')}
      className={clsx(
        'inline-flex min-h-touch min-w-touch items-center justify-center rounded-full border border-border bg-surface px-3 text-sm font-medium text-text transition-colors duration-fast hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus',
        className,
      )}
    >
      <span aria-hidden="true">{t('lang.target')}</span>
    </Link>
  );
}
