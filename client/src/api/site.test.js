import { afterEach, describe, expect, it, vi } from 'vitest';
import { siteSeed } from '../../../server/src/seed/site.seed.js';
import { toPublicSite } from '../../../server/src/controllers/site.js';
import snapshot from '../content/site.snapshot.json';
import { getSite } from './site.js';

afterEach(() => vi.unstubAllGlobals());

const okJson = (body) => ({ ok: true, status: 200, json: async () => body });
const stubFetch = (impl) => {
  const fn = vi.fn(impl);
  vi.stubGlobal('fetch', fn);
  return fn;
};
const apiSite = () => {
  const s = toPublicSite({ ...structuredClone(siteSeed), meta: { version: 3, updatedAt: null } });
  s.profile.name = 'Nom venu de l API';
  return s;
};

describe('snapshot', () => {
  it('snapshot sans email/phone (aucune valeur, aucune cle)', () => {
    const text = JSON.stringify(snapshot);
    expect(snapshot.contact.email).toBeUndefined();
    expect(snapshot.contact.phone).toBeUndefined();
    expect(text).not.toMatch(/"(email|phone)"/);
    expect(text).not.toMatch(/@[a-z0-9-]+\.[a-z]{2,}/i);
  });

  it('snapshot = seed public (memes sections, meme texte)', () => {
    const pub = toPublicSite({ ...structuredClone(siteSeed), meta: { version: 0, updatedAt: null } });
    for (const k of ['profile', 'home', 'about', 'skills', 'social', 'footer']) expect(snapshot[k]).toEqual(pub[k]);
    expect(snapshot.contact).toEqual({ city: pub.contact.city });
  });
});

describe('getSite', () => {
  it('succes : renvoie le corps de l API (corps verifie, pas seulement le statut)', async () => {
    const fetchFn = stubFetch(async () => okJson({ site: apiSite() }));
    const site = await getSite();
    expect(site.profile.name).toBe('Nom venu de l API');
    expect(fetchFn.mock.calls[0][0]).toBe('/api/site');
  });

  it('repli snapshot si fetch rejette', async () => {
    stubFetch(async () => {
      throw new TypeError('network down');
    });
    const site = await getSite();
    expect(site.profile.name).toBe(snapshot.profile.name);
    expect(site.social.length).toBe(snapshot.social.length);
  });

  it('repli snapshot si la reponse est non-OK', async () => {
    stubFetch(async () => ({ ok: false, status: 503, json: async () => ({}) }));
    expect((await getSite()).profile.name).toBe(snapshot.profile.name);
  });

  it.each([
    ['corps vide', null],
    ['objet vide', {}],
    ['site sans profil', { site: { social: [] } }],
    ['nom non texte', { site: { ...apiSite(), profile: { name: 42 } } }],
    ['sections de mauvais type', { site: { ...apiSite(), social: 'x', skills: {} } }],
  ])('repli snapshot si corps invalide : %s', async (_n, body) => {
    stubFetch(async () => okJson(body));
    const site = await getSite();
    expect(site.profile.name).toBe(snapshot.profile.name);
  });

  it('repli snapshot si le JSON est illisible', async () => {
    stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('bad json');
      },
    }));
    expect((await getSite()).profile.name).toBe(snapshot.profile.name);
  });

  it('URL non http(s) rejetee : javascript:, data: et identifiants retires des liens sociaux', async () => {
    const s = apiSite();
    s.social = [
      { id: 'a', label: 'A', url: 'javascript:alert(1)', order: 0 },
      { id: 'b', label: 'B', url: 'data:text/html,x', order: 1 },
      { id: 'c', label: 'C', url: 'https://user:pw@example.com/x', order: 2 },
      { id: 'd', label: 'D', url: 'https://github.com/example', order: 3 },
    ];
    stubFetch(async () => okJson({ site: s }));
    const site = await getSite();
    expect(site.social.map((x) => x.id)).toEqual(['d']);
  });

  it('une valeur email/phone non visible n est jamais exposee, meme si l API la renvoyait par erreur', async () => {
    const s = apiSite();
    s.contact = { city: 'X', email: { value: 'a@b.invalid', visible: false }, phone: { value: '123 456', visible: false } };
    stubFetch(async () => okJson({ site: s }));
    const site = await getSite();
    expect(site.contact.email).toBeUndefined();
    expect(site.contact.phone).toBeUndefined();
  });

  it('une valeur email visible fournie par l API est conservee', async () => {
    const s = apiSite();
    s.contact = { city: 'X', email: { value: 'visible@example.invalid' } };
    stubFetch(async () => okJson({ site: s }));
    expect((await getSite()).contact.email.value).toBe('visible@example.invalid');
  });

  it('abandon (signal) : l erreur est propagee, pas de repli silencieux', async () => {
    const ctrl = new AbortController();
    stubFetch(async () => {
      ctrl.abort();
      throw new DOMException('aborted', 'AbortError');
    });
    await expect(getSite({ signal: ctrl.signal })).rejects.toThrow();
  });
});
