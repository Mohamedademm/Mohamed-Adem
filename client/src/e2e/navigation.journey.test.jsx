import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from '../App.jsx';

// Parcours : navigation entre toutes les routes via la Nav. fetch mocke (API injoignable), aucun reseau reel.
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

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
const nav = () => within(screen.getByRole('navigation', { name: 'Navigation principale' }));
const h1 = () => screen.findByRole('heading', { level: 1 });

describe('parcours navigation', () => {
  it('Accueil -> A propos -> Projets -> Contact -> Accueil via la Nav, un seul h1 a chaque etape', async () => {
    renderAt('/fr/');
    expect(await h1()).toHaveTextContent('BEN AMARA Mohamed');
    const steps = [
      ['À propos', 'À propos'],
      ['Projets', 'Projets'],
      ['Contact', 'Contact'],
      ['Accueil', 'BEN AMARA Mohamed'],
    ];
    for (const [link, title] of steps) {
      fireEvent.click(nav().getByRole('link', { name: link }));
      expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(nav().getByRole('link', { name: link })).toHaveAttribute('aria-current', 'page');
    }
  });

  it('le lien de page courante suit la route, y compris sur un detail projet', async () => {
    renderAt('/fr/projects/al-amine');
    await screen.findByRole('heading', { level: 1, name: 'Al Amine' });
    expect(nav().getByRole('link', { name: 'Projets' })).toHaveAttribute('aria-current', 'page');
    expect(nav().getByRole('link', { name: 'Accueil' })).not.toHaveAttribute('aria-current');
  });

  it('la navigation n appelle que /api/ (aucun reseau reel)', async () => {
    renderAt('/fr/');
    await h1();
    fireEvent.click(nav().getByRole('link', { name: 'Projets' }));
    await screen.findByRole('heading', { level: 1, name: 'Projets' });
    expect(fetchMock).toHaveBeenCalled();
    for (const [url] of fetchMock.mock.calls) expect(String(url)).toMatch(/^\/api\//);
  });

  it('route inconnue : 404 avec lien de retour vers l accueil', async () => {
    renderAt('/fr/nimporte-quoi');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Retour à l’accueil' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'BEN AMARA Mohamed' })).toBeInTheDocument();
  });

  it('slug de projet inconnu : 404 (API injoignable, snapshot sans ce slug)', async () => {
    renderAt('/fr/projects/slug-inexistant');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('/design : page lazy hors Layout, un seul h1', async () => {
    renderAt('/design');
    expect(await screen.findByRole('heading', { level: 1, name: /Jetons, composants et mouvement/ })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});
