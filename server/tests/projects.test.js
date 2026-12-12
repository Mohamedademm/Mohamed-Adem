import { describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { getSessionState } from '../src/middleware/sessionState.js';
import { createProjectsRouter } from '../src/routes/projects.js';
import { createMemoryRepositories } from '../src/repositories/index.js';

const SECRET = 'test-secret-test-secret-test-secret';
const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://localhost:27017/portfolio_test',
  JWT_SECRET: SECRET,
  ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD_HASH: '$2a$04$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ012345',
  CLIENT_ORIGIN: 'http://localhost:5173',
});
const CSRF = { 'X-Requested-With': 'portfolio' };
const adminCookie = () =>
  `portfolio_token=${jwt.sign({ role: 'admin', ...getSessionState(env).claims() }, SECRET, { algorithm: 'HS256', subject: 'admin@example.test', expiresIn: 600 })}`;

const valid = (slug, order, stack = ['React']) => ({
  slug,
  title: { fr: `Titre ${slug}`, en: `Title ${slug}` },
  summary: { fr: 'Resume', en: 'Summary' },
  problem: { fr: 'Probleme', en: 'Problem' },
  solution: { fr: 'Solution', en: 'Solution' },
  result: { fr: 'Resultat', en: 'Result' },
  stack,
  role: 'Developer',
  repos: ['https://github.com/Mohamedademm/example'],
  order,
});

async function setup() {
  const repos = createMemoryRepositories();
  await repos.projects.create(valid('gamma', 3, ['Node']));
  await repos.projects.create(valid('alpha', 1, ['React', 'Node']));
  await repos.projects.create(valid('beta', 2, ['Vue']));
  const app = createApp({
    env,
    register: (a) => a.use('/api/projects', createProjectsRouter({ env, repos })),
  });
  return { app, repos };
}
const asAdmin = (r) => r.set('Cookie', adminCookie()).set(CSRF);

describe('projects public API', () => {
  it('GET list returns seeded body sorted by order', async () => {
    const { app } = await setup();
    const res = await request(app).get('/api/projects');
    expect(res.status).toBe(200);
    expect(res.body.items.map((p) => p.slug)).toEqual(['alpha', 'beta', 'gamma']);
    for (const p of res.body.items) {
      expect(p).not.toHaveProperty('_id');
      expect(p).not.toHaveProperty('__v');
      expect(p).not.toHaveProperty('createdAt');
      expect(p).not.toHaveProperty('updatedAt');
    }
  });

  it('GET list filters by tech', async () => {
    const { app } = await setup();
    const res = await request(app).get('/api/projects?tech=node');
    expect(res.body.items.map((p) => p.slug)).toEqual(['alpha', 'gamma']);
  });

  it('GET one returns project body without internal fields', async () => {
    const { app } = await setup();
    const res = await request(app).get('/api/projects/alpha');
    expect(res.status).toBe(200);
    expect(res.body.project.slug).toBe('alpha');
    expect(res.body.project).not.toHaveProperty('_id');
  });

  it('GET unknown slug returns 404 JSON', async () => {
    const { app } = await setup();
    const res = await request(app).get('/api/projects/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
  });

  it('GET with $ne operator in filter is rejected 400', async () => {
    const { app } = await setup();
    const res = await request(app).get('/api/projects?tech[$ne]=React');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILTER');
    const res2 = await request(app).get('/api/projects?$where=1');
    expect(res2.status).toBe(400);
    const res3 = await request(app).get('/api/projects?tech=a&tech=b');
    expect(res3.status).toBe(400);
  });
});

describe('projects admin CRUD', () => {
  it('POST without cookie returns 401', async () => {
    const { app } = await setup();
    const res = await request(app).post('/api/projects').set(CSRF).send(valid('new-one', 4));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('PUT and DELETE without cookie return 401', async () => {
    const { app } = await setup();
    expect((await request(app).put('/api/projects/alpha').set(CSRF).send({ role: 'x' })).status).toBe(401);
    expect((await request(app).delete('/api/projects/alpha').set(CSRF)).status).toBe(401);
  });

  it('POST with cookie but without CSRF header returns 403', async () => {
    const { app } = await setup();
    const res = await request(app).post('/api/projects').set('Cookie', adminCookie()).send(valid('new-one', 4));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
  });

  it('POST creates a project (201) and duplicate slug returns 409', async () => {
    const { app } = await setup();
    const res = await asAdmin(request(app).post('/api/projects')).send(valid('new-one', 4));
    expect(res.status).toBe(201);
    expect(res.body.project.slug).toBe('new-one');
    expect(res.body.project._id).toBeTruthy();
    const dup = await asAdmin(request(app).post('/api/projects')).send(valid('new-one', 5));
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('DUPLICATE_SLUG');
  });

  it('POST rejects unknown field and javascript: URL with field errors', async () => {
    const { app } = await setup();
    const bad = await asAdmin(request(app).post('/api/projects')).send({ ...valid('x1', 1), isAdmin: true });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    const js = await asAdmin(request(app).post('/api/projects')).send({
      ...valid('x2', 1),
      demo: { type: 'live', url: 'javascript:alert(1)' },
    });
    expect(js.status).toBe(400);
  });

  it('POST with $ne operator in body is rejected 400', async () => {
    const { app } = await setup();
    const res = await asAdmin(request(app).post('/api/projects')).send({ ...valid('x3', 1), role: { $ne: 'a' } });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILTER');
  });

  it('PUT cannot change _id or createdAt', async () => {
    const { app, repos } = await setup();
    const before = await repos.projects.getBySlug('alpha');
    for (const patch of [{ _id: 'hacked' }, { createdAt: '2000-01-01T00:00:00.000Z' }, { slug: 'renamed' }]) {
      const res = await asAdmin(request(app).put('/api/projects/alpha')).send(patch);
      expect(res.status).toBe(400);
    }
    const after = await repos.projects.getBySlug('alpha');
    expect(after._id).toBe(before._id);
    expect(after.createdAt).toEqual(before.createdAt);
    expect(after.slug).toBe('alpha');
  });

  it('PUT updates only sent fields (defaults do not overwrite)', async () => {
    const { app } = await setup();
    const res = await asAdmin(request(app).put('/api/projects/alpha')).send({ role: 'Lead' });
    expect(res.status).toBe(200);
    expect(res.body.project.role).toBe('Lead');
    expect(res.body.project.order).toBe(1);
    expect(res.body.project.stack).toEqual(['React', 'Node']);
    expect((await asAdmin(request(app).put('/api/projects/nope')).send({ role: 'x' })).status).toBe(404);
  });

  it('DELETE removes the project, then 404', async () => {
    const { app } = await setup();
    const res = await asAdmin(request(app).delete('/api/projects/beta'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect((await request(app).get('/api/projects/beta')).status).toBe(404);
    expect((await asAdmin(request(app).delete('/api/projects/beta'))).status).toBe(404);
  });
});
