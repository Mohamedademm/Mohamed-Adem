import { useSite } from '../content/SiteContext.jsx';
import { pick, selectSocial } from '../content/site.js';
import { useI18n } from '../i18n/I18nContext.jsx';
import { useT } from '../i18n/useT.js';

export default function Footer() {
  const t = useT('common');
  const { lang } = useI18n();
  const site = useSite();
  const social = selectSocial(site);
  const text = pick(site?.footer?.text, lang);
  return (
    <footer aria-label={t('footer.label')} className="border-t border-border bg-bg-elevated">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <p className="m-0 text-sm text-muted">
          <span className="font-display font-bold text-text">{t('brand')}</span> · {t('footer.tagline')}
        </p>
        <p className="m-0 text-sm text-muted">
          {text || t('footer.credit')}
          <br />© {new Date().getFullYear()} {t('brand')}
        </p>
        <ul aria-label={t('footer.social')} className="m-0 flex list-none flex-wrap gap-2 p-0">
          {social.map((s) => (
            <li key={s.id}>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-touch items-center rounded-md px-3 text-sm text-text underline-offset-4 hover:text-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
              >
                {s.label}
                <span className="sr-only"> {t('footer.newTab')}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
