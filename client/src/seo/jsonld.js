import { PROFILE } from '../content/profile.js';
import { siteUrl } from './site.js';
import { safeHttpUrl } from '../content/safeUrl.js';
import { selectSocial } from '../content/site.js';
import { pageUrl } from './urls.js';

// Technologies connues (aucun jobTitle, e-mail, telephone, employeur ni diplome : non fournis, donc non inventes).
export const KNOWN_SKILLS = Object.freeze(['MongoDB', 'Express', 'React', 'Next.js', 'Node.js', 'JavaScript', 'PHP', 'Go']);

/** site = contenu courant (useSite) ; sans lui (prerendu), le snapshot fige via PROFILE. */
export function personLd(site) {
  const base = siteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': base ? `${base}/#person` : undefined,
    name: PROFILE.name,
    url: base || undefined,
    knowsAbout: [...KNOWN_SKILLS],
    sameAs: (site ? selectSocial(site) : PROFILE.social).map((s) => safeHttpUrl(s.url)).filter(Boolean),
  };
}

export function projectLd(project, lang) {
  const base = siteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: project.title[lang],
    description: project.summary?.[lang] || undefined,
    inLanguage: lang,
    url: base ? pageUrl(base, lang, `/projects/${project.slug}`) : undefined,
    keywords: project.stack?.length ? project.stack.join(', ') : undefined,
    sameAs: project.repos?.map(safeHttpUrl).filter(Boolean).length ? project.repos.map(safeHttpUrl).filter(Boolean) : undefined,
    author: { '@type': 'Person', name: PROFILE.name, ...(base ? { '@id': `${base}/#person` } : {}) },
  };
}

/** Serialisation sure pour <script> : "<" echappe, champs undefined retires par JSON.stringify. */
export const serializeLd = (data) => JSON.stringify(data).replace(/</g, '\\u003c');
