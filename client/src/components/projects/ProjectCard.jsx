import Link from '../../i18n/LocalizedLink.jsx';
import { CheckCircle2, CircleDashed } from 'lucide-react';
import Card from '../ui/Card.jsx';
import Tag from '../ui/Tag.jsx';
import { safeHttpUrl } from '../../content/safeUrl.js';
import Provisional from '../../content/Provisional.jsx';
import { useI18n } from '../../i18n/I18nContext.jsx';
import { useT } from '../../i18n/useT.js';

export const hasLiveDemo = (p) => p.demo?.type === 'live' && safeHttpUrl(p.demo.url) !== null;

/** Statut = fait connu du seed : demo en ligne ou non (couleur + icone + texte). */
export function StatusTag({ project }) {
  const t = useT('projects');
  return hasLiveDemo(project) ? (
    <Tag tone="success" icon={<CheckCircle2 size={14} />}>
      {t('status.live')}
    </Tag>
  ) : (
    <Tag tone="neutral" icon={<CircleDashed size={14} />}>
      {t('status.noDemo')}
    </Tag>
  );
}

/** Carte bento : le titre est le lien (zone cliquable etendue par ::after), un seul arret de tabulation. */
export default function ProjectCard({ project }) {
  const { lang } = useI18n();
  const t = useT('projects');
  return (
    <Card
      as="article"
      className="relative flex h-full flex-col gap-3 transition-colors duration-fast hover:border-accent focus-within:border-accent motion-reduce:transition-none"
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusTag project={project} />
        {project.toConfirm ? <Provisional id="projects.toConfirm" /> : null}
      </div>
      <h2 className="m-0 font-display text-xl font-bold">
        <Link
          path={`/projects/${project.slug}`}
          className="inline-flex min-h-touch items-center rounded-sm after:absolute after:inset-0 after:content-[''] hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {project.title[lang]}
        </Link>
      </h2>
      <p className="m-0 text-muted">{project.summary?.[lang]}</p>
      <ul aria-label={t('card.stack')} className="m-0 mt-auto flex list-none flex-wrap gap-2 p-0 pt-2">
        {project.stack.map((s) => (
          <li key={s}>
            <Tag>{s}</Tag>
          </li>
        ))}
      </ul>
    </Card>
  );
}
