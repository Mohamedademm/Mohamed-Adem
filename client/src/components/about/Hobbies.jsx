import { useI18n } from '../../i18n/I18nContext.jsx';
import { useT } from '../../i18n/useT.js';
import { pick } from '../../content/site.js';
import Section from '../ui/Section.jsx';

/** Loisirs : phrase d'introduction + liste. Rien si la liste est vide. */
export default function Hobbies({ hobbies }) {
  const { lang } = useI18n();
  const t = useT('aboutV2');
  const items = (hobbies ?? []).map((h) => pick(h, lang)).filter(Boolean);
  if (items.length === 0) return null;
  return (
    <Section data-section="hobbies" id="about-hobbies" title={t('hobbies.title')}>
      <p data-reveal className="m-0 mb-3 max-w-2xl text-lg">
        {t('hobbies.lead')}
      </p>
      <ul data-reveal className="m-0 flex list-disc flex-col gap-1 pl-6 text-lg">
        {items.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
    </Section>
  );
}
