import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import Messages from './index.jsx';
import { json, mkMessage, mountPage, stubFetch, user } from './testUtils.jsx';

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('lang', 'en');
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const listRoute = (items, extra = {}) => [
  'GET',
  '/api/messages',
  (url) => {
    const page = Number(new URL(url, 'http://x').searchParams.get('page'));
    return json(200, { page, limit: 10, total: items.length, unread: 1, messages: items.slice((page - 1) * 10, page * 10), ...extra });
  },
];

describe('Messages - rendu en texte', () => {
  it('un message avec <img onerror> et <script> est rendu en texte litteral, sans element injecte', async () => {
    const evil = mkMessage(1, {
      subject: '<img src=x onerror=alert(1)>',
      body: '<script>alert(1)</script><b>gras</b>',
      name: '<i>Nom</i>',
      email: 'x"><img src=x onerror=alert(1)>@test.invalid',
    });
    stubFetch([listRoute([evil])]);
    const { container } = mountPage(<Messages />, { path: '/admin/messages' });
    const row = await screen.findByRole('button', { name: /onerror/ });
    await user.click(row);
    expect(screen.getByTestId('message-body').textContent).toBe('<script>alert(1)</script><b>gras</b>');
    expect(container.querySelector('script, img, b, i')).toBeNull();
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it('un courriel valide devient un lien mailto strict', async () => {
    stubFetch([listRoute([mkMessage(1)])]);
    const { container } = mountPage(<Messages />, { path: '/admin/messages' });
    await user.click(await screen.findByRole('button', { name: /Sujet 1/ }));
    expect(container.querySelector('a[href="mailto:v1@test.invalid"]')).not.toBeNull();
  });
});

describe('Messages - lu / non lu', () => {
  it('bascule : appelle PATCH avec { read } et l en-tete CSRF, puis recharge', async () => {
    const calls = stubFetch([
      ['PATCH', '/api/messages/', () => json(200, { message: mkMessage(1, { read: true }) })],
      listRoute([mkMessage(1)]),
    ]);
    mountPage(<Messages />, { path: '/admin/messages' });
    await user.click(await screen.findByRole('button', { name: /Sujet 1/ }));
    await user.click(screen.getByRole('button', { name: 'Mark as read' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    const patch = calls.find((c) => c.method === 'PATCH');
    expect(patch.url).toBe(`/api/messages/${'1'.padStart(24, '0')}`);
    expect(JSON.parse(patch.init.body)).toEqual({ read: true });
    expect(patch.init.headers['x-requested-with']).toBe('portfolio');
    await waitFor(() => expect(calls.filter((c) => c.method === 'GET' && c.url.startsWith('/api/messages')).length).toBeGreaterThan(1));
  });
});

describe('Messages - suppression avec dialogue', () => {
  const setup = async () => {
    const calls = stubFetch([['DELETE', '/api/messages/', () => json(200, { ok: true })], listRoute([mkMessage(1)])]);
    mountPage(<Messages />, { path: '/admin/messages' });
    await user.click(await screen.findByRole('button', { name: /Sujet 1/ }));
    const opener = screen.getByRole('button', { name: 'Delete' });
    await user.click(opener);
    return { calls, opener };
  };

  it('ouvre un alertdialog nomme, focus sur Annuler, aucune suppression avant confirmation', async () => {
    const { calls } = await setup();
    const dlg = screen.getByRole('alertdialog', { name: 'Delete this message?' });
    expect(dlg).toHaveAttribute('aria-modal', 'true');
    expect(dlg).toHaveAccessibleDescription('This cannot be undone.');
    expect(within(dlg).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  });

  it('piege le focus : Tab sur le dernier bouton revient au premier, Maj+Tab sur le premier va au dernier', async () => {
    await setup();
    const dlg = screen.getByRole('alertdialog');
    const cancel = within(dlg).getByRole('button', { name: 'Cancel' });
    const del = within(dlg).getByRole('button', { name: 'Delete' });
    del.focus();
    expect(user.tab()).toBe(true);
    expect(cancel).toHaveFocus();
    expect(user.tab({ shift: true })).toBe(true);
    expect(del).toHaveFocus();
  });

  it('Echap annule, ferme, restitue le focus au declencheur, sans DELETE', async () => {
    const { calls, opener } = await setup();
    user.key('Escape');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(opener).toHaveFocus();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  });

  it('Annuler ferme sans DELETE ; Confirmer envoie DELETE avec CSRF', async () => {
    const { calls } = await setup();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dlg = screen.getByRole('alertdialog');
    await user.click(within(dlg).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true));
    expect(calls.find((c) => c.method === 'DELETE').init.headers['x-requested-with']).toBe('portfolio');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });
});

describe('Messages - pagination et etats', () => {
  it('pagine : suivant demande la page 2, le numero reste hors URL', async () => {
    const items = Array.from({ length: 12 }, (_, i) => mkMessage(i + 1));
    const calls = stubFetch([listRoute(items)]);
    mountPage(<Messages />, { path: '/admin/messages' });
    expect(await screen.findByTestId('page-indicator')).toHaveTextContent('Page 1 / 2');
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(screen.getByTestId('page-indicator')).toHaveTextContent('Page 2 / 2'));
    expect(calls.some((c) => c.url.includes('page=2'))).toBe(true);
    expect(await screen.findByRole('button', { name: /Sujet 11/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(window.location.search).toBe('');
  });

  it('etat vide', async () => {
    stubFetch([listRoute([])]);
    mountPage(<Messages />, { path: '/admin/messages' });
    expect(await screen.findByText('No messages.')).toBeInTheDocument();
  });

  it('erreur serveur : alerte + bouton Reessayer ; aucun stockage utilise', async () => {
    stubFetch([['GET', '/api/messages', () => json(500, { error: { code: 'X', message: 'secret interne' } })]]);
    mountPage(<Messages />, { path: '/admin/messages' });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong');
    expect(alert).not.toHaveTextContent('secret interne');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(sessionStorage.length).toBe(0);
    expect(localStorage.getItem('admin')).toBeNull();
  });

  it('401 en cours de session : session invalidee (le contenu disparait)', async () => {
    stubFetch([['GET', '/api/messages', () => json(401, { error: { code: 'UNAUTHORIZED', message: 'x' } })]]);
    mountPage(<Messages />, { path: '/admin/messages' });
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });
});
