import { ExternalLink } from 'lucide-react';
import { PROFILE } from '../../content/profile.js';
import { useT } from '../../i18n/useT.js';
import Section from '../ui/Section.jsx';

export default function SocialLinks() {
  const t = useT('home');
  return (
    <Section title={t('social.title')} id="social">
      <p data-reveal className="-mt-4 mb-6 max-w-2xl text-muted">
        {t('social.lead')}
      </p>
      <ul data-reveal className="m-0 flex list-none flex-wrap gap-3 p-0">
        {PROFILE.social.map((s) => (
          <li key={s.id}>
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-touch items-center gap-2 rounded-md border border-border bg-surface px-5 font-semibold text-text transition-colors duration-fast ease-out hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {s.label}
              <ExternalLink aria-hidden="true" size={16} />
              <span className="sr-only"> {t('social.newTab')}</span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}
