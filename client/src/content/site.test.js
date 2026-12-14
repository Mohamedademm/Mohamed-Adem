import { describe, expect, it } from 'vitest';
import { CATALOG, NAMESPACES } from '../i18n/catalog.js';
import '../admin/registerLocales.js';
import { PROFILE } from './profile.js';
import { pick, sanitizeSite, selectSkills, selectSocial } from './site.js';
import snapshot from './site.snapshot.json';

describe('selecteurs', () => {
  it('pick : langue demandee, repli sur l autre langue si vide, chaine vide sinon', () => {
    expect(pick({ fr: 'a', en: 'b' }, 'en')).toBe('b');
    expect(pick({ fr: 'a', en: '' }, 'en')).toBe('a');
    expect(pick(undefined, 'fr')).toBe('');
    expect(pick('texte', 'fr')).toBe('texte');
  });

  it('selectSocial : tri par order, URL non http(s) ecartees', () => {
    const site = { social: [
      { id: 'b', label: 'B', url: 'https://b.example/', order: 2 },
      { id: 'x', label: 'X', url: 'javascript:alert(1)', order: 0 },
      { id: 'a', label: 'A', url: 'https://a.example/', order: 1 },
    ] };
    expect(selectSocial(site).map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('selectSkills : filtre par groupe et trie par order', () => {
    const site = { skills: [
      { id: 'c', label: 'C', group: 'tool', iconKey: 'c', order: 0 },
      { id: 'b', label: 'B', group: 'skill', iconKey: 'b', order: 5 },
      { id: 'a', label: 'A', group: 'skill', iconKey: 'a', order: 1 },
    ] };
    expect(selectSkills(site, 'skill').map((s) => s.id)).toEqual(['a', 'b']);
    expect(selectSkills(site, 'tool').map((s) => s.id)).toEqual(['c']);
  });

  it('sanitizeSite ne mute pas son entree', () => {
    const raw = JSON.parse(JSON.stringify(snapshot));
    raw.social.push({ id: 'z', label: 'Z', url: 'javascript:1', order: 9 });
    const before = JSON.stringify(raw);
    sanitizeSite(raw);
    expect(JSON.stringify(raw)).toBe(before);
  });
});

describe('profile.js (alias)', () => {
  it('PROFILE vient du snapshot : nom, intitule et liens identiques', () => {
    expect(PROFILE.name).toBe(snapshot.profile.name);
    expect(PROFILE.headline).toEqual(snapshot.profile.headline);
    expect(PROFILE.social.map((s) => s.url)).toEqual(snapshot.social.map((s) => s.url));
    expect(Object.isFrozen(PROFILE)).toBe(true);
  });
});

describe('catalogue : namespaces de la phase 9', () => {
  it('declare resume, aboutV2, adminContent, adminCv, adminBackup, en fr et en', () => {
    for (const ns of ['resume', 'aboutV2', 'adminContent', 'adminCv', 'adminBackup']) {
      expect(NAMESPACES, ns).toContain(ns);
      expect(CATALOG.fr[ns], `fr.${ns}`).toBeTypeOf('object');
      expect(CATALOG.en[ns], `en.${ns}`).toBeTypeOf('object');
    }
  });
});
