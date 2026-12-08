import { PROFILE } from '../content/profile.js';
import { siteUrl } from './site.js';
import { pageUrl } from './urls.js';

// Technologies connues (aucun jobTitle, e-mail, telephone, employeur ni diplome : non fournis, donc non inventes).
export const KNOWN_SKILLS = Object.freeze(['MongoDB', 'Express', 'React', 'Next.js', 'Node.js', 'JavaScript', 'PHP', 'Go']);

export function personLd() {
  const base = siteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': base ? `${base}/#person` : undefined,
    name: PROFILE.name,
    url: base || undefined,
    knowsAbout: [...KNOWN_SKILLS],
    sameAs: PROFILE.social.map((s) => s.url),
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
    sameAs: project.repos?.length ? [...project.repos] : undefined,
    author: { '@type': 'Person', name: PROFILE.name, ...(base ? { '@id': `${base}/#person` } : {}) },
  };
}

/** Serialisation sure pour <script> : "<" echappe, champs undefined retires par JSON.stringify. */
export const serializeLd = (data) => JSON.stringify(data).replace(/</g, '\\u003c');
