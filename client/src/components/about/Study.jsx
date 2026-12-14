import { useI18n } from '../../i18n/I18nContext.jsx';
import { useT } from '../../i18n/useT.js';
import { pick } from '../../content/site.js';
import Section from '../ui/Section.jsx';
import { period } from './period.js';

/** Etudes : phrase du contenu + formations remplies dans l'admin. Rien si les deux sont vides. */
export default function Study({ about, education }) {
  const { lang } = useI18n();
  const t = useT('aboutV2');
  const study = pick(about?.study, lang);
  const items = education ?? [];
  if (!study && items.length === 0) return null;
  return (
    <Section data-section="study" id="about-study" title={t('study.title')}>
      {study ? (
        <p data-reveal className="m-0 max-w-2xl text-lg">
          {study}
        </p>
      ) : null}
      {items.length > 0 ? (
        <ul className="m-0 mt-4 flex list-none flex-col gap-3 p-0">
          {items.map((e, i) => (
            <li key={`${pick(e.school, lang)}-${i}`} data-reveal className="min-w-0 break-words">
              <p className="m-0 font-bold">{pick(e.school, lang)}</p>
              <p className="m-0">{[pick(e.degree, lang), pick(e.field, lang)].filter(Boolean).join(' · ')}</p>
              <p className="m-0 text-sm text-muted">{period(e.start, e.end, t('present'))}</p>
              {pick(e.note, lang) ? <p className="m-0 text-muted">{pick(e.note, lang)}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </Section>
  );
}
