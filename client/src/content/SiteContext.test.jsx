import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { renderToString } from 'react-dom/server';
import { SiteProvider, useSite, __resetSiteStore } from './SiteContext.jsx';
import snapshot from './site.snapshot.json';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  __resetSiteStore();
});

function Probe() {
  const site = useSite();
  return <p data-testid="name">{site.profile.name}</p>;
}

const pending = () => {
  let resolve;
  const fn = vi.fn(() => new Promise((r) => (resolve = r)));
  vi.stubGlobal('fetch', fn);
  return { fn, resolve: (body) => resolve({ ok: true, status: 200, json: async () => body }) };
};

describe('SiteContext', () => {
  it('premier rendu serveur = premier rendu client (snapshot synchrone, API en attente)', () => {
    const { fn } = pending();
    const server = renderToString(<Probe />);
    const { container } = render(<Probe />);
    expect(container.innerHTML).toBe(server);
    expect(server).toContain(snapshot.profile.name);
    expect(fn).toHaveBeenCalledTimes(1); // l API n est appelee que cote client, une seule fois
  });

  it('remplace le snapshot par l API quand la reponse est valide', async () => {
    const api = pending();
    render(<Probe />);
    const body = { site: { ...JSON.parse(JSON.stringify(snapshot)), profile: { ...snapshot.profile, name: 'Depuis API' } } };
    await act(async () => api.resolve(body));
    expect(screen.getByTestId('name')).toHaveTextContent('Depuis API');
  });

  it('garde le snapshot si l API repond un corps invalide', async () => {
    const api = pending();
    render(<Probe />);
    await act(async () => api.resolve({ site: { profile: { name: 7 } } }));
    expect(screen.getByTestId('name')).toHaveTextContent(snapshot.profile.name);
  });

  it('garde le snapshot si fetch rejette (API eteinte)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('down'); }));
    render(<Probe />);
    await act(async () => {});
    expect(screen.getByTestId('name')).toHaveTextContent(snapshot.profile.name);
  });

  it('SiteProvider avec value : n appelle pas l API et fournit la valeur', () => {
    const fn = vi.fn();
    vi.stubGlobal('fetch', fn);
    const value = { ...snapshot, profile: { ...snapshot.profile, name: 'Injecte' } };
    render(<SiteProvider value={value}><Probe /></SiteProvider>);
    expect(screen.getByTestId('name')).toHaveTextContent('Injecte');
    expect(fn).not.toHaveBeenCalled();
  });
});
