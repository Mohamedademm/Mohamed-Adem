import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

const from = vi.fn();
const revert = vi.fn();
vi.mock('gsap', () => {
  const gsap = {
    context: vi.fn((fn) => {
      fn();
      return { revert };
    }),
    from,
  };
  return { gsap, default: gsap };
});
vi.mock('../styles/base.css', () => ({}));

import DesignDemo from './DesignDemo.jsx';

function mockMedia(reduced) {
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: reduced && q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

let raf;
beforeEach(() => {
  from.mockClear();
  revert.mockClear();
  raf = vi.fn(() => 1);
  vi.stubGlobal('requestAnimationFrame', raf);
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx);
  document.documentElement.dataset.theme = 'dark';
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('DesignDemo', () => {
  it('DesignDemo shows every component family', () => {
    mockMedia(false);
    const { container } = render(<DesignDemo />);
    expect(screen.getByRole('navigation', { name: 'Navigation de la démonstration' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Passer au theme clair' })).toBeInTheDocument();
    for (const name of ['Couleurs', 'Typographie', 'Composants', 'Mouvement']) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Principal' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Lien' })).toBeInTheDocument();
    expect(screen.getByText('Erreur', { selector: 'span' })).toBeInTheDocument();
    expect(container.querySelectorAll('canvas')).toHaveLength(1);
  });

  it('DesignDemo has one h1 and no hardcoded style or hex', () => {
    mockMedia(false);
    const { container } = render(<DesignDemo />);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.innerHTML).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    const styled = [...container.querySelectorAll('[style]')].filter((e) => e.tagName !== 'CANVAS');
    expect(styled).toHaveLength(0);
  });

  it('DesignDemo theme toggle switches data-theme', () => {
    mockMedia(false);
    render(<DesignDemo />);
    fireEvent.click(screen.getByRole('button', { name: 'Passer au theme clair' }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('DesignDemo reduced motion: states it and never loads gsap', async () => {
    mockMedia(true);
    render(<DesignDemo />);
    expect(screen.getByTestId('motion-state')).toHaveTextContent('Mouvement réduit');
    await new Promise((r) => setTimeout(r, 50));
    expect(from).not.toHaveBeenCalled();
    expect(raf).not.toHaveBeenCalled();
  });

  it('DesignDemo normal motion: loads gsap lazily and reverts on unmount', async () => {
    mockMedia(false);
    const { unmount } = render(<DesignDemo />);
    expect(screen.getByTestId('motion-state')).toHaveTextContent('Mouvement actif');
    await waitFor(() => expect(from).toHaveBeenCalledTimes(1));
    unmount();
    expect(revert).toHaveBeenCalled();
  });
});
