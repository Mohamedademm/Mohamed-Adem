import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from '../App.jsx';
import adminEn from '../locales/admin.en.js';
import adminFr from '../locales/admin.fr.js';

const SRC = resolve(process.cwd(), 'src');
const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

beforeEach(() => {
  localStorage.clear();
  HTMLCanvasElement.prototype.getContext = () => null;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'x' } }), { status: 401 })));
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('i18n admin', () => {
  it('parite stricte des cles fr/en, valeurs non vides', () => {
    expect(Object.keys(adminEn).sort()).toEqual(Object.keys(adminFr).sort());
    for (const v of [...Object.values(adminFr), ...Object.values(adminEn)]) expect(v.trim().length).toBeGreaterThan(0);
  });
});

describe('/admin : visibilite publique', () => {
  it('sitemap.xml ne mentionne jamais /admin ; robots.txt l\'interdit (Disallow, pas de balise meta sur la SPA publique)', () => {
    expect(readFileSync(resolve(process.cwd(), 'public', 'sitemap.xml'), 'utf8')).not.toMatch(/admin/i);
    const robots = readFileSync(resolve(process.cwd(), 'public', 'robots.txt'), 'utf8');
    expect(robots).toMatch(/^Disallow: \/admin$/m);
    expect(robots).not.toMatch(/^Allow: \/admin/m);
  });

  it('aucun lien /admin dans le code du site public (Nav, Layout, Footer, pages)', () => {
    const publicFiles = walk(SRC).filter(
      (p) => /\.jsx?$/.test(p) && !/[\\/](admin|e2e)[\\/]/.test(p) && !/\.test\./.test(p) && !/App\.jsx$/.test(p) && !/[\\/]locales[\\/]admin/.test(p) && !/[\\/]api[\\/]admin/.test(p),
    );
    for (const p of publicFiles) expect(readFileSync(p, 'utf8'), p).not.toMatch(/['"`]\/admin/);
  });

  it('le bundle d\'entree (App.jsx) charge l\'admin uniquement par import dynamique', () => {
    const app = readFileSync(join(SRC, 'App.jsx'), 'utf8');
    expect(app).not.toMatch(/^import .*admin/im);
    expect(app).toMatch(/lazy\(\(\) => import\('\.\/admin\/AdminRoutes\.jsx'\)\)/);
  });

  it('aucun localStorage/sessionStorage dans le code admin et api/admin', () => {
    const files = [...walk(join(SRC, 'admin')), join(SRC, 'api', 'admin.js')].filter((p) => /\.jsx?$/.test(p) && !/\.test\./.test(p));
    for (const p of files) expect(readFileSync(p, 'utf8'), p).not.toMatch(/localStorage|sessionStorage|document\.cookie/);
  });
});

describe('/admin : routage', () => {
  const renderAt = (path) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );

  it('sans session, /admin/messages redirige vers la page de connexion, noindex present, sans Starfield', async () => {
    const { container } = renderAt('/admin/messages');
    await screen.findByRole('banner');
    await vi.waitFor(() => expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow'));
    expect(screen.queryByRole('navigation', { name: /administration/i })).not.toBeInTheDocument(); // pas de nav sans session
    expect(container.querySelector('canvas')).toBeNull();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument(); // pas de pied de page public
  });
});
