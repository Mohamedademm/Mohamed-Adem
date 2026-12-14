import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from '../../App.jsx';
import Nav from './Nav.jsx';

beforeEach(() => {
  localStorage.clear();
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

describe('T8.7 navigation', () => {
  it('ordre DOM = ordre visuel', () => {
    const { container } = render(
      <Nav brand="B" links={[{ href: '/a', label: 'Lien A' }]} actions={<button type="button">Action</button>} />,
    );
    const link = screen.getByRole('link', { name: 'Lien A' });
    const action = screen.getByRole('button', { name: 'Action' });
    // a md : marque, liens, actions. Le DOM doit suivre, sans md:order-last qui inverse l'ordre visuel.
    expect(link.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.innerHTML).not.toContain('md:order-last');
  });

  it('ordre DOM = ordre visuel sous md (menu ouvert) : marque, bouton, liste, actions, sans order-*', () => {
    const { container } = render(
      <Nav brand="B" links={[{ href: '/a', label: 'Lien A' }]} actions={<button type="button">Action</button>} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    const brand = screen.getByRole('link', { name: 'B' });
    const toggle = screen.getByRole('button', { name: 'Fermer le menu' });
    const link = screen.getByRole('link', { name: 'Lien A' });
    const action = screen.getByRole('button', { name: 'Action' });
    const follows = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(brand, toggle)).toBe(true);
    expect(follows(toggle, link)).toBe(true);
    expect(follows(link, action)).toBe(true);
    expect(container.innerHTML).not.toMatch(/(^|[\s"])(md:)?order-/);
  });

  it('aria-label de la bascule en langue cible', async () => {
    renderAt('/fr/');
    const toFr = await screen.findByRole('link', { name: 'Switch to English (EN)' });
    expect(toFr).toHaveAttribute('lang', 'en');
    expect(toFr).toHaveTextContent('EN'); // 2.5.3 : le nom accessible contient le texte visible
    cleanup();
    renderAt('/en/');
    const toEn = await screen.findByRole('link', { name: 'Passer en français (FR)' });
    expect(toEn).toHaveAttribute('lang', 'fr');
    expect(toEn).toHaveTextContent('FR');
  });

  it("lien d'evitement min-h-touch", async () => {
    renderAt('/fr/');
    const skip = await screen.findByRole('link', { name: /contenu/i });
    expect(skip.className).toContain('focus:min-h-touch');
  });
});
