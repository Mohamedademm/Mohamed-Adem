import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { buildServerApp, start } from '../src/server.js';
import { loadEnv } from '../src/config/env.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { COOKIE_NAME } from '../src/middleware/requireAdmin.js';

const SECRET = 'test-secret-test-secret-test-secret';
const PASSWORD = 'correct-horse-battery';
const baseEnv = {
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://localhost:27017/portfolio_test',
  JWT_SECRET: SECRET,
  ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD_HASH: bcrypt.hashSync(PASSWORD, 4),
  CLIENT_ORIGIN: 'http://localhost:5173',
};
const CSRF = { 'X-Requested-With': 'portfolio' };
const mk = (over = {}) => {
  const env = loadEnv({ ...baseEnv, ...over });
  const repos = createMemoryRepositories();
  return { env, repos, app: buildServerApp({ env, repos }) };
};
const login = (app) =>
  request(app).post('/api/auth/login').set(CSRF).send({ email: 'admin@example.test', password: PASSWORD });
const contact = { name: 'T U', email: 'v@example.test', subject: 'Hi', body: 'Hello there' };

describe('startup assembly (server.js)', () => {
  it('startup: GET /api/projects returns the real JSON body', async () => {
    const { app, repos } = mk();
    await repos.projects.create({ slug: 'demo', title: 'Demo', stack: ['node'], order: 1 });
    const res = await request(app).get('/api/projects');
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).toContain('"slug":"demo"');
  });

  it('startup: POST /api/auth/login sets cookie and returns the admin body', async () => {
    const res = await login(mk().app);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, admin: { email: 'admin@example.test' } });
    expect(res.headers['set-cookie'][0]).toContain(`${COOKIE_NAME}=`);
  });

  it('startup: contact and import-github routes are mounted', async () => {
    const { app } = mk();
    expect((await request(app).get('/api/messages')).status).toBe(401);
    expect((await request(app).post('/api/projects/import-github').set(CSRF)).status).toBe(401);
  });

  it('startup: start() fails explicitly when MongoDB is unreachable', async () => {
    const env = loadEnv({ ...baseEnv, MONGODB_URI: 'mongodb://127.0.0.1:1/x?serverSelectionTimeoutMS=300' });
    await expect(start({ env })).rejects.toThrow(/MongoDB connection failed/);
  }, 15000);
});

describe('env hardening', () => {
  it('NODE_ENV unset or unknown behaves as production (no stack, Secure cookie)', async () => {
    for (const NODE_ENV of [undefined, 'staging', 'Production ']) {
      const { env, app } = mk({ NODE_ENV });
      expect(env.NODE_ENV).toBe('production');
      const res = await login(app);
      expect(res.headers['set-cookie'][0]).toMatch(/;\s*Secure/i);
    }
  });

  it('hand-built env with NODE_ENV=staging still yields Secure cookie (fail-safe in code)', async () => {
    const env = { ...loadEnv(baseEnv), NODE_ENV: 'staging' };
    const app = buildServerApp({ env, repos: createMemoryRepositories() });
    expect((await login(app)).headers['set-cookie'][0]).toMatch(/;\s*Secure/i);
  });

  it('NODE_ENV=development keeps non-Secure cookie', async () => {
    const res = await login(mk({ NODE_ENV: 'development' }).app);
    expect(res.headers['set-cookie'][0]).not.toMatch(/;\s*Secure/i);
  });

  it('TRUST_PROXY: default 0, configured hops applied, true refused', () => {
    expect(mk({}).app.get('trust proxy')).toBe(0);
    expect(mk({ TRUST_PROXY: '2' }).app.get('trust proxy')).toBe(2);
    expect(() => loadEnv({ ...baseEnv, TRUST_PROXY: 'true' })).toThrow(/TRUST_PROXY/);
  });

  it('TRUST_PROXY: X-Forwarded-For is ignored at 0 hops and honoured at 1', async () => {
    const hashFor = async (over, xff) => {
      const { app, repos } = mk(over);
      await request(app).post('/api/contact').set(CSRF).set('X-Forwarded-For', xff).send(contact);
      return (await repos.messages.list())[0].ipHash;
    };
    const a0 = await hashFor({}, '203.0.113.1');
    const b0 = await hashFor({}, '203.0.113.2');
    expect(a0).toBe(b0);
    const a1 = await hashFor({ TRUST_PROXY: '1' }, '203.0.113.1');
    const b1 = await hashFor({ TRUST_PROXY: '1' }, '203.0.113.2');
    expect(a1).not.toBe(b1);
  });

  it('JWT_SECRET shorter than 32 chars is refused', () => {
    expect(() => loadEnv({ ...baseEnv, JWT_SECRET: 'a'.repeat(31) })).toThrow(/JWT_SECRET/);
    expect(() => loadEnv({ ...baseEnv, JWT_SECRET: 'a'.repeat(32) })).not.toThrow();
  });

  it('IP hash key is derived, not the raw JWT_SECRET', async () => {
    const { app, repos } = mk();
    await request(app).post('/api/contact').set(CSRF).send(contact);
    const stored = (await repos.messages.list())[0].ipHash;
    const forms = ['::ffff:127.0.0.1', '127.0.0.1', '::1'].map((ip) =>
      createHmac('sha256', SECRET).update('ip:' + ip).digest('hex'),
    );
    expect(forms).not.toContain(stored);
  });
});

