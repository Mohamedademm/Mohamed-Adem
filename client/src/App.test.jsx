import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from './App.jsx';

beforeEach(() => {
  localStorage.clear();
  HTMLCanvasElement.prototype.getContext = () => null; // jsdom n'implemente pas canvas
  // Jamais de reseau reel : l'API est injoignable, le snapshot prend le relais.
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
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

const ROUTES = [
  ['/fr/', 'BEN AMARA Mohamed'],
  ['/fr/about/', 'À propos'],
  ['/fr/projects/', 'Projets'],
  ['/fr/projects/al-amine/', 'Al Amine'],
  ['/fr/contact/', 'Contact'],
  ['/page-inconnue', 'Page introuvable'],
  ['/about', 'Page introuvable'],
  ['/fr/page-inconnue/', 'Page introuvable'],
  ['/fr/projects/slug-inconnu/', 'Page introuvable'],
];

describe('App : routes', () => {
  it.each(ROUTES)('%s rend un seul h1 et le Layout complet', async (path, title) => {
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('/en/about/ : cadre complet en anglais, un seul h1', async () => {
    renderAt('/en/about/');
    expect(await screen.findByRole('heading', { level: 1, name: 'About' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
  });

  it('/design : page lazy avec son propre cadre et un seul h1', async () => {
    renderAt('/design');
    expect(await screen.findByRole('heading', { level: 1, name: /Jetons, composants et mouvement/ })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole('main')).toHaveLength(1);
  });
});

describe('App : navigation et langue', () => {
  it('la navigation change de page sans rechargement, marque la page courante et deplace le focus', async () => {
    renderAt('/fr/');
    fireEvent.click(screen.getByRole('link', { name: 'Projets' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Projets' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Projets' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('le lien parent reste courant sur le detail d un projet', async () => {
    renderAt('/fr/projects/al-amine');
    await screen.findByRole('heading', { level: 1, name: 'Al Amine' });
    expect(screen.getByRole('link', { name: 'Projets' })).toHaveAttribute('aria-current', 'page');
  });

  it('la bascule EN traduit le cadre, le contenu et html lang vers la meme page (URL /en/about/)', async () => {
    renderAt('/fr/about/');
    fireEvent.click(screen.getByRole('link', { name: /Switch to English/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'About' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('lang')).toBe('en');
    expect(screen.getByRole('link', { name: /Passer en fran/i })).toHaveAttribute('href', '/fr/about/');
  });

  it('le detail projet suit la langue du titre (snapshot) et le lien d evitement cible main', async () => {
    renderAt('/fr/projects/smart-hand-iot');
    expect(await screen.findByRole('heading', { level: 1, name: 'Smart Hand IoT' })).toBeInTheDocument();
    const skip = screen.getByRole('link', { name: 'Aller au contenu principal' });
    expect(skip).toHaveAttribute('href', '#contenu');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenu');
  });

  it('les liens sociaux du pied de page ont noopener noreferrer et pointent vers les bons profils', async () => {
    renderAt('/fr/');
    const footer = within_(screen.getByRole('contentinfo'));
    expect(footer.href('GitHub')).toBe('https://github.com/Mohamedademm');
    expect(footer.href('LinkedIn')).toBe('https://www.linkedin.com/in/mohamed-adem-20mt047147');
    expect(footer.href('Instagram')).toBe('https://www.instagram.com/adem.mohamed0');
    for (const a of screen.getByRole('contentinfo').querySelectorAll('a')) {
      expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    }
  });
});

function within_(el) {
  return { href: (label) => [...el.querySelectorAll('a')].find((a) => a.textContent.startsWith(label))?.getAttribute('href') };
}

describe('main.jsx', () => {
  it('charge la feuille de style globale base.css', () => {
    const main = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'main.jsx'), 'utf8');
    expect(main).toContain("import './styles/base.css'");
  });
});
