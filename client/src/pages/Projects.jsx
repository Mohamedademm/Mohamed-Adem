import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getProjects, getProjectsSnapshot } from '../api/client.js';
import { BentoGrid, BentoItem } from '../components/ui/BentoGrid.jsx';
import ProjectCard from '../components/projects/ProjectCard.jsx';
import TechFilter from '../components/projects/TechFilter.jsx';
import { collectTechs, filterProjects, parseTechParam, serializeTechParam } from '../components/projects/tech.js';
import Seo from '../seo/Seo.jsx';
import { useT } from '../i18n/useT.js';

/** Liste bento + filtres techno (etat dans l'URL : ?tech=React,Node.js). */
export default function Projects() {
  const t = useT('projects');
  const [params, setParams] = useSearchParams();
  // Premier rendu = snapshot (meme HTML que le prerendu) ; l'API le remplace ensuite. Le filtre ?tech= ne s'applique qu'apres le montage.
  const [projects, setProjects] = useState(getProjectsSnapshot);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const ctrl = new AbortController();
    getProjects({ signal: ctrl.signal })
      .then(setProjects)
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  const techs = useMemo(() => (projects ? collectTechs(projects) : []), [projects]);
  // Les technos inconnues de l'URL sont ignorees (lien ancien ou modifie a la main).
  const selected = useMemo(() => (mounted ? parseTechParam(params.get('tech')) : []).filter((s) => techs.includes(s)), [params, techs, mounted]);
  const shown = useMemo(() => (projects ? filterProjects(projects, selected) : []), [projects, selected]);

  const setSelected = (list) => {
    const next = new URLSearchParams(params);
    if (list.length) next.set('tech', serializeTechParam(list));
    else next.delete('tech');
    setParams(next, { replace: true });
  };
  const toggle = (tech) => setSelected(selected.includes(tech) ? selected.filter((s) => s !== tech) : [...selected, tech]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <Seo route="projects" path="/projects" />
      <h1 className="page-title">{t('title')}</h1>
      <p className="mb-8 max-w-prose text-muted">{t('intro')}</p>

      {projects === null ? (
        <p role="status" className="text-muted">
          {t('list.loading')}
        </p>
      ) : (
        <>
          <TechFilter techs={techs} selected={selected} onToggle={toggle} onReset={() => setSelected([])} />
          <p role="status" className={shown.length === 0 ? 'mb-4 rounded-lg border border-warning p-4' : 'sr-only'}>
            {shown.length === 0 ? t('list.empty') : `${shown.length} ${t('list.count')}`}
          </p>
          {shown.length > 0 ? (
            <BentoGrid as="ul" className="m-0 list-none p-0 lg:grid-flow-dense">
              {shown.map((p) => (
                <BentoItem as="li" key={p.slug} span={p.featured ? 2 : 1}>
                  <ProjectCard project={p} />
                </BentoItem>
              ))}
            </BentoGrid>
          ) : null}
        </>
      )}
    </div>
  );
}
