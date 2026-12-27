// Genere client/public/sitemap.xml et client/public/robots.txt depuis le seed serveur (source de verite).
// Usage : VITE_SITE_URL=https://exemple.tld node scripts/gen-sitemap.mjs   (aucun acces reseau)
// Sans VITE_SITE_URL : hote factice https://example.invalid (provisoire : a fournir par Mohamed).
// ALLOW_PROVISIONAL=1 (D4) : sitemap vide et "Disallow: /" (rien n'est indexable tant que du contenu est provisoire).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import process from 'node:process';
import { LANGS } from '../client/src/i18n/langs.js';
import { alternatesFor, pageUrl } from '../client/src/seo/urls.js';
import { projectsSeed } from '../server/src/seed/projects.seed.js';

export const PLACEHOLDER_HOST = 'https://example.invalid';
// Chemins logiques (sans langue) : '/' = accueil (/fr/ et /en/). La racine "/" du site (redirection) et /admin n'y figurent jamais.
export const STATIC_PATHS = ['/', '/about', '/projects', '/contact', '/resume'];

export function resolveBase(raw) {
  const v = String(raw ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[^\s/]+(\/[^\s]*)?$/.test(v) ? v : PLACEHOLDER_HOST;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Une entree par page x langue, chacune avec ses alternates (fr, en, x-default). noindex (D4) : sitemap vide. */
export function buildSitemap(slugs, base, { noindex = false } = {}) {
  const paths = [...STATIC_PATHS, ...slugs.map((s) => `/projects/${s}`)];
  const urls = noindex
    ? []
    : paths.flatMap((p) =>
        LANGS.map((l) => {
          const alts = alternatesFor(base, p)
            .map((a) => `    <xhtml:link rel="alternate" hreflang="${esc(a.hreflang)}" href="${esc(a.href)}" />`)
            .join('\n');
          return `  <url>\n    <loc>${esc(pageUrl(base, l, p))}</loc>\n${alts}\n  </url>`;
        }),
      );
  const body = urls.length ? `${urls.join('\n')}\n` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}</urlset>\n`;
}

/** robots : /api/ et /admin interdits (sans barre finale : "/admin/" laisserait "/admin" explorable) ; noindex (D4) : tout est interdit en plus. */
export const buildRobots = (base, { noindex = false } = {}) =>
  `User-agent: *\n${noindex ? 'Disallow: /\n' : 'Allow: /\n'}Disallow: /api/\nDisallow: /admin\n\nSitemap: ${base}/sitemap.xml\n`;

/** Ecrit sitemap.xml et robots.txt dans dir (cree si besoin). Retourne le nombre d'URLs. */
export function writeSeoFiles(dir, base, opts = {}) {
  const slugs = [...projectsSeed].sort((a, b) => a.order - b.order).map((p) => p.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'sitemap.xml'), buildSitemap(slugs, base, opts), 'utf8');
  writeFileSync(join(dir, 'robots.txt'), buildRobots(base, opts), 'utf8');
  return opts.noindex ? 0 : (STATIC_PATHS.length + slugs.length) * LANGS.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = resolveBase(process.env.VITE_SITE_URL);
  const noindex = process.env.ALLOW_PROVISIONAL === '1';
  const n = writeSeoFiles(fileURLToPath(new URL('../client/public/', import.meta.url)), base, { noindex });
  process.stdout.write(`sitemap: ${n} URLs (${base})${noindex ? ' [noindex]' : ''}\n`);
}
