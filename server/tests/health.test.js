import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';

const baseEnv = {
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://localhost:27017/portfolio_test',
  JWT_SECRET: 'test-secret-test-secret-test-secret',
  ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD_HASH: 'change-me',
  CLIENT_ORIGIN: 'http://localhost:5173',
};

const makeApp = (overrides = {}, register) =>
  createApp({ env: loadEnv({ ...baseEnv, ...overrides }), register });

describe('api', () => {
  it('health returns body {status:ok}', async () => {
    const res = await request(makeApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('unknown route returns JSON 404 body', async () => {
    const res = await request(makeApp()).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
  });

  it('error handler hides stack when NODE_ENV=production', async () => {
    const boom = (app) =>
      app.get('/api/boom', () => {
        throw new Error('secret internal detail');
      });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const prod = await request(makeApp({ NODE_ENV: 'production' }, boom)).get('/api/boom');
    expect(prod.status).toBe(500);
    expect(prod.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });
    expect(JSON.stringify(prod.body)).not.toMatch(/stack|secret internal detail/);

    const dev = await request(makeApp({ NODE_ENV: 'development' }, boom)).get('/api/boom');
    expect(dev.body.error.stack).toBeDefined();
    vi.restoreAllMocks();
  });

  it('rejects bodies over 100kb with a JSON 413', async () => {
    const app = makeApp({}, (a) => a.post('/api/echo', (req, res) => res.json(req.body)));
    const res = await request(app)
      .post('/api/echo')
      .send({ big: 'x'.repeat(120 * 1024) });
    expect(res.status).toBe(413);
    expect(res.body.error).toBeDefined();
  });

  it('cors only allows CLIENT_ORIGIN', async () => {
    const app = makeApp();
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const bad = await request(app).get('/api/health').set('Origin', 'http://evil.example.test');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('sets security headers (helmet) and no x-powered-by', async () => {
    const res = await request(makeApp()).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
