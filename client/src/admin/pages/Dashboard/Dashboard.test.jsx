import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import Dashboard from './index.jsx';
import { json, mkMessage, mountPage, stubFetch } from '../Messages/testUtils.jsx';

beforeEach(() => {
  localStorage.setItem('lang', 'en');
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Dashboard', () => {
  it('compteurs publies / brouillons / non lus et derniers messages (texte seul)', async () => {
    stubFetch([
      ['GET', '/api/projects/admin', () => json(200, { items: [{ published: true }, { published: true }, { published: false }] })],
      ['GET', '/api/messages', () => json(200, { page: 1, limit: 5, total: 2, unread: 1, messages: [mkMessage(1, { subject: '<b>x</b>' }), mkMessage(2, { read: true })] })],
    ]);
    const { container } = mountPage(<Dashboard />);
    const published = (await screen.findByText('Published projects')).closest('li');
    expect(within(published).getByText('2')).toBeInTheDocument();
    expect(within(screen.getByText('Drafts').closest('li')).getByText('1')).toBeInTheDocument();
    expect(within(screen.getByText('Unread messages').closest('li')).getByText('1')).toBeInTheDocument();
    expect(screen.getByText('<b>x</b>')).toBeInTheDocument();
    expect(container.querySelector('b')).toBeNull();
    expect(screen.getByText('Unread')).toBeInTheDocument();
    expect(screen.getByText('Read')).toBeInTheDocument();
  });

  it('aucun message : etat vide', async () => {
    stubFetch([
      ['GET', '/api/projects/admin', () => json(200, { items: [] })],
      ['GET', '/api/messages', () => json(200, { page: 1, limit: 5, total: 0, unread: 0, messages: [] })],
    ]);
    mountPage(<Dashboard />);
    expect(await screen.findByText('No messages.')).toBeInTheDocument();
  });

  it('echec API : alerte generique avec Reessayer', async () => {
    stubFetch([['GET', '/api', () => json(500, { error: { code: 'X', message: 'interne' } })]]);
    mountPage(<Dashboard />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong');
    expect(alert).not.toHaveTextContent('interne');
  });
});
