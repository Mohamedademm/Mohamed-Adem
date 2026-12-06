import clsx from 'clsx';
import { useI18n } from './I18nContext.jsx';
import { useT } from './useT.js';

/** Bascule FR/EN sans rechargement. Texte visible = langue cible ("EN"), contenu dans le nom accessible. */
export default function LanguageToggle({ className }) {
  const { lang, setLang } = useI18n();
  const t = useT('common');
  const next = lang === 'fr' ? 'en' : 'fr';
  return (
    <button
      type="button"
      aria-label={t('lang.switch')}
      onClick={() => setLang(next)}
      className={clsx(
        'inline-flex min-h-touch min-w-touch items-center justify-center rounded-full border border-border bg-surface px-3 text-sm font-medium text-text transition-colors duration-fast hover:border-accent',
        className,
      )}
    >
      <span aria-hidden="true">{t('lang.target')}</span>
    </button>
  );
}
