import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from '../App.jsx';
import { LANG_KEY } from '../i18n/I18nContext.jsx';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = '';
  HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = vi.fn();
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
// Le bouton de langue est le seul dont le nom accessible contient le code de la langue cible entre parentheses.
const langButton = () => screen.getByRole('button', { name: /\((EN|FR)\)/ });
const mainNav = () => screen.getByRole('navigation', { name: /Navigation principale|Main navigation/ });
const toEn = () => fireEvent.click(screen.getByRole('button', { name: /\(EN\)/ }));
const toFr = () => fireEvent.click(screen.getByRole('button', { name: /\(FR\)/ }));

// [route, h1 FR, h1 EN]
const PAGES = [
  ['/', 'BEN AMARA Mohamed', 'BEN AMARA Mohamed'],
  ['/about', 'À propos', 'About'],
  ['/projects', 'Projets', 'Projects'],
  ['/projects/al-amine', 'Al Amine', 'Al Amine'],
  ['/contact', 'Contact', 'Contact'],
  ['/inconnue', 'Page introuvable', 'Page not found'],
];

describe('parcours bascule FR/EN', () => {
  it.each(PAGES)('%s : FR par defaut, bascule EN sans rechargement, lang et persistance', async (path, fr, en) => {
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: fr })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('fr');
    expect(within(mainNav()).getByRole('link', { name: 'Projets' })).toBeInTheDocument();
    toEn();
    expect(await screen.findByRole('heading', { level: 1, name: en })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem(LANG_KEY)).toBe('en');
    expect(within(mainNav()).getByRole('link', { name: 'Projects' })).toBeInTheDocument();
    expect(langButton()).toBeInTheDocument();
    toFr();
    expect(await screen.findByRole('heading', { level: 1, name: fr })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('fr');
    expect(localStorage.getItem(LANG_KEY)).toBe('fr');
  });

  it('le choix EN survit a la navigation puis a une nouvelle visite', async () => {
    renderAt('/');
    await screen.findByRole('heading', { level: 1 });
    toEn();
    fireEvent.click(within(mainNav()).getByRole('link', { name: 'About' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'About' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    cleanup();
    document.documentElement.lang = '';
    renderAt('/contact');
    expect(await screen.findByRole('heading', { level: 1, name: 'Contact' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
  });

  it('le contenu des projets suit la langue (resume de la premiere carte)', async () => {
    renderAt('/projects');
    await screen.findByRole('link', { name: 'Al Amine' });
    const before = screen.getAllByRole('article')[0].textContent;
    toEn();
    await screen.findByRole('heading', { level: 1, name: 'Projects' });
    expect(screen.getAllByRole('article')[0].textContent).not.toBe(before);
  });
});
