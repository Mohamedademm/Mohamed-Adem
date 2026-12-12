import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { getSessionState } from '../src/middleware/sessionState.js';
import { verifySession } from '../src/middleware/requireAdmin.js';
import { createContactRouter } from '../src/routes/contact.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { assertSafeTarget, seedProjects, SeedRefusedError } from '../src/seed/run.js';

const SECRET = 'tK7pQ2xLm9vB4nR8wC3sD6fG1hJ5aZ0e';
const base = {
  MONGODB_URI: 'mongodb://localhost:27017/portfolio_test',
  JWT_SECRET: SECRET,
  ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD_HASH: 'x',
};
const CSRF = { 'X-Requested-With': 'portfolio' };

describe('S-01 forged token and weak secret', () => {
  it('S-01 token signed with the secret but without sv/bt is refused', () => {
    const env = loadEnv({ ...base, NODE_ENV: 'test' });
    const forged = jwt.sign({ role: 'admin' }, SECRET, { algorithm: 'HS256' });
    expect(verifySession(env, forged)).toBeNull();
    const good = jwt.sign({ role: 'admin', ...getSessionState(env).claims() }, SECRET, { algorithm: 'HS256' });
    expect(verifySession(env, good)).not.toBeNull();
  });
  it('S-01 production refuses the .env.example placeholder secret', () => {
    const bad = { ...base, NODE_ENV: 'production', JWT_SECRET: 'dummy.change.me.dummy.change.me.0123' };
    expect(() => loadEnv(bad)).toThrow(/JWT_SECRET/);
    expect(() => loadEnv({ ...base, NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(40) })).toThrow(/JWT_SECRET/);
    expect(() => loadEnv({ ...base, NODE_ENV: 'production' })).not.toThrow();
  });
});

describe('S-02 contact limit groups IPv6 by /64', () => {
  it('S-02 5 addresses of one /64 give 429 from the 4th', async () => {
    const env = loadEnv({ ...base, NODE_ENV: 'test', TRUST_PROXY: '1' });
    const repos = createMemoryRepositories();
    const app = createApp({ env, register: (a) => a.use('/api', createContactRouter({ env, repos })) });
    const codes = [];
    for (let i = 1; i <= 5; i++) {
      const r = await request(app)
        .post('/api/contact')
        .set(CSRF)
        .set('X-Forwarded-For', `2001:db8:1:2::${i}`)
        .send({ name: 'Test User', email: 'v@example.test', subject: 'Hello', body: `Message ${i}` });
      codes.push(r.status);
    }
    expect(codes).toEqual([201, 201, 201, 429, 429]);
  });
});

describe('S-03 seed', () => {
  it('S-03 refuses absent/staging NODE_ENV on a non-local URI, accepts local dev', () => {
    const uri = 'mongodb://db.prod.example:27017/portfolio';
    expect(() => assertSafeTarget({ uri, nodeEnv: undefined })).toThrow(SeedRefusedError);
    expect(() => assertSafeTarget({ uri, nodeEnv: 'staging' })).toThrow(SeedRefusedError);
    expect(() => assertSafeTarget({ uri, nodeEnv: 'development' })).toThrow(SeedRefusedError);
    expect(() => assertSafeTarget({ uri: 'mongodb://localhost/x', nodeEnv: undefined })).toThrow(SeedRefusedError);
    expect(() => assertSafeTarget({ uri: 'mongodb://localhost:27017/x', nodeEnv: 'development' })).not.toThrow();
    expect(() => assertSafeTarget({ uri, nodeEnv: undefined, argv: ['--force-i-know'] })).not.toThrow();
  });
  it('S-03 seed does not overwrite an existing (edited, unpublished) project', async () => {
    const repos = createMemoryRepositories();
    await seedProjects(repos);
    const { projectsSeed } = await import('../src/seed/projects.seed.js');
    const slug = projectsSeed[0].slug;
    await repos.projects.update(slug, { published: false, order: 777, role: 'EDITED' });
    await seedProjects(repos);
    const p = await repos.projects.getBySlug(slug, { includeDrafts: true });
    expect([p.published, p.order, p.role]).toEqual([false, 777, 'EDITED']);
  });
});

describe('S-05 error handler never echoes library errors', () => {
  it('S-05 invalid gzip body returns BAD_REQUEST without zlib code/message', async () => {
    const env = loadEnv({ ...base, NODE_ENV: 'production' });
    const app = createApp({ env, register: () => {} });
    const r = await request(app)
      .post('/api/x')
      .set('Content-Encoding', 'gzip')
      .set('Content-Type', 'application/json')
      .send(Buffer.from('not gzip'));
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).not.toMatch(/Z_DATA|header check/);
    expect(r.body.error.code).toBe('BAD_REQUEST');
  });
});
