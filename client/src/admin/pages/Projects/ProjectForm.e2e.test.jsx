// D3 : le VRAI formulaire + le VRAI client api/admin.js contre la VRAIE app Express (buildServerApp, depots fake en memoire).
// Aucun fetch factice : seul un pot de cookies relaie vers le vrai fetch. Mot de passe jetable, e-mail en .test.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { buildServerApp } from '../../../../../server/src/server.js';
import { loadEnv } from '../../../../../server/src/config/env.js';
import { createMemoryRepositories } from '../../../../../server/src/repositories/memory.js';
import { I18nProvider } from '../../../i18n/I18nContext.jsx';
import { adminApi } from '../../../api/admin.js';
import { AuthProvider } from '../../context/AuthContext.jsx';
import ProjectForm from './ProjectForm.jsx';

const serverRequire = createRequire(resolve(process.cwd(), '../server/package.json'));
const bcrypt = serverRequire('bcryptjs');

const PASSWORD = 'jetable-d3-passphrase';
const EMAIL = 'admin@example.test';
const realFetch = globalThis.fetch;
let server;
let base;
let jar = '';

async function jarFetch(url, init = {}) {
  const headers = { ...(init.headers ?? {}) };
  if (jar) headers.Cookie = jar;
  const res = await realFetch(String(url).startsWith('/') ? `${base}${url}` : url, { ...init, headers });
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(';');
    const [name, value] = pair.split('=');
    const rest = jar.split('; ').filter((p) => p && !p.startsWith(`${name}=`));
    jar = (value === '' ? rest : [...rest, pair]).join('; ');
  }
  return res;
}

beforeAll(async () => {
  const env = loadEnv({
    NODE_ENV: 'test',
    MONGODB_URI: 'mongodb://localhost:27017/portfolio_test',
    JWT_SECRET: 'd3-secret-d3-secret-d3-secret-d3-00',
    ADMIN_EMAIL: EMAIL,
    ADMIN_PASSWORD_HASH: bcrypt.hashSync(PASSWORD, 4),
    CLIENT_ORIGIN: 'http://localhost:5173',
  });
  const app = buildServerApp({ env, repos: createMemoryRepositories() });
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
  vi.stubGlobal('fetch', jarFetch);
  await adminApi.login(EMAIL, PASSWORD);
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(cleanup);

const fill = () => {
  const set = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
  set('Slug (identifiant dans l’URL)', 'mon-projet');
  for (const lng of ['français', 'anglais']) {
    set(`Titre (${lng})`, 'Titre');
    set(`Résumé (${lng})`, 'Résumé');
    set(`Problème (${lng})`, 'P');
    set(`Solution (${lng})`, 'S');
    set(`Résultat (${lng})`, 'R');
  }
  set('Rôle', 'Dev');
};

/** Le miroir de validation client est a jour : on simule un client en retard sur le serveur en alterant le corps envoye. */
const staleClientApi = {
  ...adminApi,
  post: (path, body, opts) => adminApi.post(path, { ...body, slug: 'admin', title: { ...body.title, fr: '' } }, opts),
};

describe('D3 : erreurs 400 par champ, serveur reel', () => {
  it('le serveur repond bien sous error.details (chaines) : le client les affiche par champ', async () => {
    const raw = await jarFetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-requested-with': 'portfolio' },
      body: JSON.stringify({ slug: 'admin', title: { fr: '', en: 'x' } }),
    });
    const body = await raw.json();
    expect(raw.status).toBe(400);
    expect(body.error.fields).toBeUndefined();
    expect(typeof body.error.details.slug).toBe('string');

    render(
      <I18nProvider>
        <MemoryRouter initialEntries={['/admin/projects/new']}>
          <AuthProvider api={adminApi}>
            <Routes>
              <Route path="/admin/projects/new" element={<ProjectForm api={staleClientApi} mode="create" />} />
              <Route path="/admin/login" element={<h1>Connexion</h1>} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </I18nProvider>,
    );
    await screen.findByLabelText('Rôle');
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    const slug = screen.getByLabelText('Slug (identifiant dans l’URL)');
    await waitFor(() => expect(slug).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByLabelText('Titre (français)')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Titre (anglais)')).not.toHaveAttribute('aria-invalid');
    // Message par champ, relie au champ par aria-describedby.
    const msgId = slug.getAttribute('aria-describedby').split(' ').pop();
    expect(document.getElementById(msgId)).toHaveTextContent('Refusé par le serveur.');
    // Resume d'erreurs : present, focalise (resultat asynchrone), avec un lien par champ refuse.
    const summary = screen.getByText('Le formulaire contient des erreurs :').closest('[role="alert"]');
    await waitFor(() => expect(summary).toHaveFocus());
    expect(summary.querySelectorAll('a')).toHaveLength(2);
    fireEvent.click(summary.querySelector('a'));
    expect(['Slug (identifiant dans l’URL)', 'Titre (français)'].map((l) => screen.getByLabelText(l))).toContain(document.activeElement);
  });
});
