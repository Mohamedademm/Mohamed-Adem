import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../../i18n/I18nContext.jsx';
import Contact from '../../pages/Contact.jsx';
import NotFound from '../../pages/NotFound.jsx';

const src = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(src, p), 'utf8');

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Lot C : 404, titres, coordonnees', () => {
  it('404 : le retour accueil est un bouton NavButton (classe min-h-touch) vers /fr/', () => {
    render(
      <MemoryRouter>
        <I18nProvider>
          <NotFound />
        </I18nProvider>
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: /accueil/i });
    expect(link).toHaveAttribute('href', '/fr/');
    expect(link.className).toContain('min-h-touch');
  });

  it('h1 : About, Projects, Contact et 404 utilisent la meme classe page-title, definie dans base.css', () => {
    for (const f of ['components/about/Intro.jsx', 'pages/Projects.jsx', 'pages/Contact.jsx', 'pages/NotFound.jsx']) {
      expect(read(f), f).toMatch(/<h1[^>]*className="page-title/);
    }
    expect(read('styles/base.css')).toMatch(/\.page-title\s*\{[^}]*var\(--text-3xl\)/);
  });

  it('Coordonnees : memes pastilles que l accueil (44 px, icone lien externe, mention nouvel onglet)', () => {
    const { container } = render(
      <MemoryRouter>
        <I18nProvider>
          <Contact />
        </I18nProvider>
      </MemoryRouter>,
    );
    const section = container.querySelector('section[aria-labelledby="contact-details-title"]');
    const links = section.querySelectorAll('a[target="_blank"]');
    expect(links.length).toBeGreaterThan(0);
    for (const a of links) {
      expect(a.className).toContain('min-h-touch');
      expect(a.className).toContain('border');
      expect(a.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
      expect(a.querySelector('.sr-only')).not.toBeNull();
      expect(a).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });
});
