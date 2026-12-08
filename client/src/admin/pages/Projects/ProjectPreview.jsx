import Card from '../../../components/ui/Card.jsx';
import Tag from '../../../components/ui/Tag.jsx';
import { useT } from '../../../i18n/useT.js';

/** Apercu de la carte publique : composant Card existant, contenu rendu en TEXTE (jamais de HTML). */
export default function ProjectPreview({ project, lang }) {
  const t = useT('admin');
  return (
    <section aria-labelledby="preview-title" className="min-w-0">
      <h2 id="preview-title" className="m-0 font-display text-lg font-bold">{t('projects.preview')}</h2>
      <p className="mb-3 mt-1 text-sm text-muted">{t('projects.previewNote')}</p>
      <Card as="article" data-testid="project-preview" className="flex flex-col gap-3">
        <h3 className="m-0 break-words font-display text-xl font-bold">{project.title?.[lang]}</h3>
        <p className="m-0 break-words text-muted">{project.summary?.[lang]}</p>
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {(project.stack ?? []).map((tech, i) => (
            <li key={`${tech}-${i}`}>
              <Tag>{tech}</Tag>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
