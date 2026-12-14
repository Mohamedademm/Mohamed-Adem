import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { buildServerApp } from '../src/server.js';
import { createSiteRouter } from '../src/routes/site.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { siteContentSchema } from '../src/schemas/site.js';
import { siteSeed } from '../src/seed/site.seed.js';
import { env, CSRF, cookie } from './admin-helpers.js';

const mk = () => {
  const repos = createMemoryRepositories();
  const app = createApp({ env, register: (a) => a.use('/api/site', createSiteRouter({ env, repos })) });
  return { app, repos };
};
const put = (app, body, { auth = true, csrf = true } = {}) => {
  let r = request(app).put('/api/site/admin');
  if (auth) r = r.set('Cookie', cookie());
  if (csrf) r = r.set(CSRF);
  return r.send(body);
};
const FAKE = 'test.person@example.test';
const FAKE_TEL = '+000 00 000 000';
const contactVisible = (email, phone) => ({
  email: { value: FAKE, visible: email },
  phone: { value: FAKE_TEL, visible: phone },
  city: 'Ville',
});

describe('site content API', () => {
  it('le contenu de depart respecte le schema strict', () => {
    expect(siteContentSchema.safeParse(siteSeed).success).toBe(true);
  });

  it('GET /api/site sert le contenu de depart sans coordonnees (version 0)', async () => {
    const { app } = mk();
    const res = await request(app).get('/api/site');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('no-cache');
    expect(res.headers.etag).toBeTruthy();
    expect(res.body.site.profile.name).toBe(siteSeed.profile.name);
    expect(res.body.site.meta.version).toBe(0);
  });

  it('GET /api/site omet email et phone non visibles', async () => {
    const { app } = mk();
    const r = await put(app, { version: 0, contact: contactVisible(false, false) });
    expect(r.status).toBe(200);
    const res = await request(app).get('/api/site');
    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain(FAKE);
    expect(raw).not.toContain(FAKE_TEL);
    expect(res.body.site.contact).toEqual({ city: 'Ville' });
    // l'admin, lui, voit les valeurs
    const adm = await request(app).get('/api/site/admin').set('Cookie', cookie()).set(CSRF);
    expect(JSON.stringify(adm.body)).toContain(FAKE);
  });

  it('GET /api/site n expose que les coordonnees marquees visibles', async () => {
    const { app } = mk();
    await put(app, { version: 0, contact: contactVisible(true, false) });
    const res = await request(app).get('/api/site');
    expect(res.body.site.contact.email).toEqual({ value: FAKE });
    expect(JSON.stringify(res.body)).not.toContain(FAKE_TEL);
    expect(res.body.site.contact.phone).toBeUndefined();
  });

  it('ETag : revalidation 304', async () => {
    const { app } = mk();
    const a = await request(app).get('/api/site');
    const b = await request(app).get('/api/site').set('If-None-Match', a.headers.etag);
    expect(b.status).toBe(304);
  });

  it('GET /api/site/admin sans cookie 401', async () => {
    const { app } = mk();
    expect((await request(app).get('/api/site/admin')).status).toBe(401);
  });

  it('PUT sans cookie 401', async () => {
    const { app } = mk();
    expect((await put(app, { version: 0, footer: siteSeed.footer }, { auth: false })).status).toBe(401);
  });

  it('PUT sans X-Requested-With 403', async () => {
    const { app } = mk();
    const r = await put(app, { version: 0, footer: siteSeed.footer }, { csrf: false });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('CSRF_REJECTED');
  });

  it('PUT /api/site/admin refuse javascript: dans social', async () => {
    const { app } = mk();
    for (const url of ['javascript:alert(1)', 'data:text/html,x', 'https://user:pw@example.test/', 'https://example.test/?igsh=abc', 'https://example.test/?utm_source=x']) {
      const r = await put(app, { version: 0, social: [{ id: 'x', label: 'X', url, order: 0 }] });
      expect(r.status, url).toBe(400);
      expect(r.body.error.details['social.0.url']).toBeTruthy();
    }
  });

  it('PUT version perimee 409', async () => {
    const { app } = mk();
    expect((await put(app, { version: 0, footer: siteSeed.footer })).status).toBe(200);
    const stale = await put(app, { version: 0, footer: siteSeed.footer });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('VERSION_CONFLICT');
    expect(stale.body.error.details.currentVersion).toBe(1);
  });

  it('PUT remplace par section et incremente la version', async () => {
    const { app } = mk();
    const footer = { text: { fr: 'Pied', en: 'Foot' } };
    const r = await put(app, { version: 0, footer });
    expect(r.body.site.meta.version).toBe(1);
    const pub = (await request(app).get('/api/site')).body.site;
    expect(pub.footer).toEqual(footer);
    expect(pub.profile).toEqual(siteSeed.profile); // autres sections intactes
    expect((await put(app, { version: 1, footer })).body.site.meta.version).toBe(2);
  });

  it('champ inconnu 400', async () => {
    const { app } = mk();
    for (const body of [
      { version: 0, footer: siteSeed.footer, admin: true },
      { version: 0, footer: { ...siteSeed.footer, extra: 1 } },
      { version: 0, profile: { ...siteSeed.profile, extra: 1 } },
    ]) {
      expect((await put(app, body)).status).toBe(400);
    }
  });

  it('refuse un corps sans section, une version absente et les cles operateur', async () => {
    const { app } = mk();
    expect((await put(app, { version: 0 })).status).toBe(400);
    expect((await put(app, { footer: siteSeed.footer })).status).toBe(400);
    expect((await put(app, { version: 0, footer: { text: { fr: { $ne: 1 }, en: 'x' } } })).status).toBe(400);
  });

  it('refuse les chaines hors bornes et une coordonnee visible sans valeur', async () => {
    const { app } = mk();
    const long = { text: { fr: 'x'.repeat(201), en: 'y' } };
    expect((await put(app, { version: 0, footer: long })).status).toBe(400);
    const r = await put(app, {
      version: 0,
      contact: { email: { value: '', visible: true }, phone: { value: '', visible: false }, city: '' },
    });
    expect(r.status).toBe(400);
  });

  it('visible sans valeur renvoie details sur contact.email.value', async () => {
    const { app } = mk();
    const r = await put(app, {
      version: 0,
      contact: { email: { value: '', visible: true }, phone: { value: '', visible: true }, city: '' },
    });
    expect(r.status).toBe(400);
    expect(r.body.error.details['contact.email.value']).toBeTruthy();
    expect(r.body.error.details['contact.phone.value']).toBeTruthy();
  });

  it('refuse un JSON de plus de 200 Ko (413)', async () => {
    const { app } = mk();
    const big = { version: 0, about: { ...siteSeed.about, bio: [{ fr: 'x'.repeat(250_000), en: 'y' }] } };
    expect((await put(app, big)).status).toBe(413);
  });
});

describe('montage dans buildServerApp', () => {
  it('/api/site est servi par l assemblage reel', async () => {
    const repos = createMemoryRepositories();
    const app = buildServerApp({ env, repos });
    const res = await request(app).get('/api/site');
    expect(res.status).toBe(200);
    expect(res.body.site.profile.name).toBeTruthy();
    expect((await request(app).put('/api/site/admin').send({})).status).toBe(401);
  });
});
