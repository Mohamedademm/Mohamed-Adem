import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Link from '../i18n/LocalizedLink.jsx';
import { ArrowLeft } from 'lucide-react';
import { getProject, getProjects, getProjectSnapshot, getProjectsSnapshot } from '../api/client.js';
import Button from '../components/ui/Button.jsx';
import Tag from '../components/ui/Tag.jsx';
import ExternalLink from '../components/projects/ExternalLink.jsx';
import ProjectGallery from '../components/projects/ProjectGallery.jsx';
import ProjectNeighbors from '../components/projects/ProjectNeighbors.jsx';
import { StatusTag, hasLiveDemo } from '../components/projects/ProjectCard.jsx';
import { safeHttpUrl } from '../content/safeUrl.js';
import Provisional from '../content/Provisional.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import Seo from '../seo/Seo.jsx';
import { projectLd } from '../seo/jsonld.js';
import { projectMeta } from '../seo/meta.js';
import { useT } from '../i18n/useT.js';
import NotFound from './NotFound.jsx';

/** Detail par slug. etat : project undefined = chargement, null = inconnu (-> 404). */
export default function ProjectDetail() {
  const { slug } = useParams();
  const { lang } = useI18n();
  const t = useT('projects');
  const tc = useT('common');
  const [state, setState] = useState(() => ({ slug, project: getProjectSnapshot(slug) ?? undefined, all: getProjectsSnapshot() }));

  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([getProject(slug, { signal: ctrl.signal }), getProjects({ signal: ctrl.signal })])
      .then(([project, all]) => setState({ slug, project, all }))
      .catch(() => {});
    return () => ctrl.abort();
  }, [slug]);

  const project = state.slug === slug ? state.project : undefined;
  if (project === null) return <NotFound />;

  const blocks = project
    ? [
        ['problem', project.problem?.[lang]],
        ['solution', project.solution?.[lang]],
        ['result', project.result?.[lang]],
      ].filter(([, text]) => text)
    : [];

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
      <Link
        path="/projects"
        className="mb-6 inline-flex min-h-touch items-center gap-2 rounded-md text-muted hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        {t('detail.back')}
      </Link>

      {project ? (
        <Seo {...projectMeta(project, lang)} path={`/projects/${project.slug}`} jsonLd={[projectLd(project, lang)]} />
      ) : (
        <Seo route="projects" path="/projects" noindex />
      )}
      <h1 className="mb-4 break-words font-display text-4xl font-bold">{project ? project.title[lang] : t('detail.loading')}</h1>

      {project ? (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <StatusTag project={project} />
            {project.toConfirm ? <Provisional id="projects.toConfirm" /> : null}
          </div>
          {project.summary?.[lang] ? <p className="mb-8 max-w-prose text-lg text-muted">{project.summary[lang]}</p> : null}

          {blocks.map(([key, text]) => (
            <section key={key} aria-labelledby={`${key}-title`} className="mb-6">
              <h2 id={`${key}-title`} className="mb-2 font-display text-xl font-bold">
                {t(`detail.${key}`)}
              </h2>
              <p className="m-0 max-w-prose">{text}</p>
            </section>
          ))}

          <section aria-labelledby="stack-title" className="mt-8">
            <h2 id="stack-title" className="mb-3 font-display text-xl font-bold">
              {t('detail.stack')}
            </h2>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {project.stack.map((s) => (
                <li key={s}>
                  <Tag>{s}</Tag>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="links-title" className="mt-8">
            <h2 id="links-title" className="mb-3 font-display text-xl font-bold">
              {t('detail.links')}
            </h2>
            <div className="flex flex-wrap items-center gap-4">
              {hasLiveDemo(project) ? (
                <Button href={safeHttpUrl(project.demo.url)} target="_blank" rel="noopener noreferrer">
                  {t('detail.demo')}
                  <span className="sr-only"> {tc('footer.newTab')}</span>
                </Button>
              ) : null}
              {(project.repos ?? []).map(safeHttpUrl).filter(Boolean).map((url) => (
                <ExternalLink key={url} href={url}>
                  {t('detail.repo')}
                </ExternalLink>
              ))}
            </div>
          </section>

          <ProjectGallery media={project.media} />
          <ProjectNeighbors projects={state.all} slug={project.slug} />
        </>
      ) : null}
    </div>
  );
}
