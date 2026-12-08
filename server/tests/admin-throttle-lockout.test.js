import { describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createAuthRouter } from '../src/routes/auth.js';
import { createLoginLimiter } from '../src/middleware/loginLimiter.js';
import { createAccountThrottle } from '../src/middleware/accountThrottle.js';

const PASSWORD = 'correct-horse-battery';
const EMAIL = 'admin@example.test';
const HASH = bcrypt.hashSync(PASSWORD, 5);

const makeApp = (extra) => {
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
const attempt = (app, ip, password) =>
  request(app)
    .post('/api/auth/login')
    .set({ 'X-Requested-With': 'portfolio' })
    .set('X-Forwarded-For', ip)
    .send({ email: EMAIL, password });
const bad = (app, ip) => attempt(app, ip, 'wrong-wrong-wrong');
const good = (app, ip) => attempt(app, ip, PASSWORD);

describe('throttle keyed by account + IP', () => {
  const setup = (opts = {}) =>
    makeApp({
      throttle: createAccountThrottle({ limit: 5, windowMs: 60000, now: () => 0, ...opts }),
      loginLimiter: createLoginLimiter({ limit: 1000 }),
    });

  it('per-ip lockout: failures from IP A and B do not block a correct login from IP C', async () => {
    const app = setup();
    for (let i = 0; i < 5; i++) await bad(app, '1.1.1.1');
    for (let i = 0; i < 5; i++) await bad(app, '2.2.2.2');
    expect((await good(app, '3.3.3.3')).status).toBe(200);
  });

  it('per-ip lockout: IP A stays blocked once it reached the limit', async () => {
    const app = setup();
    for (let i = 0; i < 5; i++) await bad(app, '1.1.1.1');
    const res = await good(app, '1.1.1.1');
    expect(res.status).toBe(429);
    expect(res.headers['retry-after']).toBeDefined();
  });

  it('global account cap: many failures spread over IPs still block the account', async () => {
    const app = setup({ globalLimit: 6, globalWindowMs: 3600000 });
    for (let i = 0; i < 6; i++) expect((await bad(app, `10.0.0.${i + 1}`)).status).toBe(401);
    const res = await good(app, '10.0.0.99');
    expect(res.status).toBe(429);
    expect(res.headers['retry-after']).toBeDefined();
  });
});
