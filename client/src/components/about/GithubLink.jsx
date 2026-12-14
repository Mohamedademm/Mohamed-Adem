import { selectSocial } from '../../content/site.js';
import { useT } from '../../i18n/useT.js';
import Section from '../ui/Section.jsx';

/** Remplace le calendrier "Days I Code" (decision A7, a confirmer) : lien GitHub issu du contenu. Rien sans lien. */
export default function GithubLink({ site }) {
  const t = useT('aboutV2');
  const gh = selectSocial(site).find((s) => s.id === 'github');
  if (!gh) return null;
  return (
    <Section data-section="github" id="about-github" title={t('github.title')}>
      <p data-reveal className="m-0 mb-4 max-w-2xl text-lg">
        {t('github.text')}
      </p>
      <a
        data-reveal
        href={gh.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center rounded-md bg-button px-5 py-2 font-bold text-white no-underline hover:bg-button-hover"
      >
        {t('github.link')}
        <span className="sr-only"> {t('github.newtab')}</span>
      </a>
    </Section>
  );
}
