import { useI18n } from '../../i18n/I18nContext.jsx';
import { useT } from '../../i18n/useT.js';
import { pick } from '../../content/site.js';
import Section from '../ui/Section.jsx';
import { period } from './period.js';

/** Experiences : rendues seulement si l'admin en a rempli. */
export function Experience({ items }) {
  const { lang } = useI18n();
  const t = useT('aboutV2');
  if (!items || items.length === 0) return null;
  const sorted = [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return (
    <Section data-section="experience" id="about-experience" title={t('experience.title')}>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {sorted.map((x, i) => (
          <li key={`${x.org}-${i}`} data-reveal className="min-w-0 break-words">
            <p className="m-0 font-bold">{[pick(x.role, lang), x.org].filter(Boolean).join(' - ')}</p>
            <p className="m-0 text-sm text-muted">{period(x.start, x.end, t('present'))}</p>
            {pick(x.summary, lang) ? <p className="m-0">{pick(x.summary, lang)}</p> : null}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Langues parlees : rendues seulement si remplies. */
export function Languages({ items }) {
  const { lang } = useI18n();
  const t = useT('aboutV2');
  if (!items || items.length === 0) return null;
  return (
    <Section data-section="languages" id="about-languages" title={t('languages.title')}>
      <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
        {items.map((l, i) => {
          const name = pick(l.name, lang);
          const level = pick(l.level, lang);
          return (
            <li key={`${name}-${i}`} data-reveal>
              <span className="font-bold">{name}</span>
              {level ? <span className="text-muted"> : {level}</span> : null}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
