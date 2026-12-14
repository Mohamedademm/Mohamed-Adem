import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from '../App.jsx';
import Nav from '../components/ui/Nav.jsx';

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
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
});

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

describe('T9.5 navigation et pied de page', () => {
  it('nav contient /resume (fr et en), apres Contact, ordre DOM = ordre visuel', async () => {
    renderAt('/fr/');
    const resume = await screen.findByRole('link', { name: 'CV' });
    expect(resume).toHaveAttribute('href', '/fr/resume/');
    const contact = screen.getByRole('link', { name: 'Contact' });
    expect(contact.compareDocumentPosition(resume) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    cleanup();
    renderAt('/en/');
    expect(await screen.findByRole('link', { name: 'Resume' })).toHaveAttribute('href', '/en/resume/');
  });

  it('ordre DOM = ordre visuel sous md menu ouvert, avec Resume', async () => {
    renderAt('/en/');
    fireEvent.click(await screen.findByRole('button', { name: 'Open menu' }));
    const toggle = screen.getByRole('button', { name: 'Close menu' });
    const resume = screen.getByRole('link', { name: 'Resume' });
    const lang = screen.getByRole('link', { name: 'Passer en français (FR)' });
    const follows = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(toggle, resume)).toBe(true);
    expect(follows(resume, lang)).toBe(true);
  });

  it('lien actif : barre violette (classe nav-link-active) sur la page courante seulement', async () => {
    renderAt('/en/about/');
    const about = await screen.findByRole('link', { name: 'About' });
    expect(about).toHaveAttribute('aria-current', 'page');
    expect(about.className).toContain('nav-link-active');
    expect(screen.getByRole('link', { name: 'Projects' }).className).not.toContain('nav-link-active');
  });

  it('au defilement : fond translucide + flou 15 px, sinon fond plein', () => {
    const { container } = render(<Nav brand="B" links={[]} />);
    const nav = container.querySelector('nav');
    expect(nav.className).toContain('bg-nav');
    expect(nav.className).not.toContain('backdrop-blur');
    Object.defineProperty(window, 'scrollY', { value: 120, configurable: true });
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(nav.className).toContain('bg-nav-sticky');
    expect(nav.className).toContain('backdrop-blur-[15px]');
  });

  it("l'en-tete est fixe (sticky top-0)", async () => {
    const { container } = renderAt('/fr/');
    await screen.findByRole('link', { name: 'CV' });
    const header = container.querySelector('header');
    expect(header.className).toContain('sticky');
    expect(header.className).toContain('top-0');
  });

  it("footer sans 'SB', avec le nom et l'annee courante", async () => {
    renderAt('/en/');
    const footer = await screen.findByRole('contentinfo');
    const text = footer.textContent;
    expect(text).not.toMatch(/\bSB\b/);
    expect(text).toContain('Designed and Developed by BEN AMARA Mohamed');
    expect(text).toContain(`© ${new Date().getFullYear()} BEN AMARA Mohamed`);
  });

  it('footer fr : meme nom et annee', async () => {
    renderAt('/fr/');
    const footer = await screen.findByRole('contentinfo');
    expect(footer.textContent).toContain(`© ${new Date().getFullYear()} BEN AMARA Mohamed`);
    expect(footer.textContent).not.toMatch(/\bSB\b/);
  });
});
