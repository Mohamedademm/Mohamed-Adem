import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import snapshot from '../content/projects.snapshot.json';
import { PROFILE } from '../content/profile.js';
import { buildRobots, buildSitemap, resolveBase } from '../../../scripts/gen-sitemap.mjs';
import { KNOWN_SKILLS, personLd, projectLd, serializeLd } from './jsonld.js';
import { META } from './meta.js';

const BASE = 'https://site.example.invalid';
const ROUTES = ['/fr/', '/fr/about/', '/fr/projects/', '/fr/contact/', '/fr/projects/cafe-arabesque/', '/zzz-inconnue'];

const head = (sel) => [...document.head.querySelectorAll(sel)];
const ld = () => head('script[type="application/ld+json"]').flatMap((s) => JSON.parse(s.textContent));
const robotsContent = () => head('meta[name="robots"]')[0]?.getAttribute('content') ?? '';

async function visit(path) {
  cleanup();
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { level: 1 });
  await waitFor(() => expect(document.title).not.toBe(''));
  if (path === '/fr/projects/cafe-arabesque/') await waitFor(() => expect(document.title).toMatch(/^Café Arabesque/i));
  return document.title;
}

beforeEach(() => {
  localStorage.clear();
  HTMLCanvasElement.prototype.getContext = () => null; // jsdom n'implemente pas canvas
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubEnv('VITE_SITE_URL', BASE);
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('reseau coupe'))),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Seo : meta par route', () => {
  it('title unique par route', async () => {
    const titles = [];
    for (const r of ROUTES) titles.push(await visit(r));
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('hreflang fr/en/x-default, og:type website, canonical localise sans query', async () => {
    for (const r of ROUTES.filter((p) => p !== '/zzz-inconnue')) {
      await visit(r);
      expect(head('link[rel="alternate"]').map((l) => l.getAttribute('hreflang')).sort(), r).toEqual(['en', 'fr', 'x-default']);
      expect(head('meta[property="og:type"]'), r).toHaveLength(1);
      expect(head('meta[property="og:type"]')[0].getAttribute('content'), r).toBe('website');
      expect(head('link[rel="canonical"]'), r).toHaveLength(1);
      expect(head('link[rel="canonical"]')[0].getAttribute('href')).toBe(`${BASE}${r}`);
      expect(head('meta[name="description"]')[0].getAttribute('content').length).toBeGreaterThan(20);
    }
  });

  it('404 noindex, sans canonical', async () => {
    await visit('/zzz-inconnue');
    expect(robotsContent()).toMatch(/noindex/);
    expect(head('link[rel="canonical"]')).toHaveLength(0);
  });

  it('slug de projet inconnu : 404 noindex', async () => {
    await visit('/fr/projects/nexiste-pas/');
    await waitFor(() => expect(robotsContent()).toMatch(/noindex/));
  });

  it('pages indexables : robots index', async () => {
    await visit('/fr/about/');
    expect(robotsContent()).toMatch(/^index/);
  });

  it('sans VITE_SITE_URL : aucun canonical (pas de faux)', async () => {
    vi.stubEnv('VITE_SITE_URL', '');
    await visit('/fr/about/');
    expect(head('link[rel="canonical"]')).toHaveLength(0);
    expect(head('link[rel="alternate"]')).toHaveLength(0);
  });

  it('le titre suit la langue (EN)', async () => {
    await visit('/en/about/');
    expect(document.title).toBe(META.about.en.title);
    expect(document.head.querySelector('meta[property="og:locale"]').getAttribute('content')).toBe('en_US');
  });

  it('nettoie le <head> au demontage', async () => {
    await visit('/fr/about/');
    cleanup();
    expect(head('[data-seo]')).toHaveLength(0);
  });
});

