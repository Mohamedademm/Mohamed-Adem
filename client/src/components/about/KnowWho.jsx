import { useI18n } from '../../i18n/I18nContext.jsx';
import { pick } from '../../content/site.js';
import Section from '../ui/Section.jsx';

/** "Know who I am" : presentation (bio du contenu). Rien si la bio est vide. */
export default function KnowWho({ about }) {
  const { lang } = useI18n();
  const bio = (Array.isArray(about?.bio) ? about.bio : []).map((b) => pick(b, lang)).filter(Boolean);
  if (bio.length === 0) return null;
  return (
    <Section data-section="know" id="about-know" title={pick(about.title, lang) || undefined}>
      <div data-reveal className="flex max-w-2xl flex-col gap-4 text-lg">
        {bio.map((p) => (
          <p key={p} className="m-0">
            {p}
          </p>
        ))}
      </div>
    </Section>
  );
}
