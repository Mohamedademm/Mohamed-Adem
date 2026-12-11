import { describe, expect, it } from 'vitest';
import { projectLd } from './jsonld.js';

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
