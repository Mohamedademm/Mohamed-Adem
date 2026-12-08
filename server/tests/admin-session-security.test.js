import { describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createAuthRouter } from '../src/routes/auth.js';
import { createLoginLimiter } from '../src/middleware/loginLimiter.js';
import { createAccountThrottle } from '../src/middleware/accountThrottle.js';
import { BCRYPT_ROUNDS, dummyHashFor, roundsOf } from '../src/config/bcrypt.js';
import { ROUNDS } from '../scripts/hash-password.js';

const PASSWORD = 'correct-horse-battery';
const EMAIL = 'admin@example.test';
const CSRF = { 'X-Requested-With': 'portfolio' };
const HASH = bcrypt.hashSync(PASSWORD, 5);

const makeApp = (extra = {}) => {
  const env = loadEnv({
    NODE_ENV: 'test',
    MONGODB_URI: 'mongodb://localhost:27017/portfolio_test',
    JWT_SECRET: 'sess-secret-sess-secret-sess-secret',
    ADMIN_EMAIL: EMAIL,
    ADMIN_PASSWORD_HASH: HASH,
    CLIENT_ORIGIN: 'http://localhost:5173',
    TRUST_PROXY: '1',
  });
  return createApp({
    env,
    register: (a) => a.use('/api/auth', createAuthRouter({ env, ...extra })),
  });
};
const login = (app, body = { email: EMAIL, password: PASSWORD }) =>
  request(app).post('/api/auth/login').set(CSRF).set('X-Forwarded-For', '9.9.9.9').send(body);
const tokenOf = (res) => /portfolio_token=([^;]+)/.exec(res.headers['set-cookie']?.[0] ?? '')?.[1];
const me = (app, token) => request(app).get('/api/auth/me').set('Cookie', `portfolio_token=${token}`);

describe('S1 logout = revocation', () => {
  it('logout revocation: an old token replayed after logout gets 401', async () => {
    const app = makeApp();
    const token = tokenOf(await login(app));
    expect((await me(app, token)).status).toBe(200);
    const out = await request(app).post('/api/auth/logout').set(CSRF).set('Cookie', `portfolio_token=${token}`);
    expect(out.status).toBe(200);
    const replay = await me(app, token);
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('UNAUTHORIZED');
    // a fresh login works again
    const again = tokenOf(await login(app));
    expect((await me(app, again)).status).toBe(200);
  });

  it('logout revocation: an anonymous logout does not revoke the admin session', async () => {
    const app = makeApp();
    const token = tokenOf(await login(app));
    await request(app).post('/api/auth/logout').set(CSRF);
    expect((await me(app, token)).status).toBe(200);
  });
});

describe('S2 dummy hash cost', () => {
  it('dummy hash cost: same bcrypt cost as the configured hash, constant shared with hash-password.js', () => {
    expect(ROUNDS).toBe(BCRYPT_ROUNDS);
    for (const cost of [4, 6]) {
      const real = bcrypt.hashSync('x'.repeat(12), cost);
      expect(bcrypt.getRounds(dummyHashFor(real))).toBe(cost);
    }
    expect(roundsOf('not-a-hash')).toBe(BCRYPT_ROUNDS);
  });
});

describe('X-Robots-Tag', () => {
  it('sends noindex, nofollow on /api responses (ok, 404)', async () => {
    const app = makeApp();
    for (const path of ['/api/health', '/api/nope']) {
      const res = await request(app).get(path);
      expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
    }
  });
});

describe('per-account throttle', () => {
  const bad = (app, ip) =>
    login(app, { email: EMAIL, password: 'wrong-wrong-wrong' }).set('X-Forwarded-For', ip);

  it('account throttle: blocks the failing IP after the limit, then resets after the window', async () => {
    let t = 0;
    const throttle = createAccountThrottle({ limit: 3, windowMs: 1000, now: () => t });
    const app = makeApp({ throttle, loginLimiter: createLoginLimiter({ limit: 100 }) });
    for (let i = 0; i < 3; i++) expect((await bad(app, '1.1.1.1')).status).toBe(401);
    const blocked = await login(app).set('X-Forwarded-For', '1.1.1.1');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect(blocked.headers['retry-after']).toBeDefined();
    t = 1001; // fixed short window: blocked requests did not extend it
    expect((await login(app).set('X-Forwarded-For', '1.1.1.1')).status).toBe(200);
  });

  it('account throttle: success resets the counter; the last good IP is never locked out by a third party', async () => {
    const t = 0;
    const throttle = createAccountThrottle({ limit: 3, windowMs: 60000, now: () => t });
    const app = makeApp({ throttle, loginLimiter: createLoginLimiter({ limit: 100 }) });
    await bad(app, '1.1.1.1');
    await bad(app, '1.1.1.1');
    expect((await login(app)).status).toBe(200); // success resets (count back to 0)
    for (let i = 0; i < 3; i++) await bad(app, '6.6.6.6'); // attacker locks the account
    expect((await bad(app, '6.6.6.6')).status).toBe(429);
    // the legitimate admin, from the IP of the last success, still gets in
    expect((await login(app)).status).toBe(200);
  });

  it('account throttle: is keyed by hashed e-mail, case-insensitive, other accounts unaffected', () => {
    const th = createAccountThrottle({ limit: 1 });
    th.fail('A@x.test', 'ip');
    expect(th.retryAfter('a@X.test', 'ip')).toBeGreaterThan(0);
    expect(th.retryAfter('b@x.test', 'ip')).toBe(0);
  });
});
