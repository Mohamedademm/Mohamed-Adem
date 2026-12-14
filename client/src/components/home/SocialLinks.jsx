import { ExternalLink } from 'lucide-react';
import { useSite } from '../../content/SiteContext.jsx';
import { selectSocial } from '../../content/site.js';
import { cleanSocialUrl } from './socialUrl.js';
import { useT } from '../../i18n/useT.js';
import Section from '../ui/Section.jsx';

/** Liste de liens sociaux (pastilles 44 px + icone lien externe), partagee Accueil / Contact. */
export function SocialLinkList({ newTabLabel, className = 'flex-wrap', ...rest }) {
  const site = useSite();
  const links = selectSocial(site)
    .map((s) => ({ ...s, url: cleanSocialUrl(s.url) }))
    .filter((s) => s.url);
  return (
    <ul {...rest} className={`m-0 flex list-none gap-3 p-0 ${className}`}>
      {links.map((s) => (
        <li key={s.id}>
          <a
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-touch items-center justify-between gap-2 rounded-md border border-border bg-surface px-5 font-semibold text-text transition-colors duration-fast ease-out hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {s.label}
            <ExternalLink aria-hidden="true" size={16} />
            <span className="sr-only"> {newTabLabel}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function SocialLinks() {
  const t = useT('home');
  return (
    <Section title={t('social.title')} id="social">
      <p data-reveal className="-mt-4 mb-6 max-w-2xl text-muted">
        {t('social.lead')}
      </p>
      <SocialLinkList data-reveal newTabLabel={t('social.newTab')} />
    </Section>
  );
}
