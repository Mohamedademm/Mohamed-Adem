import { vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '../../../i18n/I18nContext.jsx';
import { AuthProvider } from '../../context/AuthContext.jsx';

export const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

/** fetch factice : routes = [[methode, debutDeChemin, (url, init) => reponse]] ; enregistre les appels. */
export function stubFetch(routes) {
  const calls = [];
  const fn = vi.fn(async (url, init = {}) => {
    const method = (init.method ?? 'GET').toUpperCase();
    calls.push({ method, url, init });
    const hit = routes.find(([m, prefix]) => m === method && String(url).startsWith(prefix));
    if (!hit) return json(404, { error: { code: 'NOT_FOUND', message: 'x' } });
    return hit[2](url, init);
  });
  vi.stubGlobal('fetch', fn);
  return calls;
}

export function mountPage(element, { path = '/admin', signedIn = true } = {}) {
  const api = {
    me: vi.fn().mockImplementation(() =>
      signedIn ? Promise.resolve({ admin: { email: 'admin@test.invalid' } }) : Promise.reject(Object.assign(new Error('x'), { status: 401 })),
    ),
    login: vi.fn(),
    logout: vi.fn().mockResolvedValue({ ok: true }),
  };
  const view = render(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider api={api}>
          <Routes>
            <Route path="/admin" element={element} />
            <Route path="/admin/login" element={element} />
            <Route path="/admin/messages" element={element} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </I18nProvider>,
  );
  return { api, ...view };
}

export const mkMessage = (i, over = {}) => ({
  id: String(i).padStart(24, '0'),
  name: `Visiteur ${i}`,
  email: `v${i}@test.invalid`,
  subject: `Sujet ${i}`,
  body: `Corps ${i}`,
  read: false,
  createdAt: '2026-12-01T10:00:00.000Z',
  ...over,
});

/** Remplacant minimal de user-event (non installe) : clic, saisie, Tab, touches. */
export const user = {
  async click(el) {
    el.focus();
    fireEvent.click(el);
  },
  async type(el, text) {
    el.focus();
    fireEvent.change(el, { target: { value: el.value + text } });
  },
  /** Renvoie true si le gestionnaire a pris la main (preventDefault), sinon le navigateur deplacerait le focus. */
  tab({ shift = false } = {}) {
    return !fireEvent.keyDown(document.activeElement, { key: 'Tab', shiftKey: shift });
  },
  key(key) {
    fireEvent.keyDown(document.activeElement, { key });
  },
};
