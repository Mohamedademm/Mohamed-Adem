import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { getSessionState } from '../src/middleware/sessionState.js';
import { createImportGithubRouter } from '../src/routes/importGithub.js';
import { createGithubService } from '../src/services/github.js';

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
const cookie = `portfolio_token=${jwt.sign({ role: 'admin', ...getSessionState(env).claims() }, SECRET, { algorithm: 'HS256', subject: 'admin@example.test', expiresIn: 600 })}`;

const payload = [
  {
    name: 'AL_amin',
    language: 'TypeScript',
    html_url: 'https://github.com/Mohamedademm/AL_amin',
    pushed_at: '2026-01-02T00:00:00Z',
    private: false,
    owner: { email: 'secret@example.test' },
  },
  { name: 'evil', language: null, html_url: 'https://evil.test/x', pushed_at: null },
];
const okResponse = (body = payload) => new Response(JSON.stringify(body), { status: 200 });

function build(fetchImpl, extra = {}) {
  const github = createGithubService({ fetchImpl, ...extra });
  return createApp({
    env,
    register: (a) => a.use('/api/projects/import-github', createImportGithubRouter({ env, github })),
  });
}
const post = (app) =>
  request(app).post('/api/projects/import-github').set('Cookie', cookie).set(CSRF);

describe('github import', () => {
  it('import ignores owner in request body', async () => {
    const fetchImpl = vi.fn(async () => okResponse());
    const res = await post(build(fetchImpl)).send({
      owner: 'attacker',
      url: 'http://169.254.169.254',
    });
    expect(res.status).toBe(200);
    const [url, opts] = fetchImpl.mock.calls[0];
    expect(new URL(url).origin).toBe('https://api.github.com');
    expect(new URL(url).pathname).toBe('/users/Mohamedademm/repos');
    expect(opts.redirect).toBe('error');
    expect(JSON.stringify(fetchImpl.mock.calls)).not.toContain('attacker');
  });

  it('import uses cache within TTL (fetch called once)', async () => {
    let t = 1_000_000;
    const fetchImpl = vi.fn(async () => okResponse());
    const app = build(fetchImpl, { now: () => t });
    await post(app);
    t += 9 * 60 * 1000;
    await post(app);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    t += 2 * 60 * 1000;
    await post(app);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('import maps github payload to draft projects', async () => {
    const res = await post(build(vi.fn(async () => okResponse())));
    expect(res.body).toEqual({
      items: [
        {
          name: 'AL_amin',
          language: 'TypeScript',
          url: 'https://github.com/Mohamedademm/AL_amin',
          updatedAt: '2026-01-02T00:00:00Z',
        },
      ],
    });
  });

  it('github 500 returns 502 JSON no stack', async () => {
    const res = await post(
      build(vi.fn(async () => new Response('boom stack at /srv', { status: 500 }))),
    );
    expect(res.status).toBe(502);
    expect(res.body).toEqual({
      error: { code: 'GITHUB_UNAVAILABLE', message: 'GitHub is unavailable' },
    });
    expect(JSON.stringify(res.body)).not.toMatch(/stack|srv/);
  });

  it('network failure returns 502 without internal error text', async () => {
    const res = await post(
      build(
        vi.fn(async () => {
          throw new Error('connect ECONNREFUSED 10.0.0.5');
        }),
      ),
    );
    expect(res.status).toBe(502);
    expect(JSON.stringify(res.body)).not.toContain('10.0.0.5');
  });

  it('rate limit returns 429 JSON with Retry-After and is not cached', async () => {
    const reset = String(Math.floor(Date.now() / 1000) + 120);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('{}', {
          status: 403,
          headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset },
        }),
      )
      .mockResolvedValueOnce(okResponse());
    const app = build(fetchImpl);
    const res = await post(app);
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('GITHUB_RATE_LIMITED');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect((await post(app)).status).toBe(200);
  });

  it('oversized response is rejected with 502', async () => {
    const big = new Response('x'.repeat(1024 * 1024 + 10), { status: 200 });
    const res = await post(build(vi.fn(async () => big)));
    expect(res.status).toBe(502);
  });

  it('token is sent only as Authorization header and never in the response', async () => {
    const fetchImpl = vi.fn(async () => okResponse());
    const github = createGithubService({ token: 'ghp_fake_token_value', fetchImpl });
    const app = createApp({
      env,
      register: (a) =>
        a.use('/api/projects/import-github', createImportGithubRouter({ env, github })),
    });
    const res = await post(app);
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer ghp_fake_token_value');
    expect(fetchImpl.mock.calls[0][0]).not.toContain('ghp_');
    expect(JSON.stringify(res.body) + JSON.stringify(res.headers)).not.toContain('ghp_');
  });

  it('non-admin gets 401', async () => {
    const fetchImpl = vi.fn(async () => okResponse());
    const res = await request(build(fetchImpl)).post('/api/projects/import-github').set(CSRF);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
