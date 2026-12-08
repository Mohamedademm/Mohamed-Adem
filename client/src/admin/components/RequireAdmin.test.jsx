import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../../i18n/I18nContext.jsx';
import { AdminApiError } from '../../api/admin.js';
import { AuthProvider, useAuth } from '../context/AuthContext.jsx';
import RequireAdmin from './RequireAdmin.jsx';
import AdminLayout from './AdminLayout.jsx';

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(cleanup);

const unauth = () => new AdminApiError({ status: 401, code: 'UNAUTHORIZED', message: 'x' });
const api = (signedIn) => ({
  me: vi.fn().mockImplementation(() => (signedIn ? Promise.resolve({ admin: { email: 'admin@test.invalid' } }) : Promise.reject(unauth()))),
  login: vi.fn(),
  logout: vi.fn().mockResolvedValue({ ok: true }),
});

let auth;
function Secret() {
  auth = useAuth();
  return <h1>Secret admin</h1>;
}
const mount = (a, path = '/admin') =>
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider api={a}>
          <Routes>
            <Route path="/admin/login" element={<h1>Login page</h1>} />
            <Route element={<AdminLayout />}>
              <Route element={<RequireAdmin />}>
                <Route path="/admin" element={<Secret />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </I18nProvider>,
  );

describe('RequireAdmin', () => {
  it('sans session : redirige vers /admin/login, le contenu protege n\'est jamais rendu', async () => {
    mount(api(false));
    expect(await screen.findByRole('heading', { name: 'Login page' })).toBeInTheDocument();
    expect(screen.queryByText('Secret admin')).not.toBeInTheDocument();
  });

  it('pendant la verification : statut de chargement, pas de contenu', () => {
    mount(api(true));
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('Secret admin')).not.toBeInTheDocument();
  });

  it('avec session : rend le contenu', async () => {
    mount(api(true));
    expect(await screen.findByRole('heading', { name: 'Secret admin' })).toBeInTheDocument();
  });

  it('401 en cours de session : retour a /admin/login', async () => {
    mount(api(true));
    await screen.findByRole('heading', { name: 'Secret admin' });
    act(() => auth.handleApiError(unauth()));
    expect(await screen.findByRole('heading', { name: 'Login page' })).toBeInTheDocument();
  });
});

describe('AdminLayout', () => {
  it('pose meta robots noindex, nofollow, remplace l\'existante, et la retire au depart', async () => {
    const pre = document.createElement('meta');
    pre.name = 'robots';
    pre.content = 'index, follow';
    document.head.appendChild(pre);
    const { unmount } = mount(api(true));
    await screen.findByRole('heading', { name: 'Secret admin' });
    const metas = [...document.head.querySelectorAll('meta[name="robots"]')];
    expect(metas).toHaveLength(1);
    expect(metas[0].getAttribute('content')).toBe('noindex, nofollow');
    unmount();
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('sans Starfield (aucun canvas), nav admin seulement avec session, deconnexion efface la session', async () => {
    const a = api(true);
    const { container } = mount(a);
    await screen.findByRole('heading', { name: 'Secret admin' });
    expect(container.querySelector('canvas')).toBeNull();
    expect(screen.getByRole('navigation', { name: /administration/i })).toBeInTheDocument();
    act(() => screen.getByRole('button', { name: /d.connecter/i }).click());
    await waitFor(() => expect(a.logout).toHaveBeenCalled());
    expect(await screen.findByRole('heading', { name: 'Login page' })).toBeInTheDocument();
  });
});
