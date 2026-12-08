import { afterEach, describe, expect, it, vi } from 'vitest';
import snapshot from '../content/projects.snapshot.json';
import { buildHead } from './head.js';
import { pagePath, pageUrl } from './urls.js';

const BASE = 'https://site.example.invalid';
const PATHS = ['/', '/about', '/projects', '/contact', ...snapshot.map((p) => `/projects/${p.slug}`)];
const LANGS = ['fr', 'en'];

const link = (tags, rel, hreflang) => tags.filter((t) => t.tag === 'link' && t.attrs.rel === rel && (hreflang === undefined || t.attrs.hreflang === hreflang));
const meta = (tags, key, val) => tags.find((t) => t.tag === 'meta' && t.attrs[key] === val)?.attrs.content;
const head = (lang, path, extra = {}) => buildHead({ route: path === '/' ? 'home' : path.split('/')[1], lang, path, base: BASE, ...extra });

afterEach(() => vi.unstubAllEnvs());

describe('head : hreflang et canonical', () => {
  it('hreflang reciproque sur toutes les routes', () => {
    for (const path of PATHS) {
      const sets = LANGS.map((l) =>
        Object.fromEntries(
          link(head(l, path), 'alternate')
            .filter((t) => t.attrs.hreflang)
            .map((t) => [t.attrs.hreflang, t.attrs.href]),
        ),
      );
      // les deux langues publient exactement le meme jeu fr / en / x-default (reciprocite + auto-reference)
      expect(sets[0], path).toEqual(sets[1]);
      expect(Object.keys(sets[0]).sort(), path).toEqual(['en', 'fr', 'x-default']);
      expect(sets[0].fr, path).toBe(pageUrl(BASE, 'fr', path));
      expect(sets[0].en, path).toBe(pageUrl(BASE, 'en', path));
    }
  });

  it('canonical egal au hreflang de la langue, avec slash final et sans query', () => {
    for (const path of PATHS)
      for (const l of LANGS) {
        const tags = head(l, path);
        const canon = link(tags, 'canonical');
        expect(canon, `${l} ${path}`).toHaveLength(1);
        expect(canon[0].attrs.href).toBe(link(tags, 'alternate', l)[0].attrs.href);
        expect(canon[0].attrs.href).toBe(`${BASE}${pagePath(l, path)}`);
        expect(canon[0].attrs.href.endsWith('/')).toBe(true);
        expect(meta(tags, 'property', 'og:url')).toBe(canon[0].attrs.href);
      }
  });

  it('x-default vers /fr/', () => {
    expect(link(head('en', '/about'), 'alternate', 'x-default')[0].attrs.href).toBe(`${BASE}/fr/about/`);
    expect(link(head('fr', '/'), 'alternate', 'x-default')[0].attrs.href).toBe(`${BASE}/fr/`);
  });

  it('og:locale + og:locale:alternate, og:image absolu avec alt, twitter large', () => {
    const t = head('en', '/about');
    expect(meta(t, 'property', 'og:locale')).toBe('en_US');
    expect(meta(t, 'property', 'og:locale:alternate')).toBe('fr_FR');
    expect(meta(t, 'property', 'og:image')).toBe(`${BASE}/og/default.jpg`);
    expect(meta(t, 'property', 'og:image:alt')).toBeTruthy();
    expect(meta(t, 'name', 'twitter:card')).toBe('summary_large_image');
  });

  it('noindex force si VITE_NOINDEX', () => {
    expect(meta(head('fr', '/about'), 'name', 'robots')).toBe('index, follow');
    vi.stubEnv('VITE_NOINDEX', '1');
    const t = head('fr', '/about');
    expect(meta(t, 'name', 'robots')).toMatch(/^noindex/);
    expect(link(t, 'canonical')).toHaveLength(0);
  });

  it('page noindex (404) : ni canonical ni hreflang ; sans base : aucun lien absolu', () => {
    const nf = head('fr', '/', { route: 'notFound', noindex: true });
    expect(meta(nf, 'name', 'robots')).toMatch(/^noindex/);
    expect(link(nf, 'canonical')).toHaveLength(0);
    expect(link(nf, 'alternate')).toHaveLength(0);
    const nobase = buildHead({ route: 'about', lang: 'fr', path: '/about', base: '' });
    expect(link(nobase, 'canonical')).toHaveLength(0);
    expect(link(nobase, 'alternate')).toHaveLength(0);
  });

  it('racine : canonical /fr/, pas de hreflang, repli meta refresh demande', () => {
    const t = buildHead({ route: 'root', lang: 'fr', path: '/', base: BASE, root: true, refresh: true });
    expect(link(t, 'canonical')[0].attrs.href).toBe(`${BASE}/fr/`);
    expect(link(t, 'alternate')).toHaveLength(0);
    expect(t.find((x) => x.tag === 'meta' && x.attrs['http-equiv'] === 'refresh')?.attrs.content).toMatch(/url=\/fr\/$/);
  });
});
