import { describe, expect, it } from 'vitest';
import { personLd, projectLd } from './jsonld.js';

describe('jsonld : sameAs filtre par safeHttpUrl', () => {
  it('projectLd retire javascript:, data: et les URL a identifiants', () => {
    const ld = projectLd({ slug: 'x', title: { fr: 'X', en: 'X' }, repos: ['javascript:alert(1)', 'https://user:pw@h.fr/', 'https://github.com/a/b'] }, 'fr');
    expect(ld.sameAs).toEqual(['https://github.com/a/b']);
  });
  it('projectLd sans repo valide : pas de sameAs', () => {
    const ld = projectLd({ slug: 'x', title: { fr: 'X', en: 'X' }, repos: ['javascript:1'] }, 'fr');
    expect(ld.sameAs).toBeUndefined();
  });
});

describe('jsonld : Person sans donnee de contact (T9.13)', () => {
  it('JSON-LD sans telephone ni e-mail', () => {
    const txt = JSON.stringify(personLd());
    for (const k of ['email', 'telephone', 'phone', 'mailto:', 'tel:']) expect(txt).not.toContain(k);
    expect(txt).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
    expect(txt).not.toMatch(/\+?\d[\d .-]{8,}\d/);
  });
  it('Person : nom et sameAs en https propre (sans igsh, utm_, identifiants)', () => {
    const ld = personLd();
    expect(ld['@type']).toBe('Person');
    expect(ld.name).toBeTruthy();
    expect(ld.sameAs.length).toBeGreaterThan(0);
    for (const u of ld.sameAs) {
      expect(u).toMatch(/^https:\/\//);
      expect(u).not.toMatch(/igsh=|utm_|@[^/]*\//);
    }
  });
  it('Person : aucune chaine S0umyajit', () => {
    expect(JSON.stringify(personLd())).not.toContain('S0umyajit');
  });
});
