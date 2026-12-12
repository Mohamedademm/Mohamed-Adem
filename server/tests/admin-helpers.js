import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { getSessionState } from '../src/middleware/sessionState.js';
import { createProjectsRouter } from '../src/routes/projects.js';
import { createContactRouter } from '../src/routes/contact.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';

export const SECRET = 'test-secret-test-secret-test-secret';
export const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://localhost:27017/portfolio_test',
  JWT_SECRET: SECRET,
  ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD_HASH: 'x',
  CLIENT_ORIGIN: 'http://localhost:5173',
});
export const CSRF = { 'X-Requested-With': 'portfolio' };
export const cookie = () =>
  `portfolio_token=${jwt.sign({ role: 'admin', ...getSessionState(env).claims() }, SECRET, { algorithm: 'HS256', subject: 'admin@example.test', expiresIn: 600 })}`;

export const validProject = (slug, extra = {}) => ({
  slug,
  title: { fr: `Titre ${slug}`, en: `Title ${slug}` },
  summary: { fr: 'Resume', en: 'Summary' },
  problem: { fr: 'Probleme', en: 'Problem' },
  solution: { fr: 'Solution', en: 'Solution' },
  result: { fr: 'Resultat', en: 'Result' },
  stack: ['React'],
  role: 'Developer',
  repos: [],
  order: 1,
  ...extra,
});

export function makeApp() {
  const repos = createMemoryRepositories();
  const app = createApp({
    env,
    register(a) {
      a.use('/api/projects', createProjectsRouter({ env, repos }));
      a.use('/api', createContactRouter({ env, repos }));
    },
  });
  return { app, repos };
}

/** Authenticated + CSRF-protected request helper. */
export const asAdmin = (r) => r.set('Cookie', cookie()).set(CSRF);
export { request };

export async function seedMessage(repos, over = {}) {
  return repos.messages.create({
    name: 'Visitor',
    email: 'visitor@example.test',
    subject: 'Hello',
    body: 'Body',
    ipHash: 'h',
    ...over,
  });
}
