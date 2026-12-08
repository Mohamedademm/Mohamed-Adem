import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../../../i18n/I18nContext.jsx';
import { AdminApiError } from '../../../api/admin.js';
import { AuthProvider } from '../../context/AuthContext.jsx';
import Login from './index.jsx';
import { user } from '../Messages/testUtils.jsx';

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('lang', 'en');
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(cleanup);

const anon = () => Promise.reject(new AdminApiError({ status: 401, code: 'UNAUTHORIZED', message: 'x' }));
function mount(login) {
  const api = { me: vi.fn(anon), login, logout: vi.fn() };
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={['/admin/login']}>
        <AuthProvider api={api}>
          <Routes>
            <Route path="/admin/login" element={<Login />} />
            <Route path="/admin" element={<h1>Tableau</h1>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </I18nProvider>,
  );
}
const submit = async (email = 'a@test.invalid', pw = 'pw-jetable') => {
  await user.type(await screen.findByLabelText('Email address'), email);
  await user.type(screen.getByLabelText('Password'), pw);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
};

describe('Login', () => {
  it('champs labellises avec autocomplete', async () => {
    mount(vi.fn());
    const email = await screen.findByLabelText('Email address');
    expect(email).toHaveAttribute('autocomplete', 'username');
    expect(email).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password');
  });

  it.each([
    ['identifiant inconnu', { status: 401, code: 'UNKNOWN_ACCOUNT', message: 'Unknown account' }],
    ['mot de passe errone', { status: 401, code: 'BAD_PASSWORD', message: 'Wrong password' }],
    ['limitation', { status: 429, code: 'RATE_LIMITED', message: 'Too many' }],
    ['erreur serveur', { status: 500, code: 'SERVER_ERROR', message: 'boom' }],
    ['validation', { status: 400, code: 'VALIDATION_ERROR', message: 'bad' }],
  ])('echec (%s) : meme texte generique, aucun detail du serveur', async (_, err) => {
    mount(vi.fn().mockRejectedValue(new AdminApiError(err)));
    await submit();
    const alert = await screen.findByRole('alert');
    await waitFor(() => expect(alert).toHaveTextContent('Incorrect credentials.'));
    expect(alert.textContent).not.toMatch(/Unknown|Wrong|Too many|boom|bad/);
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByLabelText('Email address')).toHaveFocus();
  });

  it('panne reseau : message distinct sans lien avec le compte', async () => {
    mount(vi.fn().mockRejectedValue(new AdminApiError({ status: 0, code: 'NETWORK_ERROR', message: 'NETWORK_ERROR' })));
    await submit();
    expect(await screen.findByText('Unable to sign in right now. Please try again.')).toBeInTheDocument();
  });

  it('succes : redirige vers le tableau de bord ; mot de passe jamais stocke', async () => {
    const login = vi.fn().mockResolvedValue(undefined);
    mount(login);
    await submit('a@test.invalid', 'pw-jetable');
    expect(await screen.findByRole('heading', { name: 'Tableau' })).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith('a@test.invalid', 'pw-jetable');
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('pw-jetable');
  });
});
