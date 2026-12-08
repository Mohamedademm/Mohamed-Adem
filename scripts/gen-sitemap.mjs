// Genere client/public/sitemap.xml et client/public/robots.txt depuis le seed serveur (source de verite).
// Usage : VITE_SITE_URL=https://exemple.tld node scripts/gen-sitemap.mjs   (aucun acces reseau)
// Sans VITE_SITE_URL : hote factice https://example.invalid (provisoire : a fournir par Mohamed).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import process from 'node:process';
import { projectsSeed } from '../server/src/seed/projects.seed.js';

export const PLACEHOLDER_HOST = 'https://example.invalid';
export const STATIC_PATHS = ['/', '/about', '/projects', '/contact'];

export function resolveBase(raw) {
  const v = String(raw ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[^\s/]+(\/[^\s]*)?$/.test(v) ? v : PLACEHOLDER_HOST;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function buildSitemap(slugs, base) {
  const paths = [...STATIC_PATHS, ...slugs.map((s) => `/projects/${s}`)];
  const urls = paths.map((p) => `  <url><loc>${esc(`${base}${p}`)}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export const buildRobots = (base) => `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${base}/sitemap.xml\n`;

/** Ecrit sitemap.xml et robots.txt dans dir (cree si besoin). Retourne le nombre d'URLs. */
export function writeSeoFiles(dir, base) {
  const slugs = [...projectsSeed].sort((a, b) => a.order - b.order).map((p) => p.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'sitemap.xml'), buildSitemap(slugs, base), 'utf8');
  writeFileSync(join(dir, 'robots.txt'), buildRobots(base), 'utf8');
  return STATIC_PATHS.length + slugs.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = resolveBase(process.env.VITE_SITE_URL);
  const n = writeSeoFiles(fileURLToPath(new URL('../client/public/', import.meta.url)), base);
  process.stdout.write(`sitemap: ${n} URLs (${base})
`);
}
