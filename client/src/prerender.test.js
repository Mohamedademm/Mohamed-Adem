// @vitest-environment node
// T6.1 : prerendu statique. Un build client + SSR reel (hote https factice, indexable) dans un dossier temporaire de l'OS.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, readFileSync, readdirSync, statSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertSlug, listPages, resolveInside } from '../../scripts/lib/routes.mjs';
import { projectsSeed } from '../../server/src/seed/projects.seed.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const BASE = 'https://exemple.test';
const slugs = projectsSeed.map((p) => p.slug);
let dist;
// Asynchrone : un processus lance en synchrone bloque le worker Vitest ("Timeout calling onTaskUpdate" sous charge).
const runNode = (args, options = {}) =>
  new Promise((resolve) => {
    execFile(process.execPath, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options }, (error, stdout, stderr) =>
      resolve({ status: error ? (error.code ?? 1) : 0, stdout, stderr }),
    );
  });
const read = (rel) => readFileSync(join(dist, rel), 'utf8');
const strip = (html) => html.replace(/<noscript>[\s\S]*?<\/noscript>/g, '');
const count = (html, re) => (strip(html).match(re) ?? []).length;
const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const htmlFiles = () => walk(dist).filter((f) => f.endsWith('.html')).map((f) => relative(dist, f).replace(/\\/g, '/'));

beforeAll(async () => {
  dist = mkdtempSync(join(tmpdir(), 'prerender-dist-'));
  const env = { ...process.env, VITE_SITE_URL: BASE };
  delete env.VITE_NOINDEX;
  const vite = join(root, 'node_modules/vite/bin/vite.js');
  const b = await runNode([vite, 'build', join(root, 'client'), '--outDir', dist, '--emptyOutDir', '--logLevel', 'error'], { env });
  if (b.status !== 0) throw new Error(`build client : ${b.stderr}${b.stdout}`);
  const p = await runNode([join(root, 'scripts/prerender.mjs'), dist], { env });
  if (p.status !== 0) throw new Error(`prerender : ${p.stderr}${p.stdout}`);
}, 240000);

afterAll(() => dist && rmSync(dist, { recursive: true, force: true }));

