// Integration bout en bout : le VRAI client client/src/api/admin.js contre la VRAIE app Express
// (createApp + routes auth/projets/contact), depots memoire, aucun mock de fetch.
// Seul ajout : un pot de cookies (Node n'en a pas) qui relaie vers le vrai fetch sans toucher aux en-tetes.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createAuthRouter } from '../src/routes/auth.js';
import { createProjectsRouter } from '../src/routes/projects.js';
import { createContactRouter } from '../src/routes/contact.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { seedMessage, validProject } from './admin-helpers.js';

const PASSWORD = 'jetable-e2e-passphrase'; // jetable, jamais utilise ailleurs
const EMAIL = 'admin@example.test';
const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://localhost:27017/portfolio_test',
  JWT_SECRET: 'e2e-secret-e2e-secret-e2e-secret-00',
  ADMIN_EMAIL: EMAIL,
  ADMIN_PASSWORD_HASH: bcrypt.hashSync(PASSWORD, 4),
  CLIENT_ORIGIN: 'http://localhost:5173',
});

let server;
let base;
let repos;
let adminApi;
let AdminApiError;
let jar = '';
const realFetch = globalThis.fetch;

const cookiesWithout = (name) => jar.split('; ').filter((p) => p && !p.startsWith(`${name}=`));

/** Pot de cookies minimal : relaie vers le vrai fetch. */
async function jarFetch(url, init = {}) {
  const headers = { ...(init.headers ?? {}) };
  if (jar) headers.Cookie = jar;
  const res = await realFetch(url, { ...init, headers });
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(';');
    const [name, value] = pair.split('=');
    const expired = /Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(c) || value === '';
    jar = (expired ? cookiesWithout(name) : [...cookiesWithout(name), pair]).join('; ');
  }
  return res;
}

beforeAll(async () => {
  repos = createMemoryRepositories();
  const app = createApp({
    env,
    register(a) {
      a.use('/api/auth', createAuthRouter({ env }));
      a.use('/api/projects', createProjectsRouter({ env, repos }));
      a.use('/api', createContactRouter({ env, repos }));
    },
  });
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
  vi.stubEnv('VITE_API_URL', base);
  vi.stubGlobal('fetch', jarFetch);
  ({ adminApi, AdminApiError } = await import('../../client/src/api/admin.js'));
});

afterAll(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await new Promise((resolve) => server.close(resolve));
});

