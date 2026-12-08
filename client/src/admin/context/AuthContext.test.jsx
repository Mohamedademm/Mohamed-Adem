import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { AdminApiError } from '../../api/admin.js';
import { AuthProvider, useAuth } from './AuthContext.jsx';

afterEach(cleanup);

let auth;
function Probe() {
  auth = useAuth();
  return <p data-testid="s">{`${auth.status}|${auth.admin?.email ?? ''}`}</p>;
}
const mount = (api) =>
  render(
    <AuthProvider api={api}>
      <Probe />
    </AuthProvider>,
  );
const fakeApi = (over = {}) => ({
  me: vi.fn().mockResolvedValue({ admin: { email: 'admin@test.invalid' } }),
  login: vi.fn().mockResolvedValue({ ok: true, admin: { email: 'admin@test.invalid' } }),
  logout: vi.fn().mockResolvedValue({ ok: true }),
  ...over,
});
const unauth = () => new AdminApiError({ status: 401, code: 'UNAUTHORIZED', message: 'x' });

describe('AuthContext', () => {
  it('me au chargement : loading puis authenticated', async () => {
    mount(fakeApi());
    expect(screen.getByTestId('s')).toHaveTextContent('loading|');
    await waitFor(() => expect(screen.getByTestId('s')).toHaveTextContent('authenticated|admin@test.invalid'));
  });

  it('me en 401 : anonymous', async () => {
    mount(fakeApi({ me: vi.fn().mockRejectedValue(unauth()) }));
    await waitFor(() => expect(screen.getByTestId('s')).toHaveTextContent('anonymous|'));
  });

  it('login : passe en authenticated', async () => {
    const api = fakeApi({ me: vi.fn().mockRejectedValue(unauth()) });
    mount(api);
    await waitFor(() => expect(screen.getByTestId('s')).toHaveTextContent('anonymous'));
    await act(() => auth.login('admin@test.invalid', 'pw'));
    expect(api.login).toHaveBeenCalledWith('admin@test.invalid', 'pw');
    expect(screen.getByTestId('s')).toHaveTextContent('authenticated|admin@test.invalid');
  });

  it('login refuse : l\'erreur remonte et l\'etat reste anonymous', async () => {
    const api = fakeApi({ me: vi.fn().mockRejectedValue(unauth()), login: vi.fn().mockRejectedValue(unauth()) });
    mount(api);
    await waitFor(() => expect(screen.getByTestId('s')).toHaveTextContent('anonymous'));
    await act(async () => {
      await expect(auth.login('a@b.invalid', 'x')).rejects.toMatchObject({ status: 401 });
    });
    expect(screen.getByTestId('s')).toHaveTextContent('anonymous|');
  });

  it('logout vide l\'etat (email compris)', async () => {
    const api = fakeApi();
    mount(api);
    await waitFor(() => expect(screen.getByTestId('s')).toHaveTextContent('authenticated'));
    await act(() => auth.logout());
    expect(api.logout).toHaveBeenCalled();
    expect(screen.getByTestId('s')).toHaveTextContent('anonymous|');
  });

  it('logout vide l\'etat meme si le serveur est injoignable', async () => {
    mount(fakeApi({ logout: vi.fn().mockRejectedValue(new Error('offline')) }));
    await waitFor(() => expect(screen.getByTestId('s')).toHaveTextContent('authenticated'));
    await act(() => auth.logout());
    expect(screen.getByTestId('s')).toHaveTextContent('anonymous|');
  });

  it('401 en cours de session : deconnexion ; autre erreur : session conservee', async () => {
    mount(fakeApi());
    await waitFor(() => expect(screen.getByTestId('s')).toHaveTextContent('authenticated'));
    act(() => {
      expect(auth.handleApiError(new AdminApiError({ status: 500, code: 'SERVER_ERROR', message: 'x' }))).toBe(false);
    });
    expect(screen.getByTestId('s')).toHaveTextContent('authenticated');
    act(() => {
      expect(auth.handleApiError(unauth())).toBe(true);
    });
    expect(screen.getByTestId('s')).toHaveTextContent('anonymous|');
  });
});
