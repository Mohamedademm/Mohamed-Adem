import { describe, expect, it } from 'vitest';
import { fromSite, strip, toPayload, validateSection } from './site.js';

describe('validation du contenu (miroir de confort du serveur)', () => {
  it('le nom du profil est obligatoire', () => {
    expect(validateSection('profile', { name: ' ', headline: { fr: '', en: '' }, location: '', photoKey: '' }).name).toBe('required');
  });
  it('refuse une URL javascript: et une URL avec parametre de suivi', () => {
    const e = validateSection('social', [
      { label: 'A', url: 'javascript:alert(1)' },
      { label: 'B', url: 'https://x.test/?utm_source=a' },
      { label: 'C', url: 'https://x.test/ok' },
    ]);
    expect(e['0.url']).toBe('url');
    expect(e['1.url']).toBe('url');
    expect(e['2.url']).toBeUndefined();
  });
  it('refuse une periode invalide et une cle d\'icone invalide', () => {
    expect(validateSection('education', [{ school: 'E', degree: {}, field: {}, start: '20x', end: '', note: {} }])['0.start']).toBe('period');
    expect(validateSection('skills', [{ label: 'JS', group: 'skill', iconKey: 'Bad Key' }])['0.iconKey']).toBe('key');
  });
  it('refuse de rendre visible un e-mail vide', () => {
    const c = { email: { value: '', visible: true }, phone: { value: '', visible: false }, city: '' };
    expect(validateSection('contact', c)['email.value']).toBe('visibleNeedsValue');
  });
  it('toPayload genere les id, l\'ordre, retire les cles internes et met end a null', () => {
    const draft = fromSite('skills', [
      { id: 'react', label: 'React', group: 'skill', iconKey: 'react', order: 0 },
      { id: 'x', label: 'Vue JS', group: 'skill', iconKey: 'vue', order: 1 },
    ]);
    draft.push({ _k: 'n', label: 'Vue JS', group: 'tool', iconKey: 'vue' });
    const out = toPayload('skills', [draft[1], draft[0], draft[2]]);
    expect(out.map((s) => s.order)).toEqual([0, 1, 2]);
    expect(out[2].id).toMatch(/^vue-js/);
    expect(new Set(out.map((s) => s.id)).size).toBe(3);
    expect(JSON.stringify(out)).not.toContain('_k');
    const edu = toPayload('education', [{ school: 'E', degree: {}, field: {}, start: '2020', end: '', note: {} }]);
    expect(edu[0].end).toBeNull();
  });
  it('strip retire _k : un brouillon identique n\'est pas modifie', () => {
    const a = fromSite('home', { greeting: { fr: 'a', en: 'b' }, intro: [{ fr: 'x', en: 'y' }], typed: [] });
    const b = fromSite('home', { greeting: { fr: 'a', en: 'b' }, intro: [{ fr: 'x', en: 'y' }], typed: [] });
    expect(JSON.stringify(strip(a))).toBe(JSON.stringify(strip(b)));
  });
});
