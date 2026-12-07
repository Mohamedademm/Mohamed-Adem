import { describe, expect, it } from 'vitest';
import { PROFILE } from './profile.js';
import { CATALOG, NAMESPACES } from '../i18n/catalog.js';
import { safeHttpUrl } from './safeUrl.js';

describe('safeHttpUrl', () => {
  it.each(['https://github.com/Mohamedademm/x', 'http://localhost:3000/a?b=1', '  https://exemple.test/ '])('accepte %s', (u) => {
    expect(safeHttpUrl(u)).toBe(u.trim());
  });
  it.each([
    'javascript:alert(1)',
    ' JavaScript:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:x',
    'file:///etc/passwd',
    '//evil.test/x',
    '/relatif',
    '',
    '   ',
    null,
    undefined,
    42,
    {},
  ])('refuse %j', (u) => {
    expect(safeHttpUrl(u)).toBeNull();
  });
});

describe('profil : intitule et textes', () => {
  it('l intitule du profil est celui de home.lead et du pied de page (fr et en)', () => {
    for (const lang of ['fr', 'en']) {
      expect(CATALOG[lang].home.lead).toBe(PROFILE.headline[lang]);
      expect(CATALOG[lang].common['footer.tagline']).toBe(PROFILE.headline[lang]);
    }
  });
  it('aucun texte "a venir" hors des cles provisional.* (anti coming-soon)', () => {
    const soon = /coming soon|à venir|a venir|bientôt|prochainement|will be added|sera ajout|placeholder|provisoire/i;
    const bad = [];
    for (const lang of Object.keys(CATALOG)) {
      for (const ns of NAMESPACES) {
        for (const [k, v] of Object.entries(CATALOG[lang][ns])) {
          if (!k.startsWith('provisional.') && !k.startsWith('badge.') && soon.test(v)) bad.push(`${ns}.${k} (${lang})`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
  it('les cles provisional.* n incluent pas le prefixe visible (il est ajoute en DEV seulement)', () => {
    for (const lang of Object.keys(CATALOG)) {
      for (const ns of NAMESPACES) {
        for (const [k, v] of Object.entries(CATALOG[lang][ns])) {
          if (k.startsWith('provisional.')) expect(v, `${ns}.${k} (${lang})`).not.toMatch(/Texte provisoire|Placeholder text/i);
        }
      }
    }
  });
});
