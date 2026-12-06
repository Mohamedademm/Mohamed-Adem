import { describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createAuthRouter } from '../src/routes/auth.js';
import { requireAdmin } from '../src/middleware/requireAdmin.js';

const PASSWORD = 'correct-horse-battery';
const HASH = bcrypt.hashSync(PASSWORD, 4);
const SECRET = 'test-secret-test-secret-test-secret';
const baseEnv = {
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://localhost:27017/portfolio_test',
  JWT_SECRET: SECRET,
  ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD_HASH: HASH,
  CLIENT_ORIGIN: 'http://localhost:5173',
};
const CSRF = { 'X-Requested-With': 'portfolio' };

const makeApp = (overrides = {}) => {
  const env = loadEnv({ ...baseEnv, ...overrides });
  return createApp({
    env,
    register: (app) => {
      app.use('/api/auth', createAuthRouter({ env }));
      app.get('/api/protected', requireAdmin(env), (_req, res) => res.json({ secret: 'data' }));
    },
  });
};
const login = (app, body = { email: 'admin@example.test', password: PASSWORD }) =>
  request(app).post('/api/auth/login').set(CSRF).send(body);
const cookieOf = (res) => res.headers['set-cookie']?.[0] ?? '';
const tokenOf = (res) => /portfolio_token=([^;]+)/.exec(cookieOf(res))?.[1];

describe('auth', () => {
  it('login sets httpOnly cookie and body has no token', async () => {
    const res = await login(makeApp());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, admin: { email: 'admin@example.test' } });
    const c = cookieOf(res);
    expect(c).toMatch(/HttpOnly/i);
    expect(c).toMatch(/SameSite=Strict/i);
    expect(c).toMatch(/Max-Age=7200/i);
    expect(c).not.toMatch(/Secure/i); // test env
    expect(JSON.stringify(res.body)).not.toContain(tokenOf(res));
    const decoded = jwt.decode(tokenOf(res), { complete: true });
    expect(decoded.header.alg).toBe('HS256');
    expect(decoded.payload.exp - decoded.payload.iat).toBe(7200);
  });

  it('cookie is Secure in production', async () => {
    const res = await login(makeApp({ NODE_ENV: 'production' }));
    expect(cookieOf(res)).toMatch(/Secure/i);
  });

  it('login wrong password and unknown email return identical body', async () => {
    const app = makeApp();
    const wrong = await login(app, { email: 'admin@example.test', password: 'nope-nope' });
    const unknown = await login(app, { email: 'ghost@example.test', password: 'nope-nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });
    expect(unknown.body).toEqual(wrong.body);
    expect(wrong.headers['set-cookie']).toBeUndefined();
  });

  it('unknown email still runs a bcrypt compare (no timing shortcut)', async () => {
    const app = makeApp();
    const t = async (body) => {
      const s = performance.now();
      await login(app, body);
      return performance.now() - s;
    };
    // cost-4 hash is fast; the dummy hash (cost 10) must make the unknown path NOT faster.
    const unknown = await t({ email: 'ghost@example.test', password: 'x-x-x-x' });
    expect(unknown).toBeGreaterThan(20);
  });

  it('jwt alg none is rejected', async () => {
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const none = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ role: 'admin', sub: 'admin@example.test' })}.`;
    const res = await request(makeApp()).get('/api/protected').set('Cookie', `portfolio_token=${none}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('jwt signed with another HS algorithm is rejected', async () => {
    const t = jwt.sign({ role: 'admin' }, SECRET, { algorithm: 'HS512', subject: 'a@example.test' });
    const res = await request(makeApp()).get('/api/protected').set('Cookie', `portfolio_token=${t}`);
    expect(res.status).toBe(401);
  });

  it('expired jwt rejected', async () => {
    const t = jwt.sign({ role: 'admin' }, SECRET, { algorithm: 'HS256', expiresIn: -10 });
    const res = await request(makeApp()).get('/api/protected').set('Cookie', `portfolio_token=${t}`);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
  });

  it('valid cookie reaches protected route and /me', async () => {
    const app = makeApp();
    const l = await login(app);
    const cookie = `portfolio_token=${tokenOf(l)}`;
    const p = await request(app).get('/api/protected').set('Cookie', cookie);
    expect(p.body).toEqual({ secret: 'data' });
    const me = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(me.body).toEqual({ admin: { email: 'admin@example.test' } });
  });

  it('protected route without cookie returns 401 body', async () => {
    const res = await request(makeApp()).get('/api/protected');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
  });

  it('6th login attempt returns 429 with JSON body', async () => {
    const app = makeApp();
    for (let i = 0; i < 5; i += 1) {
      const r = await login(app, { email: 'admin@example.test', password: 'bad-bad-bad' });
      expect(r.status).toBe(401);
    }
    const sixth = await login(app);
    expect(sixth.status).toBe(429);
    expect(sixth.headers['content-type']).toMatch(/json/);
    expect(sixth.body.error.code).toBe('RATE_LIMITED');
  });

  it('write without CSRF header returns 403', async () => {
    const app = makeApp();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.test', password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
    const out = await request(app).post('/api/auth/logout');
    expect(out.status).toBe(403);
  });

  it('write from a foreign Origin returns 403', async () => {
    const res = await login(makeApp()).set('Origin', 'http://evil.example.test');
    expect(res.status).toBe(403);
  });

  it('logout clears the cookie', async () => {
    const res = await request(makeApp()).post('/api/auth/logout').set(CSRF);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(cookieOf(res)).toMatch(/portfolio_token=;/);
    expect(cookieOf(res)).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it('malformed body returns 400 JSON', async () => {
    const res = await login(makeApp(), { email: 'x', password: '', extra: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
