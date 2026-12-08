import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from '../App.jsx';
import snapshot from '../content/projects.snapshot.json';

const fetchMock = vi.fn();
beforeEach(() => {
  localStorage.clear();
  HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = vi.fn();
  fetchMock.mockReset().mockRejectedValue(new TypeError('offline'));
  vi.stubGlobal('fetch', fetchMock);
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

let currentUrl = '';
function UrlProbe() {
  const loc = useLocation();
  currentUrl = `${loc.pathname}${loc.search}`;
  return null;
}
const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <UrlProbe />
      <App />
    </MemoryRouter>,
  );

// Valeur attendue calculee independamment du code de filtre : comptage direct dans le snapshot.
const usesReact = (p) => p.stack.some((s) => /^React(\s|$)/.test(s));
const cards = () => screen.getAllByRole('article');
const filterBtn = (name) => screen.getByRole('button', { name: new RegExp(`^(✓)?\\s*${name}$`) });

describe('parcours projets', () => {
  it('liste (API injoignable -> snapshot) : 9 projets sans filtre', async () => {
    renderAt('/fr/projects/');
    await screen.findByRole('link', { name: 'Al Amine' });
    expect(cards()).toHaveLength(9);
    expect(snapshot).toHaveLength(9);
  });

  it('filtre React -> detail -> retour : seuls les projets React, URL ?tech=, puis liste complete', async () => {
    renderAt('/fr/projects/');
    await screen.findByRole('link', { name: 'Al Amine' });
    const expected = snapshot.filter(usesReact);
    expect(expected.length).toBeGreaterThan(0);
    expect(expected.length).toBeLessThan(9);

    fireEvent.click(filterBtn('React'));
    await waitFor(() => expect(cards()).toHaveLength(expected.length));
    expect(currentUrl).toBe('/fr/projects/?tech=React');
    expect(filterBtn('React')).toHaveAttribute('aria-pressed', 'true');
    for (const article of cards()) expect(article.textContent).toMatch(/React/);

    // Detail du premier projet affiche (lien = titre FR).
    const first = expected.slice().sort((a, b) => a.order - b.order)[0];
    fireEvent.click(screen.getByRole('link', { name: first.title.fr }));
    expect(await screen.findByRole('heading', { level: 1, name: first.title.fr })).toBeInTheDocument();
    expect(currentUrl).toBe(`/fr/projects/${first.slug}/`);

    fireEvent.click(screen.getByRole('link', { name: 'Tous les projets' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Projets' })).toBeInTheDocument();
    await waitFor(() => expect(cards()).toHaveLength(9));
  });

  it('lien profond ?tech=React : filtre applique au chargement ; reinitialiser rend les 9 projets', async () => {
    renderAt('/fr/projects/?tech=React');
    const expected = snapshot.filter(usesReact).length;
    await waitFor(() => expect(cards()).toHaveLength(expected));
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser les filtres' }));
    await waitFor(() => expect(cards()).toHaveLength(9));
    expect(currentUrl).toBe('/fr/projects/');
  });

  it('combinaison de filtres sans resultat : message role=status accessible, aucune carte', async () => {
    renderAt('/fr/projects/');
    await screen.findByRole('link', { name: 'Al Amine' });
    fireEvent.click(filterBtn('Flutter'));
    fireEvent.click(filterBtn('React'));
    await waitFor(() => expect(screen.queryAllByRole('article')).toHaveLength(0));
    expect(screen.getByRole('status')).toHaveTextContent(/Aucun projet ne combine/);
  });

  it('detail : liens externes avec noopener noreferrer', async () => {
    renderAt('/fr/projects/al-amine');
    await screen.findByRole('heading', { level: 1, name: 'Al Amine' });
    const external = screen.getAllByRole('link').filter((a) => /^https?:/.test(a.getAttribute('href') ?? ''));
    for (const a of external.filter((x) => x.getAttribute('target') === '_blank')) {
      expect(a.getAttribute('rel')).toMatch(/noopener/);
      expect(a.getAttribute('rel')).toMatch(/noreferrer/);
    }
  });

  it('API disponible : la liste vient de l API (corps lu), pas du snapshot', async () => {
    const apiItem = { slug: 'depuis-api', order: 1, title: { fr: 'Projet depuis API', en: 'Project from API' }, summary: { fr: 'x', en: 'y' }, stack: ['React'] };
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ items: [apiItem] }) });
    renderAt('/fr/projects/');
    expect(await screen.findByRole('link', { name: 'Projet depuis API' })).toBeInTheDocument();
    expect(cards()).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'Al Amine' })).toBeNull();
  });

  it('API en erreur 500 : repli sur le snapshot (9 projets)', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
    renderAt('/fr/projects/');
    await screen.findByRole('link', { name: 'Al Amine' });
    expect(cards()).toHaveLength(9);
  });
});
