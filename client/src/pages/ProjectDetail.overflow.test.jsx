// @vitest-environment node
// T8.10 : verification sur le build prerendu (client/dist), pas sur un rendu jsdom tautologique.
// Chaque fiche projet publiee (fr + en) doit avoir un unique h1 avec `break-words` (coupure des mots longs a 360 px).
// Ignore si client/dist est absent (build non lance) ; la mesure reelle de scrollWidth reste manuelle (navigateur).
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const snapshot = JSON.parse(readFileSync(fileURLToPath(new URL('../content/projects.snapshot.json', import.meta.url)), 'utf8'));
const slugs = snapshot.filter((p) => p.published !== false).map((p) => p.slug);
const cases = ['fr', 'en'].flatMap((lang) => slugs.map((slug) => [`${lang}/projects/${slug}`]));
const built = existsSync(`${dist}fr/projects/${slugs[0]}/index.html`);

describe('ProjectDetail : debordement horizontal a 360 px / texte x2 (T8.10, build prerendu)', () => {
  it('le snapshot liste au moins une fiche', () => expect(slugs.length).toBeGreaterThan(0));
  it.skipIf(!built).each(cases)('%s : le h1 de la fiche prerendue porte break-words', (route) => {
    const html = readFileSync(`${dist}${route}/index.html`, 'utf8');
    const h1s = [...html.matchAll(/<h1\b([^>]*)>/g)];
    expect(h1s).toHaveLength(1);
    expect(h1s[0][1]).toMatch(/class="[^"]*\bbreak-words\b/);
  });
});
