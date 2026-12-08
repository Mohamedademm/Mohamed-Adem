import { useEffect, useState } from 'react';
import Link from '../../i18n/LocalizedLink.jsx';
import { getProjects, getProjectsSnapshot } from '../../api/client.js';
import Provisional from '../../content/Provisional.jsx';
import { useI18n } from '../../i18n/I18nContext.jsx';
import { useT } from '../../i18n/useT.js';
import GlassCard from '../ui/GlassCard.jsx';
import Section from '../ui/Section.jsx';
import Tag from '../ui/Tag.jsx';
import NavButton from './NavButton.jsx';

export const FEATURED_COUNT = 3;

/** Apercu des 3 premiers projets (API, repli snapshot) ; lien etendu sur le titre (un seul arret clavier par carte). */
export default function FeaturedProjects() {
  const t = useT('home');
  const { lang } = useI18n();
  const [projects, setProjects] = useState(() => getProjectsSnapshot().slice(0, FEATURED_COUNT));

  useEffect(() => {
    const ctrl = new AbortController();
    getProjects({ signal: ctrl.signal })
      .then((list) => setProjects(list.slice(0, FEATURED_COUNT)))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  return (
    <Section title={t('projects.title')} id="featured">
      <p data-reveal className="-mt-4 mb-6 max-w-2xl text-muted">
        {t('projects.lead')}
      </p>
      {projects === null ? (
        <p role="status" className="text-muted">
          {t('projects.loading')}
        </p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-3">
          {projects.map((p) => (
            <li key={p.slug} data-reveal className="min-w-0">
              <GlassCard
                as="article"
                className="relative flex h-full flex-col gap-3 transition-colors duration-base ease-out focus-within:border-accent hover:border-accent"
              >
                <h3 className="m-0 font-display text-xl font-bold">
                  <Link
                    path={`/projects/${p.slug}`}
                    className="inline-flex min-h-touch items-center rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                  >
                    {p.title[lang]}
                  </Link>
                  {p.toConfirm ? <Provisional id="projects.toConfirm" /> : null}
                </h3>
                <p className="m-0 text-muted">{p.summary?.[lang]}</p>
                {Array.isArray(p.stack) && p.stack.length > 0 ? (
                  <ul className="m-0 mt-auto flex list-none flex-wrap gap-2 p-0 pt-2">
                    {p.stack.map((s) => (
                      <li key={s}>
                        <Tag>{s}</Tag>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </GlassCard>
            </li>
          ))}
        </ul>
      )}
      <div data-reveal className="mt-6">
        <NavButton href="/projects" variant="secondary">
          {t('projects.all')}
        </NavButton>
      </div>
    </Section>
  );
}
