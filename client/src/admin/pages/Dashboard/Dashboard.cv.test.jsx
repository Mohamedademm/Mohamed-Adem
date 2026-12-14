import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import Dashboard from './index.jsx';
import { json, mountPage, stubFetch } from '../Messages/testUtils.jsx';

beforeEach(() => {
  localStorage.setItem('lang', 'en');
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const base = [
  ['GET', '/api/projects/admin', () => json(200, { items: [] })],
  ['GET', '/api/messages', () => json(200, { page: 1, limit: 5, total: 0, unread: 0, messages: [] })],
];

describe('Dashboard : carte CV', () => {
  it('affiche la date et la taille du CV publie', async () => {
    stubFetch([...base, ['GET', '/api/cv', () => json(200, { cv: { size: 130729, sha256: 'a'.repeat(64), publishedAt: '2026-12-02T10:00:00.000Z' } })]]);
    mountPage(<Dashboard />);
    const card = (await screen.findByText('Current CV')).closest('section');
    expect(card).toHaveTextContent(/Dec 2, 2026/);
    expect(card).toHaveTextContent(/127.7\s*KB/);
  });

  it('sans CV (404) : "No CV published" et le tableau de bord reste affiche', async () => {
    stubFetch(base);
    mountPage(<Dashboard />);
    expect(await screen.findByText('No CV published')).toBeInTheDocument();
    expect(screen.getByText('Published projects')).toBeInTheDocument();
  });
});
