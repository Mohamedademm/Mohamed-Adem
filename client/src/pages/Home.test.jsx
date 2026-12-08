import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import snapshot from '../content/projects.snapshot.json';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import Home from './Home.jsx';

const gsapSpies = vi.hoisted(() => ({ registerPlugin: vi.fn() }));
vi.mock('gsap', () => {
  const gsap = {
    registerPlugin: gsapSpies.registerPlugin,
    context: (fn) => {
      fn();
      return { revert: () => {} };
    },
    utils: { toArray: () => [] },
    from: () => {},
  };
  return { gsap, default: gsap };
});
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: { name: 'ScrollTrigger' } }));

const setReduced = (reduced) => {
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: reduced && q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
};

beforeEach(() => {
  localStorage.clear();
  gsapSpies.registerPlugin.mockClear();
  setReduced(true);
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const renderHome = () =>
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/fr/projects" element={<p>PAGE PROJETS</p>} />
          <Route path="/fr/contact" element={<p>PAGE CONTACT</p>} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  );

describe('Home', () => {
  it('un seul h1 : le nom ; titres de section en h2 puis h3', async () => {
    renderHome();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('BEN AMARA Mohamed');
    expect(await screen.findAllByRole('heading', { level: 3 })).not.toHaveLength(0);
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThanOrEqual(2);
  });

  it('Home affiche 3 projets issus du snapshot', async () => {
    renderHome();
    const items = await screen.findAllByRole('article');
    expect(items).toHaveLength(3);
    const expected = [...snapshot].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).slice(0, 3);
    expected.forEach((p, i) => {
      const link = within(items[i]).getByRole('link', { name: p.title.fr });
      expect(link).toHaveAttribute('href', `/fr/projects/${p.slug}/`);
    });
  });

  it('les CTA vers projets et contact naviguent sans rechargement', async () => {
    renderHome();
    expect(screen.getByRole('link', { name: /Voir mes projets/ })).toHaveAttribute('href', '/fr/projects/');
    expect(screen.getByRole('link', { name: /Me contacter/ })).toHaveAttribute('href', '/fr/contact/');
    fireEvent.click(screen.getByRole('link', { name: /Me contacter/ }));
    expect(await screen.findByText('PAGE CONTACT')).toBeInTheDocument();
  });

  it('liens sociaux pointent vers les bons profils', () => {
    renderHome();
    const section = screen.getByRole('region', { name: 'Retrouvez-moi en ligne' });
    const hrefs = Object.fromEntries(
      within(section)
        .getAllByRole('link')
        .map((a) => [a.textContent.split(' ')[0], a]),
    );
    expect(hrefs.GitHub).toHaveAttribute('href', 'https://github.com/Mohamedademm');
    expect(hrefs.LinkedIn).toHaveAttribute('href', 'https://www.linkedin.com/in/mohamed-adem-20mt047147');
    expect(hrefs.Instagram).toHaveAttribute('href', 'https://www.instagram.com/adem.mohamed0');
    Object.values(hrefs).forEach((a) => {
      expect(a).toHaveAttribute('rel', 'noopener noreferrer');
      expect(a).toHaveAttribute('target', '_blank');
    });
  });

  it('le texte d intro provisoire porte un badge en DEV et aucun badge en production', () => {
    const { container, unmount } = renderHome();
    expect(container.querySelector('[data-provisional="home.intro"]')).not.toBeNull();
    unmount();
    vi.stubEnv('DEV', false);
    const prod = renderHome();
    expect(prod.container.querySelector('[data-provisional]')).toBeNull();
  });

  it('mouvement : GSAP jamais charge sous prefers-reduced-motion, charge sinon', async () => {
    setReduced(true);
    const first = renderHome();
    await new Promise((r) => setTimeout(r, 30));
    expect(gsapSpies.registerPlugin).not.toHaveBeenCalled();
    first.unmount();

    setReduced(false);
    renderHome();
    await waitFor(() => expect(gsapSpies.registerPlugin).toHaveBeenCalledTimes(1));
  });

  it('contenu visible sans animation : aucun element n est masque en ligne', async () => {
    const { container } = renderHome();
    await screen.findAllByRole('article');
    container.querySelectorAll('[data-reveal]').forEach((el) => {
      expect(el.style.opacity).toBe('');
    });
  });
});