describe('JSON-LD', () => {
  const ALLOWED_PERSON = ['@context', '@type', '@id', 'name', 'url', 'knowsAbout', 'sameAs'];

  it('JSON-LD Person ne contient que des faits connus', () => {
    const p = JSON.parse(JSON.stringify(personLd()));
    expect(Object.keys(p).every((k) => ALLOWED_PERSON.includes(k))).toBe(true);
    expect(p.name).toBe('BEN AMARA Mohamed');
    expect(p.sameAs).toEqual(PROFILE.social.map((s) => s.url));
    expect(p.sameAs).toEqual([
      'https://github.com/Mohamedademm',
      'https://www.linkedin.com/in/mohamed-adem-20mt047147',
      'https://www.instagram.com/adem.mohamed0',
    ]);
    expect(p.knowsAbout).toEqual([...KNOWN_SKILLS]);
    expect(JSON.stringify(p)).not.toMatch(/jobTitle|email|telephone|worksFor|alumniOf|birth|address/);
  });

  it('Person sans URL de site : pas de url ni @id', () => {
    vi.stubEnv('VITE_SITE_URL', '');
    const p = JSON.parse(JSON.stringify(personLd()));
    expect(p.url).toBeUndefined();
    expect(p['@id']).toBeUndefined();
  });

  it('la page Accueil publie un JSON-LD parseable de type Person', async () => {
    await visit('/fr/');
    expect(ld().map((d) => d['@type'])).toEqual(['Person']);
  });

  it('la page projet publie un CreativeWork fidele au snapshot', async () => {
    await visit('/fr/projects/cafe-arabesque/');
    const work = ld().find((d) => d['@type'] === 'CreativeWork');
    const src = snapshot.find((p) => p.slug === 'cafe-arabesque');
    expect(work.name).toBe(src.title.fr);
    expect(work.url).toBe(`${BASE}/fr/projects/cafe-arabesque/`);
    expect(work.sameAs).toEqual(src.repos);
    expect(work.keywords).toBe(src.stack.join(', '));
    expect(work.author.name).toBe('BEN AMARA Mohamed');
  });

  it('projectLd : un CreativeWork par projet du snapshot, sans champ vide', () => {
    for (const p of snapshot) {
      const w = JSON.parse(JSON.stringify(projectLd(p, 'fr')));
      expect(w['@type']).toBe('CreativeWork');
      expect(Object.values(w).every((v) => v !== '' && v !== null)).toBe(true);
    }
  });

  it('echappe "<" pour ne pas fermer le <script>', () => {
    expect(serializeLd([{ a: '</script><b>' }])).not.toContain('<');
  });
});

describe('sitemap et robots', () => {
  const xml = readFileSync(resolve(process.cwd(), 'public/sitemap.xml'), 'utf8');
  const robots = readFileSync(resolve(process.cwd(), 'public/robots.txt'), 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

  it('sitemap a 9 projets egaux au snapshot (par langue)', () => {
    const slugs = locs.filter((l) => l.includes('/fr/projects/') && !l.endsWith('/fr/projects/')).map((l) => l.split('/projects/')[1].replace(/\/$/, ''));
    expect(slugs).toHaveLength(9);
    expect([...slugs].sort()).toEqual(snapshot.map((p) => p.slug).sort());
  });

  it('sitemap contient les pages statiques', () => {
    for (const l of ['fr', 'en']) for (const p of ['', 'about/', 'projects/', 'contact/']) expect(locs.some((x) => x.endsWith(`/${l}/${p}`)), `${l}/${p}`).toBe(true);
    expect(locs.some((l) => /^https?:\/\/[^/]+\/?$/.test(l))).toBe(false); // la racine redirige : hors sitemap
  });

  it('robots.txt : /api/ et /admin sont interdits (le modele de gen-sitemap aussi), pointe le sitemap', () => {
    expect([...robots.matchAll(/^Disallow:\s*(\S+)$/gm)].map((m) => m[1])).toEqual(['/api/', '/admin']);
    expect(buildRobots(BASE)).toContain('Disallow: /admin\n');
    expect(robots).toMatch(/^Sitemap: https?:\/\/\S+\/sitemap\.xml$/m);
  });

  it('buildSitemap, buildRobots, resolveBase', () => {
    expect(buildSitemap(['a', 'b'], BASE).match(/<loc>/g)).toHaveLength(14);
    expect(buildRobots(BASE)).toContain(`Sitemap: ${BASE}/sitemap.xml`);
    expect(resolveBase('pas une url')).toBe('https://example.invalid');
    expect(resolveBase(`${BASE}/`)).toBe(BASE);
  });
});

describe('meta : parite', () => {
  it('chaque route a un titre et une description en fr et en, titres distincts', () => {
    for (const l of ['fr', 'en']) {
      const titles = [];
      for (const [k, v] of Object.entries(META)) {
        expect(v[l]?.title, `${k}.${l}`).toBeTruthy();
        expect(v[l]?.description, `${k}.${l}`).toBeTruthy();
        titles.push(v[l].title);
      }
      expect(new Set(titles).size, l).toBe(titles.length);
    }
  });
});
