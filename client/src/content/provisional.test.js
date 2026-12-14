import { describe, expect, it } from 'vitest';
import { CATALOG, NAMESPACES } from '../i18n/catalog.js';
import { PROVISIONAL, PROVISIONAL_PAGES, isProvisional } from './provisional.js';

// Sources de production (hors tests et hors le registre lui-meme), lues en texte brut.
const sources = import.meta.glob(['../**/*.{js,jsx}', '!../**/*.test.*', '!./provisional.js'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const declared = new Set(PROVISIONAL.map((e) => e.id));

/** ids utilises dans le code : <Provisional id="x.y"/> ou isProvisional('x.y'). */
function idsUsedInSources() {
  const used = new Map();
  const re = /<Provisional\s+id=["']([\w.-]+)["']|isProvisional\(\s*["']([\w.-]+)["']\s*\)/g;
  for (const [file, text] of Object.entries(sources)) {
    for (const m of text.matchAll(re)) used.set(m[1] ?? m[2], file);
  }
  return used;
}

/** ids implicites des locales : cle "provisional.bio" du namespace about -> "contact.email". */
function idsInLocales() {
  const ids = new Map();
  for (const lang of Object.keys(CATALOG)) {
    for (const ns of NAMESPACES) {
      for (const key of Object.keys(CATALOG[lang][ns])) {
        if (key.startsWith('provisional.')) ids.set(`${ns}.${key.slice('provisional.'.length)}`, `${ns}.${lang}.js`);
      }
    }
  }
  return ids;
}

describe('registre des textes provisoires', () => {
  it('chaque entree a un id unique <page>.<cle>, une page connue et une description', () => {
    expect(declared.size).toBe(PROVISIONAL.length);
    for (const e of PROVISIONAL) {
      expect(PROVISIONAL_PAGES).toContain(e.page);
      expect(e.id.startsWith(`${e.page}.`)).toBe(true);
      expect(e.needs.trim().length).toBeGreaterThan(10);
    }
  });

  it('texte provisoire non declare : tout id utilise dans le code est declare', () => {
    const undeclared = [...idsUsedInSources()].filter(([id]) => !declared.has(id)).map(([id, f]) => `${id} (${f})`);
    expect(undeclared).toEqual([]);
  });

  it('texte provisoire non declare : toute cle de locale provisional.* est declaree', () => {
    const undeclared = [...idsInLocales()].filter(([id]) => !declared.has(id)).map(([id, f]) => `${id} (${f})`);
    expect(undeclared).toEqual([]);
  });

  it('pas d entree orpheline : chaque entree est utilisee dans le code ou une locale', () => {
    const used = idsUsedInSources();
    const inLocales = idsInLocales();
    const orphans = [...declared].filter((id) => !used.has(id) && !inLocales.has(id));
    expect(orphans).toEqual([]);
  });

  it('chaque entree est a la fois rendue (composant) et portee par une locale fr et en', () => {
    const used = idsUsedInSources();
    for (const e of PROVISIONAL) {
      const [ns, key] = [e.page, e.id.slice(e.page.length + 1)];
      expect(used.has(e.id), `${e.id} non rendu`).toBe(true);
      for (const lang of Object.keys(CATALOG)) {
        expect(CATALOG[lang][ns][`provisional.${key}`], `${e.id} (${lang})`).toBeTypeOf('string');
      }
    }
  });

  it('isProvisional reflete le registre', () => {
    expect(isProvisional('contact.email')).toBe(true);
    expect(isProvisional('about.inconnu')).toBe(false);
  });
});

describe('garde-fou faits inventes (textes provisoires)', () => {
  it('aucun texte provisoire ne contient annee, e-mail, telephone ou chiffre', () => {
    for (const lang of Object.keys(CATALOG)) {
      for (const ns of NAMESPACES) {
        for (const [k, v] of Object.entries(CATALOG[lang][ns])) {
          if (!k.startsWith('provisional.')) continue;
          expect(v, `${ns}.${k} (${lang})`).not.toMatch(/\d|@/);
        }
      }
    }
  });
});
