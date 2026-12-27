// @vitest-environment node
import { describe, expect, it } from 'vitest';
import snapshot from '../content/projects.snapshot.json';
import { buildRobots, buildSitemap } from '../../../scripts/gen-sitemap.mjs';

const BASE = 'https://site.example.invalid';
const slugs = snapshot.map((p) => p.slug);
const xml = buildSitemap(slugs, BASE);
const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => ({
  loc: m[1].match(/<loc>([^<]+)<\/loc>/)[1],
  alts: Object.fromEntries([...m[1].matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((a) => [a[1], a[2]])),
}));

describe('sitemap avec alternates', () => {
  it('xmlns:xhtml declare et 2 x (5 pages + projets) entrees', () => {
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(entries).toHaveLength(2 * (5 + slugs.length));
  });

  it('chaque loc a ses alternates reciproques', () => {
    const byLoc = new Map(entries.map((e) => [e.loc, e]));
    for (const e of entries) {
      expect(Object.keys(e.alts).sort(), e.loc).toEqual(['en', 'fr', 'x-default']);
      expect(Object.values(e.alts), e.loc).toContain(e.loc); // auto-reference
      expect(e.alts['x-default']).toBe(e.alts.fr);
      for (const l of ['fr', 'en']) {
        const other = byLoc.get(e.alts[l]);
        expect(other, `${e.loc} -> ${l}`).toBeTruthy();
        expect(other.alts).toEqual(e.alts); // reciprocite : meme jeu des deux cotes
      }
      expect(e.loc.endsWith('/')).toBe(true);
    }
  });

  it('aucun /admin, aucune racine nue, robots : /admin interdit', () => {
    expect(entries.some((e) => e.loc.includes('/admin'))).toBe(false);
    expect(entries.some((e) => e.loc === `${BASE}/`)).toBe(false);
    expect(buildRobots(BASE)).toContain('Disallow: /admin\n');
  });

  it('robots : /api/ et /admin interdits en mode indexable', () => {
    const r = buildRobots(BASE);
    expect(r).toMatch(/^Disallow: \/api\/$/m);
    expect(r).toMatch(/^Disallow: \/admin$/m);
    expect(r).not.toMatch(/^Disallow: \/$/m);
  });

  it('D4 noindex : sitemap vide et Disallow: / (+ /api/ et /admin)', () => {
    expect(buildSitemap(slugs, BASE, { noindex: true })).not.toContain('<loc>');
    const r = buildRobots(BASE, { noindex: true });
    expect(r).toMatch(/^Disallow: \/$/m);
    expect(r).toMatch(/^Disallow: \/api\/$/m);
    expect(r).toMatch(/^Disallow: \/admin$/m);
  });
});
