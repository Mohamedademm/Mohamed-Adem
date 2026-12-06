import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom/vitest';
import App from './App.jsx';

afterEach(cleanup);

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

describe('App', () => {
  it('renders the home route', () => {
    renderAt('/');
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.queryByText('404')).not.toBeInTheDocument();
  });

  it('shows the 404 page on an unknown route', () => {
    renderAt('/does-not-exist');
    expect(screen.getByRole('heading', { name: '404' })).toBeInTheDocument();
  });

  it('routes /design to the lazy DesignDemo page', async () => {
    window.matchMedia = vi.fn().mockImplementation((q) => ({
      matches: q.includes('reduce'),
      media: q,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    renderAt('/design');
    expect(await screen.findByRole('heading', { level: 1, name: /Jetons, composants et mouvement/ })).toBeInTheDocument();
  });

  it('main.jsx loads the global stylesheet base.css', () => {
    const main = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'main.jsx'), 'utf8');
    expect(main).toContain("import './styles/base.css'");
  });
});
