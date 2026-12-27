import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '../../i18n/I18nContext.jsx';
import Layout from '../../layout/Layout.jsx';
import RouteErrorBoundary from './RouteErrorBoundary.jsx';

afterEach(cleanup);

function Boom({ ok }) {
  if (!ok) throw new Error('secret-detail');
  return <p>contenu ok</p>;
}

describe('RouteErrorBoundary', () => {
  it('erreur de rendu : message neutre, pas de detail technique, hors-route intact', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <div>
        <p>nav</p>
        <RouteErrorBoundary lang="fr">
          <Boom ok={false} />
        </RouteErrorBoundary>
      </div>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Cette page ne peut pas s’afficher');
    expect(document.body.textContent).not.toMatch(/secret-detail/);
    expect(screen.getByText('nav')).toBeInTheDocument();
  });

  it('langue EN et pas d erreur : enfants rendus', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(
      <RouteErrorBoundary lang="en" resetKey="/a">
        <Boom ok={false} />
      </RouteErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('This page cannot be displayed');
    rerender(
      <RouteErrorBoundary lang="en" resetKey="/b">
        <Boom ok />
      </RouteErrorBoundary>,
    );
    expect(screen.getByText('contenu ok')).toBeInTheDocument();
  });
});

describe('RouteErrorBoundary : issues de secours', () => {
  it.each([
    ['fr', 'Retour à l’accueil', '/fr/', 'Recharger la page'],
    ['en', 'Back to home', '/en/', 'Reload the page'],
  ])('%s : lien accueil de la langue et bouton Recharger (cibles tactiles)', (lang, home, href, reloadName) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    render(
      <RouteErrorBoundary lang={lang}>
        <Boom ok={false} />
      </RouteErrorBoundary>,
    );
    const link = screen.getByRole('link', { name: home });
    expect(link).toHaveAttribute('href', href);
    const button = screen.getByRole('button', { name: reloadName });
    for (const el of [link, button]) expect(el).toHaveClass('min-h-touch', 'min-w-touch');
    button.click();
    expect(reload).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe('RouteErrorBoundary dans le Layout', () => {
  it('page en erreur : navigation et pied de page restent affiches', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: q.includes('reduce'), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    HTMLCanvasElement.prototype.getContext = () => null;
    render(
      <I18nProvider lang="en">
        <MemoryRouter initialEntries={['/en/about/']}>
          <Routes>
            <Route path="en" element={<Layout />}>
              <Route path="about" element={<Boom ok={false} />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('This page cannot be displayed');
    expect(screen.getByRole('navigation')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });
});
