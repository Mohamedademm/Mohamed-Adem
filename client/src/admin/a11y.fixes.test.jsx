// Correctifs a11y du verdict phase 5 : A11Y-1 (Echap apres clic fond), A11Y-2 (annonce session expiree), A11Y-3 (echec de suppression).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import { CATALOG } from '../i18n/catalog.js';
import { AdminApiError } from '../api/admin.js';
import RequireAdmin from './components/RequireAdmin.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import Login from './pages/Login/index.jsx';
import ConfirmDialog from './pages/Messages/ConfirmDialog.jsx';
import Messages from './pages/Messages/index.jsx';
import ProjectList from './pages/Projects/ProjectList.jsx';
import { json, mkMessage, mountPage, stubFetch, user } from './pages/Messages/testUtils.jsx';

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('A11Y-1 : Echap apres un clic sur le fond', () => {
  it('le clic sur le fond garde le focus dans le dialogue et Echap annule toujours', () => {
    const onCancel = vi.fn();
    render(<ConfirmDialog title="T" body="B" confirmLabel="Oui" cancelLabel="Non" onConfirm={vi.fn()} onCancel={onCancel} />);
    // Comme un navigateur : mousedown sur un element non focusable retire le focus (sauf preventDefault).
    document.activeElement.blur();
    const prevented = !fireEvent.mouseDown(screen.getByTestId('dialog-backdrop'));
    if (!prevented) document.activeElement.blur();
    expect(screen.getByRole('alertdialog').contains(document.activeElement)).toBe(true);
    user.key('Escape');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('A11Y-2 : annonce de la session expiree', () => {
  it('la region role=status existe avant l insertion du texte', async () => {
    const e401 = new AdminApiError({ status: 401, code: 'UNAUTHORIZED', message: 'x' });
    const api = { me: vi.fn().mockResolvedValue({ admin: { email: 'a@test.invalid' } }), login: vi.fn(), logout: vi.fn(), get: vi.fn().mockRejectedValue(e401) };
    const records = [];
    const obs = new MutationObserver((r) => records.push(...r));
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    render(
      <I18nProvider>
        <MemoryRouter initialEntries={['/admin/projects']}>
          <AuthProvider api={api}>
            <Routes>
              <Route path="/admin/login" element={<Login />} />
              <Route element={<RequireAdmin />}>
                <Route path="/admin/projects" element={<ProjectList api={api} />} />
              </Route>
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </I18nProvider>,
    );
    const text = await screen.findByText(/Votre session a expiré/);
    await new Promise((r) => setTimeout(r, 0));
    records.push(...obs.takeRecords());
    obs.disconnect();
    const region = text.closest('[role="status"]');
    expect(region).not.toBeNull();
    // Le texte doit etre arrive DANS une region deja presente (mutation dont la cible est la region ou un de ses descendants).
    expect(records.some((r) => r.target !== region.parentElement && (r.target === region || region.contains(r.target)) && r.addedNodes.length > 0)).toBe(true);
  });
});

describe('A11Y-3 : echec de suppression', () => {
  it('Messages : le dialogue reste ouvert avec un role=alert de suppression (pas d enregistrement)', async () => {
    localStorage.setItem('lang', 'en');
    stubFetch([
      ['DELETE', '/api/messages/', () => json(500, { error: { code: 'X', message: 'x' } })],
      ['GET', '/api/messages', () => json(200, { page: 1, limit: 10, total: 1, unread: 1, messages: [mkMessage(1)] })],
    ]);
    mountPage(<Messages />, { path: '/admin/messages' });
    await user.click(await screen.findByRole('button', { name: /Sujet 1/ }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    const alert = await within(await screen.findByRole('alertdialog')).findByRole('alert');
    expect(alert).toHaveTextContent('Deletion failed');
    expect(alert.textContent).not.toMatch(/sav|enregistr/i);
  });

  it('textes FR/EN : deleteError parle de suppression, cles identiques', () => {
    expect(CATALOG.fr.admin['common.deleteError']).toMatch(/suppression/);
    expect(CATALOG.en.admin['common.deleteError']).toMatch(/Deletion/);
    expect(CATALOG.fr.admin['common.deleteError']).not.toMatch(/enregistr/);
  });
});