describe('messages list + errors', () => {
  const cookieOf = async (app) => (await login(app)).headers['set-cookie'][0].split(';')[0];

  it('GET /api/messages and /api/auth/me are no-store; list is bounded', async () => {
    const { app, repos } = mk();
    for (let i = 0; i < 120; i++) {
      await repos.messages.create({ name: 'n', email: 'a@example.test', subject: 's', body: 'b', ipHash: `h${i}` });
    }
    const cookie = await cookieOf(app);
    const all = await request(app).get('/api/messages?limit=100000').set('Cookie', cookie);
    expect(all.headers['cache-control']).toContain('no-store');
    expect(all.body.messages).toHaveLength(100);
    expect(all.body.limit).toBe(100);
    const p2 = await request(app).get('/api/messages?limit=100&page=2').set('Cookie', cookie);
    expect(p2.body.messages).toHaveLength(20);
    const def = await request(app).get('/api/messages?limit=abc').set('Cookie', cookie);
    expect(def.body.messages).toHaveLength(50);
    const me = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(me.headers['cache-control']).toContain('no-store');
  });

  it('logout without CSRF header is rejected (no effect)', async () => {
    expect((await request(mk().app).post('/api/auth/logout')).status).toBe(403);
  });

  it('body-parser errors use a fixed generic message', async () => {
    const { app } = mk();
    const bad = await request(app)
      .post('/api/contact')
      .set(CSRF)
      .set('Content-Type', 'application/json')
      .send('{"secret": nope');
    expect(bad.status).toBe(400);
    expect(bad.body.error).toMatchObject({ code: 'BAD_REQUEST', message: 'Invalid request body' });
    const big = await request(app)
      .post('/api/contact')
      .set(CSRF)
      .send({ body: 'x'.repeat(200 * 1024) });
    expect(big.status).toBe(413);
    expect(big.body.error.message).toBe('Request body too large');
  });
});

const TEST_MONGO_URI = process.env.TEST_MONGO_URI;
(TEST_MONGO_URI ? describe : describe.skip)('real MongoDB repositories (TEST_MONGO_URI)', () => {
  it('duplicate slug is refused and countSince works', async () => {
    const { default: mongoose } = await import('mongoose');
    const { createMongoRepositories } = await import('../src/repositories/index.js');
    expect(new URL(TEST_MONGO_URI).pathname).toBe('/portfolio_test');
    await mongoose.connect(TEST_MONGO_URI);
    try {
      await mongoose.connection.dropDatabase();
      const repos = await createMongoRepositories();
      const p = { slug: 'dup', title: 'D', stack: ['node'], order: 1 };
      await repos.projects.create(p);
      await expect(repos.projects.create(p)).rejects.toThrow(/slug/);
      await repos.messages.create({ name: 'n', email: 'a@example.test', subject: 's', body: 'b', ipHash: 'h' });
      expect(await repos.messages.countSince('h', new Date(Date.now() - 1000))).toBe(1);
    } finally {
      await mongoose.disconnect();
    }
  });
});
