import { useT } from '../../i18n/useT.js';
import Card from '../ui/Card.jsx';
import Section from '../ui/Section.jsx';
import Tag from '../ui/Tag.jsx';
import { SKILL_GROUPS } from './skills.js';

export default function Skills() {
  const t = useT('about');
  return (
    <Section title={t('skills.title')} id="skills">
      <p data-reveal className="-mt-4 mb-6 max-w-2xl text-muted">
        {t('skills.lead')}
      </p>
      <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {SKILL_GROUPS.map((g) => (
          <li key={g.id} data-reveal className="min-w-0">
            <Card as="section" aria-labelledby={`skills-${g.id}`} className="h-full">
              <h3 id={`skills-${g.id}`} className="m-0 mb-4 font-display text-lg font-bold">
                {t(g.labelKey)}
              </h3>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {g.items.map((name) => (
                  <li key={name}>
                    <Tag tone="accent">{name}</Tag>
                  </li>
                ))}
              </ul>
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  );
}
