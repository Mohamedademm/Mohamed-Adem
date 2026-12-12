import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from '../App.jsx';

let here = '';
function Spy() {
  const l = useLocation();
  here = `${l.pathname}${l.search}`;
  return null;
}
const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Spy />
      <App />
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = '';
  HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = vi.fn();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: q.includes('reduce'), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute('content') ?? '';

describe('langue dans l URL', () => {
  it('/en/about rend l anglais sans stockage', async () => {
    renderAt('/en/about/');
    expect(await screen.findByRole('heading', { level: 1, name: 'About' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
  });

  it('/fr/about rend le francais meme si l anglais est stocke (l URL fait foi)', async () => {
    localStorage.setItem('lang', 'en');
    renderAt('/fr/about/');
    expect(await screen.findByRole('heading', { level: 1, name: 'À propos' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('fr');
  });

  it('bascule FR->EN conserve le chemin et ?tech', async () => {
    renderAt('/fr/projects/?tech=React');
    await screen.findByRole('heading', { level: 1, name: 'Projets' });
    const toggle = screen.getByRole('link', { name: /Switch to English/ });
    expect(toggle).toHaveAttribute('href', '/en/projects/?tech=React');
    expect(toggle).toHaveAttribute('hreflang', 'en');
    fireEvent.click(toggle);
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
    expect(here).toBe('/en/projects/?tech=React');
    expect(document.documentElement.lang).toBe('en');
  });

  it('les liens du cadre et des pages portent le prefixe de la langue', async () => {
    renderAt('/en/');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/en/about/');
    expect(screen.getByRole('link', { name: 'BEN AMARA Mohamed' })).toHaveAttribute('href', '/en/');
    const internal = [...document.querySelectorAll('a[href^="/"]:not([hreflang])')].map((a) => a.getAttribute('href'));
    expect(internal.length).toBeGreaterThan(4);
    expect(internal.filter((h) => !/^\/(en)\//.test(h))).toEqual([]);
  });

  it('/ redirige vers /fr/ sans stockage (navigateur non anglais)', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
    renderAt('/');
    await waitFor(() => expect(here).toBe('/fr/'));
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('/ redirige vers /en/ sans stockage si le navigateur est anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    renderAt('/');
    await waitFor(() => expect(here).toBe('/en/'));
  });

  it('/ redirige vers /en/ si en stocke', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
    localStorage.setItem('lang', 'en');
    renderAt('/');
    await waitFor(() => expect(here).toBe('/en/'));
  });

  it('chemin sans prefixe = 404 noindex', async () => {
    renderAt('/about');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument();
    await waitFor(() => expect(robots()).toMatch(/noindex/));
    expect(here).toBe('/about');
  });

  it('chemin inconnu sous un prefixe = 404 noindex dans la langue du prefixe', async () => {
    renderAt('/en/zzz/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    await waitFor(() => expect(robots()).toMatch(/noindex/));
  });
});