/** Requete brute SANS en-tete CSRF (le cookie du pot est joint s'il existe). */
const raw = (method, path, body) =>
  realFetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(jar ? { Cookie: jar } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe('admin bout en bout (client reel -> serveur reel)', () => {
  it('sans session : 401 avec erreur normalisee', async () => {
    const err = await adminApi.me().catch((e) => e);
    expect(err).toBeInstanceOf(AdminApiError);
    expect(err.status).toBe(401);
    expect(err.code).toBe('UNAUTHORIZED');
  });

  it('echec de login : meme erreur pour mauvais mot de passe et mauvais e-mail, aucun cookie', async () => {
    const a = await adminApi.login(EMAIL, 'mauvais-mot-de-passe').catch((e) => e);
    const b = await adminApi.login('autre@example.test', PASSWORD).catch((e) => e);
    expect(a.status).toBe(401);
    expect({ status: b.status, code: b.code, message: b.message }).toEqual({
      status: a.status,
      code: a.code,
      message: a.message,
    });
    expect(jar).toBe('');
  });

  it('CSRF : login sans en-tete refuse 403, corps CSRF_REJECTED, aucun cookie', async () => {
    const res = await raw('POST', '/api/auth/login', { email: EMAIL, password: PASSWORD });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('CSRF_REJECTED');
    expect(jar).toBe('');
  });

  it('login via le vrai client : cookie pose, aucun jeton dans le corps, me() ok', async () => {
    const out = await adminApi.login(EMAIL, PASSWORD);
    expect(out).toEqual({ ok: true, admin: { email: EMAIL } });
    expect(jar).toMatch(/^portfolio_token=/);
    expect(await adminApi.me()).toEqual({ admin: { email: EMAIL } });
  });

  it('CSRF : mutation avec cookie valide mais sans en-tete refusee 403, rien cree', async () => {
    const res = await raw('POST', '/api/projects', validProject('sans-csrf'));
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('CSRF_REJECTED');
    const list = await adminApi.get('/api/projects/admin');
    expect(list.items.map((p) => p.slug)).not.toContain('sans-csrf');
  });

  it('projet : creation brouillon, absent du public, 400 sur corps invalide, edition/publication, suppression', async () => {
    const created = await adminApi.post('/api/projects', validProject('e2e-un', { published: false }));
    expect(created.project).toMatchObject({ slug: 'e2e-un', published: false });

    const pub0 = await (await raw('GET', '/api/projects')).json();
    expect(pub0.items.map((p) => p.slug)).not.toContain('e2e-un');
    expect((await adminApi.get('/api/projects/admin')).items.map((p) => p.slug)).toContain('e2e-un');

    const bad = await adminApi.put('/api/projects/e2e-un', { order: 'x' }).catch((e) => e);
    expect(bad).toBeInstanceOf(AdminApiError);
    expect(bad.status).toBe(400);

    const upd = await adminApi.put('/api/projects/e2e-un', {
      published: true,
      featured: true,
      title: { fr: 'Nouveau', en: 'New' },
    });
    expect(upd.project).toMatchObject({ published: true, featured: true, title: { fr: 'Nouveau', en: 'New' } });
    const pub1 = await (await raw('GET', '/api/projects')).json();
    expect(pub1.items.map((p) => p.slug)).toContain('e2e-un');

    expect(await adminApi.del('/api/projects/e2e-un')).toEqual({ ok: true });
    const gone = await adminApi.get('/api/projects/admin/e2e-un').catch((e) => e);
    expect(gone).toMatchObject({ status: 404, code: 'NOT_FOUND' });
  });

  it('message : liste sans ipHash, lu / non lu, refus d un autre champ, suppression ; contenu inchange', async () => {
    const m = await seedMessage(repos, { subject: 'Sujet', body: '<script>alert(1)</script>' });
    const list = await adminApi.get('/api/messages?page=1&limit=10');
    expect(list).toMatchObject({ page: 1, total: 1, unread: 1 });
    expect(JSON.stringify(list)).not.toContain('ipHash');
    const read = await adminApi.patch(`/api/messages/${m._id}`, { read: true });
    expect(read.message).toMatchObject({ read: true, body: '<script>alert(1)</script>' });
    expect((await adminApi.get('/api/messages')).unread).toBe(0);
    expect((await adminApi.patch(`/api/messages/${m._id}`, { read: false })).message.read).toBe(false);
    const tamper = await adminApi.patch(`/api/messages/${m._id}`, { read: true, body: 'x' }).catch((e) => e);
    expect(tamper.status).toBe(400);
    expect(await adminApi.del(`/api/messages/${m._id}`)).toEqual({ ok: true });
    expect((await adminApi.get('/api/messages')).total).toBe(0);
  });

  it('logout puis acces refuse : cookie efface, lectures et mutations -> 401', async () => {
    expect(await adminApi.logout()).toEqual({ ok: true });
    expect(jar).toBe('');
    for (const path of ['/api/auth/me', '/api/projects/admin', '/api/messages']) {
      const err = await adminApi.get(path).catch((e) => e);
      expect(err.status).toBe(401);
    }
    const mut = await adminApi.post('/api/projects', validProject('apres-logout')).catch((e) => e);
    expect(mut.status).toBe(401);
    const del = await adminApi.del('/api/projects/e2e-un').catch((e) => e);
    expect(del.status).toBe(401);
  });
});
