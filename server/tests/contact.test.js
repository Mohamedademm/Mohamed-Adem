import { describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { getSessionState } from '../src/middleware/sessionState.js';
import { createContactRouter } from '../src/routes/contact.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { COOKIE_NAME } from '../src/middleware/requireAdmin.js';

const SECRET = 'test-secret-test-secret-test-secret';
const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://localhost:27017/portfolio_test',
  JWT_SECRET: SECRET,
  ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD_HASH: 'x',
  CLIENT_ORIGIN: 'http://localhost:5173',
});
const CSRF = { 'X-Requested-With': 'portfolio' };
const valid = {
  name: 'Test User',
  email: 'visitor@example.test',
  subject: 'Hello',
  body: 'A short message.',
};

const makeApp = (opts = {}) => {
  const repos = createMemoryRepositories();
  const app = createApp({
    env,
    register: (a) => a.use('/api', createContactRouter({ env, repos, ...opts })),
  });
  return { app, repos };
};
const post = (app, body) => request(app).post('/api/contact').set(CSRF).send(body);
const adminCookie = () =>
  `${COOKIE_NAME}=${jwt.sign({ role: 'admin', ...getSessionState(env).claims() }, SECRET, { algorithm: 'HS256', subject: 'admin@example.test' })}`;

describe('contact', () => {
  it('valid message stored and body {ok:true}', async () => {
    const { app, repos } = makeApp();
    const res = await post(app, valid);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ok: true });
    const stored = await repos.messages.list();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ name: 'Test User', email: 'visitor@example.test', body: 'A short message.' });
    expect(stored[0].ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(stored[0])).not.toMatch(/127\.0\.0\.1|::1|::ffff/);
  });

  it('honeypot filled stores nothing', async () => {
    const { app, repos } = makeApp();
    const res = await post(app, { ...valid, website: 'http://spam.example.test' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ok: true });
    expect(await repos.messages.list()).toHaveLength(0);
  });

  it('4th message in an hour returns 429', async () => {
    const { app, repos } = makeApp();
    for (let i = 0; i < 3; i++) expect((await post(app, valid)).status).toBe(201);
    const res = await post(app, valid);
    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      error: { code: 'RATE_LIMITED', message: 'Too many messages, try again later' },
    });
    expect(await repos.messages.list()).toHaveLength(3);
  });

  it('rate limit window expires after one hour', async () => {
    let t = Date.now(); // memory repo stamps createdAt with real time; move the controller clock
    const { app } = makeApp({ now: () => t });
    for (let i = 0; i < 3; i++) await post(app, valid);
    expect((await post(app, valid)).status).toBe(429);
    t += 61 * 60 * 1000;
    expect((await post(app, valid)).status).toBe(201);
  });

  it('concurrent burst cannot exceed 3 stored', async () => {
    const { app, repos } = makeApp();
    await Promise.all(Array.from({ length: 8 }, () => post(app, valid)));
    expect(await repos.messages.list()).toHaveLength(3);
  });

  it('invalid email returns 400 with field errors', async () => {
    const { app, repos } = makeApp();
    const res = await post(app, { ...valid, email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields.email).toBeInstanceOf(Array);
    expect(await repos.messages.list()).toHaveLength(0);
  });

  it('unknown field and 10k body return 400', async () => {
    const { app } = makeApp();
    expect((await post(app, { ...valid, role: 'admin' })).status).toBe(400);
    expect((await post(app, { ...valid, body: 'x'.repeat(10_000) })).status).toBe(400);
  });

  it('POST without CSRF header returns 403', async () => {
    const { app, repos } = makeApp();
    const res = await request(app).post('/api/contact').send(valid);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
    expect(await repos.messages.list()).toHaveLength(0);
  });

  it('GET /api/messages requires admin', async () => {
    const { app } = makeApp();
    await post(app, valid);
    const anon = await request(app).get('/api/messages');
    expect(anon.status).toBe(401);
    expect(anon.body.error.code).toBe('UNAUTHORIZED');

    const ok = await request(app).get('/api/messages').set('Cookie', adminCookie());
    expect(ok.status).toBe(200);
    expect(ok.body.messages).toHaveLength(1);
    expect(ok.body.messages[0]).toMatchObject({ subject: 'Hello', read: false });
    expect(ok.body.messages[0]).not.toHaveProperty('ipHash');
  });
});
