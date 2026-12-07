import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('CLS : fallback des routes lazy et cartes projet', () => {
  it('le pied de page est masque (sans perdre sa place) tant que le fallback aria-busy est affiche', () => {
    expect(read('./base.css')).toMatch(/main:has\(\[aria-busy='true'\]\)\s*\+\s*footer\s*\{[^}]*visibility:\s*hidden/);
  });

  it("le fallback n'impose pas de hauteur arbitraire et respecte reduced-motion", () => {
    const app = read('../App.jsx');
    const fb = app.slice(app.indexOf('function PageFallback'), app.indexOf('const page ='));
    expect(fb).not.toMatch(/min-h-\[/);
    expect(fb).toContain('aria-busy="true"');
    expect(fb).toContain('motion-reduce:animate-none');
  });

  it('le lien-titre des cartes projet fait au moins 44 px de haut (min-h-touch)', () => {
    expect(read('../components/projects/ProjectCard.jsx')).toMatch(/<Link[^>]*className="[^"]*min-h-touch/s);
  });
});
