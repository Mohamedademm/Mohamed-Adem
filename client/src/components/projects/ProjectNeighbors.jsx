import Link from '../../i18n/LocalizedLink.jsx';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext.jsx';
import { useT } from '../../i18n/useT.js';

const linkCls =
  'flex min-h-touch items-center gap-3 rounded-lg border border-border bg-surface p-4 hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/** Projets voisins (precedent / suivant dans l'ordre, circulaire). Rien si moins de 2 projets. */
export default function ProjectNeighbors({ projects, slug }) {
  const { lang } = useI18n();
  const t = useT('projects');
  const i = projects.findIndex((p) => p.slug === slug);
  if (i === -1 || projects.length < 2) return null;
  const prev = projects[(i - 1 + projects.length) % projects.length];
  const next = projects[(i + 1) % projects.length];
  return (
    <nav aria-label={t('detail.neighbors')} className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Link path={`/projects/${prev.slug}`} className={linkCls}>
        <ArrowLeft aria-hidden="true" size={18} />
        <span>
          <span className="block text-sm text-muted">{t('detail.prev')}</span>
          <span className="font-display font-bold">{prev.title[lang]}</span>
        </span>
      </Link>
      {next.slug !== prev.slug ? (
        <Link path={`/projects/${next.slug}`} className={`${linkCls} sm:justify-end sm:text-right`}>
          <span>
            <span className="block text-sm text-muted">{t('detail.next')}</span>
            <span className="font-display font-bold">{next.title[lang]}</span>
          </span>
          <ArrowRight aria-hidden="true" size={18} />
        </Link>
      ) : null}
    </nav>
  );
}