describe('prerender', () => {
  it('dist contient toutes les pages (4 x 2 + projets x 2 + 404 + racine)', () => {
    const expected = 5 * 2 + slugs.length * 2 + 3;
    expect(htmlFiles()).toHaveLength(expected);
    for (const f of ['index.html', '404.html', 'fr/index.html', 'en/about/index.html', 'fr/projects/index.html', 'en/contact/index.html', `fr/projects/${slugs[0]}/index.html`]) expect(existsSync(join(dist, f)), f).toBe(true);
  });


  it('admin/index.html : coquille SPA vide, noindex, sans redirection', () => {
    const html = read('admin/index.html');
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).not.toContain('http-equiv="refresh"');
    expect(html).toMatch(/<script type="module"[^>]*src="\/assets\//);
    expect(count(html, /<title>/g)).toBe(1);
  });

  it('chaque feuille de style est declaree une seule fois par page', () => {
    for (const f of htmlFiles()) {
      const hrefs = [...read(f).matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(hrefs).size, f + ' feuilles dupliquees').toBe(hrefs.length);
    }
  });

  it('le manifeste Vite n est pas publie dans dist', () => {
    expect(existsSync(join(dist, '.vite'))).toBe(false);
  });

  it('chaque route produit un h1 et un title uniques', () => {
    const titles = new Set();
    // La coquille admin n'a pas de contenu (rendu client) : testee a part.
    for (const f of htmlFiles().filter((x) => x !== 'admin/index.html')) {
      const lang = f.startsWith('fr/') ? 'fr' : f.startsWith('en/') ? 'en' : '-';
      const html = read(f);
      expect(count(html, /<h1[\s>]/g), `${f} h1`).toBe(1);
      expect(count(html, /<title>/g), `${f} title`).toBe(1);
      const t = /<title>([\s\S]*?)<\/title>/.exec(html)[1];
      expect(t.length, f).toBeGreaterThan(5);
      expect(titles.has(`${lang}|${t}`), `${f} titre en double : ${t}`).toBe(false);
      titles.add(`${lang}|${t}`);
    }
  });

  it('page projet : titre + resume dans le HTML sans JS', () => {
    const p = projectsSeed.find((x) => x.slug === 'smart-hand-iot');
    const html = read('fr/projects/smart-hand-iot/index.html');
    expect(html).toContain(p.title.fr);
    expect(html).toContain(p.summary.fr);
    expect(html).not.toMatch(/Chargement|Loading/);
    expect(read('en/projects/smart-hand-iot/index.html')).toContain(p.summary.en);
    expect(read('fr/projects/index.html')).toContain(p.title.fr);
    expect(read('fr/index.html')).toContain(p.title.fr);
  });

  it('chaque page indexable : html lang, description, canonical, hreflang, JSON-LD valide, aucun example.invalid', () => {
    for (const f of htmlFiles().filter((x) => /^(fr|en)\//.test(x))) {
      const html = read(f);
      const lang = f.slice(0, 2);
      expect(html, f).toContain(`<html lang="${lang}"`);
      expect(html, f).toMatch(/<meta[^>]+name="description"[^>]+content="[^"]{20,}"/);
      const path = `/${f.replace(/index\.html$/, '')}`;
      expect(html, f).toContain(`<link rel="canonical" href="${BASE}${path}"`);
      expect(count(html, /hreflang="/g), f).toBe(3);
      expect(html, f).toContain('hreflang="x-default"');
      expect(html, f).toContain('content="index, follow"');
      expect(html).not.toContain('example.invalid');
      expect(count(html, /<meta[^>]+name="description"/g), `${f} description unique`).toBe(1);
    }
    const ld = /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/.exec(read(`en/projects/${slugs[0]}/index.html`))[1];
    expect(Array.isArray(JSON.parse(ld))).toBe(true);
    expect(read('fr/index.html')).toMatch(/application\/ld\+json/);
  });

  it('une route lazy est prechargee (modulepreload) et le gabarit par defaut est remplace', () => {
    const html = read('fr/about/index.html');
    expect(html).toMatch(/<link rel="modulepreload"[^>]+href="\/assets\/About-/);
    expect(html).not.toMatch(/<h1>BEN AMARA Mohamed · Développeur/); // h1 du noscript retire
    expect(html).toContain('<noscript>');
  });

  it('404 : meta robots noindex, liens vers /fr/ et /en/, pas de canonical', () => {
    const html = read('404.html');
    expect(html).toContain('name="robots" content="noindex, follow"');
    expect(html).toContain('href="/fr/"');
    expect(html).toContain('href="/en/"');
    expect(html).not.toContain('rel="canonical"');
    expect(html).toContain('data-hydrate="0"');
  });

  it('racine : meta refresh + canonical /fr/, sans hreflang', () => {
    const html = read('index.html');
    expect(html).toContain('http-equiv="refresh" content="1;url=/fr/"');
    expect(html).toContain(`<link rel="canonical" href="${BASE}/fr/"`);
    expect(html).not.toContain('hreflang="x-default"');
    expect(html).toContain('href="/fr/"');
    expect(html).toContain('href="/en/"');
  });

  it('prerender refuse un dist deja prerendu', async () => {
    const r = await runNode([join(root, 'scripts/prerender.mjs'), dist], { env: { ...process.env, VITE_SITE_URL: BASE } });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/prerendu/);
  }, 60000);
});

describe('routes.mjs', () => {
  it('slug hostile ../ refuse (et tout slug hors ^[a-z0-9-]+$)', () => {
    for (const bad of ['../x', '..', 'a/b', 'A', '', 'a b', 'x\\y', '..%2f']) {
      expect(() => assertSlug(bad), bad).toThrow(/slug/i);
      expect(() => listPages([bad]), bad).toThrow(/slug/i);
    }
    expect(() => assertSlug('smart-hand-iot')).not.toThrow();
  });

  it('sortie confinee a dist', () => {
    const d = join(tmpdir(), 'x-dist');
    expect(resolveInside(d, 'fr/index.html')).toBe(join(d, 'fr', 'index.html'));
    for (const bad of ['../evil.html', 'fr/../../evil.html', '/etc/passwd', 'C:\\evil.html']) expect(() => resolveInside(d, bad), bad).toThrow(/dist/);
    for (const page of listPages(slugs)) expect(() => resolveInside(d, page.file), page.file).not.toThrow();
  });

  it('listPages : 4 x 2 + projets x 2 + 404 + racine', () => {
    expect(listPages(['a-b'])).toHaveLength(10 + 2 + 2);
  });
});
