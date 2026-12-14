// Liste des pages a prerendre et garde-fous de chemin. Node pur (aucun import.meta.env, aucun import client).
import { isAbsolute, join, resolve, sep } from 'node:path';

export const LANGS = ['fr', 'en'];
export const STATIC_PATHS = ['/', '/about', '/projects', '/contact', '/resume'];
export const SLUG_RE = /^[a-z0-9-]+$/;

/** Un slug sert de nom de dossier : tout ce qui sort de ^[a-z0-9-]+$ (dont "..", "/", "\\") fait echouer le build. */
export function assertSlug(slug) {
  if (typeof slug !== 'string' || !SLUG_RE.test(slug)) throw new Error(`slug invalide : ${JSON.stringify(slug)}`);
  return slug;
}

/** Chemin absolu de rel dans dist ; refuse tout ce qui en sort (.., chemin absolu, lecteur). */
export function resolveInside(distDir, rel) {
  const base = resolve(distDir);
  const r = String(rel);
  const target = resolve(base, r);
  if (isAbsolute(r) || /^[a-z]:/i.test(r) || !target.startsWith(base + sep)) throw new Error(`ecriture hors de dist refusee : ${r}`);
  return target;
}

/** Pages : { url, file, kind } ; url = chemin public (slash final), file = chemin relatif dans dist. */
export function listPages(slugs) {
  slugs.forEach(assertSlug);
  const pages = [];
  for (const lang of LANGS) {
    for (const p of STATIC_PATHS) {
      const sub = p === '/' ? '' : `${p.slice(1)}/`;
      pages.push({ url: `/${lang}/${sub}`, file: `${lang}/${sub}index.html`, kind: 'page' });
    }
    for (const s of slugs) pages.push({ url: `/${lang}/projects/${s}/`, file: join(lang, 'projects', s, 'index.html').replace(/\\/g, '/'), kind: 'page' });
  }
  pages.push({ url: '/404/', file: '404.html', kind: '404' });
  pages.push({ url: '/', file: 'index.html', kind: 'root' });
  return pages;
}
