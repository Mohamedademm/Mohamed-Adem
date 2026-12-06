import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import Starfield, { computeStarCount, MAX_STARS, RESIZE_DEBOUNCE_MS, shouldRegenerate } from './Starfield.jsx';

function mockMatchMedia(reduced) {
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: reduced && q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

let raf;
let caf;
let removeSpy;

beforeEach(() => {
  raf = vi.fn(() => 42);
  caf = vi.fn();
  vi.stubGlobal('requestAnimationFrame', raf);
  vi.stubGlobal('cancelAnimationFrame', caf);
  const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx);
  removeSpy = vi.spyOn(window, 'removeEventListener');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Starfield', () => {
  it('renders a single aria-hidden, non-interactive canvas', () => {
    mockMatchMedia(false);
    const { container } = render(<Starfield />);
    const canvases = container.querySelectorAll('canvas');
    expect(canvases).toHaveLength(1);
    expect(canvases[0].getAttribute('aria-hidden')).toBe('true');
    expect(canvases[0].style.pointerEvents).toBe('none');
  });

  it('does not start rAF under reduced motion', () => {
    mockMatchMedia(true);
    render(<Starfield />);
    expect(raf).not.toHaveBeenCalled();
  });

  it('starts rAF when motion is allowed', () => {
    mockMatchMedia(false);
    render(<Starfield />);
    expect(raf).toHaveBeenCalled();
  });

  it('cancels rAF and listeners on unmount', () => {
    mockMatchMedia(false);
    const { unmount } = render(<Starfield />);
    unmount();
    expect(caf).toHaveBeenCalledWith(42);
    const removed = removeSpy.mock.calls.map((c) => c[0]);
    expect(removed).toContain('resize');
  });

  it('pauses rAF when the tab is hidden and resumes when visible', () => {
    mockMatchMedia(false);
    render(<Starfield />);
    raf.mockClear();
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(caf).toHaveBeenCalled();
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(raf).toHaveBeenCalled();
  });

  it('star count capped', () => {
    expect(computeStarCount(1000, 1000)).toBeGreaterThan(computeStarCount(300, 300));
    expect(computeStarCount(10000, 10000)).toBe(MAX_STARS);
    expect(computeStarCount(0, 500)).toBe(0);
  });

  describe('resize and theme', () => {
    const setSize = (w, h) => {
      window.innerWidth = w;
      window.innerHeight = h;
    };
    beforeEach(() => {
      vi.useFakeTimers();
      mockMatchMedia(true); // pas de rAF : seul le resize compte
      setSize(400, 800);
    });
    afterEach(() => {
      vi.useRealTimers();
      document.documentElement.removeAttribute('data-theme');
    });

    it('debounces resize bursts into one redraw', () => {
      render(<Starfield />);
      const rnd = vi.spyOn(Math, 'random');
      for (let i = 0; i < 10; i += 1) {
        setSize(400 + (i + 1) * 10, 800);
        window.dispatchEvent(new Event('resize'));
      }
      expect(rnd).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(RESIZE_DEBOUNCE_MS + 10));
      const afterFirst = rnd.mock.calls.length;
      expect(afterFirst).toBeGreaterThan(0);
      act(() => vi.advanceTimersByTime(1000));
      expect(rnd.mock.calls.length).toBe(afterFirst);
    });

    it('keeps the same stars when only the height changes (mobile URL bar)', () => {
      render(<Starfield />);
      const rnd = vi.spyOn(Math, 'random');
      setSize(400, 700);
      window.dispatchEvent(new Event('resize'));
      act(() => vi.advanceTimersByTime(RESIZE_DEBOUNCE_MS + 10));
      expect(rnd).not.toHaveBeenCalled();
      expect(shouldRegenerate(400, 400)).toBe(false);
      expect(shouldRegenerate(400, 500)).toBe(true);
    });

    it('regenerates stars when the width changes', () => {
      render(<Starfield />);
      const rnd = vi.spyOn(Math, 'random');
      setSize(600, 800);
      window.dispatchEvent(new Event('resize'));
      act(() => vi.advanceTimersByTime(RESIZE_DEBOUNCE_MS + 10));
      expect(rnd).toHaveBeenCalled();
    });

    it('light theme draws indigo stars on a violet-to-indigo halo, and follows data-theme changes', async () => {
      const fills = [];
      const gradients = [];
      const ctx = new Proxy(
        {},
        {
          get: (_, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: (_o, c) => gradients.push(c) }) : () => {}),
          set: (_, k, v) => {
            if (k === 'fillStyle' && typeof v === 'string') fills.push(v);
            return true;
          },
        },
      );
      HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx);
      document.documentElement.style.setProperty('--color-text', 'rgb(1, 1, 1)');
      document.documentElement.style.setProperty('--color-indigo', 'rgb(2, 2, 2)');
      document.documentElement.style.setProperty('--color-accent', 'rgb(3, 3, 3)');
      render(<Starfield />);
      expect(fills.at(-1)).toBe('rgb(1, 1, 1)');
      expect(gradients).toHaveLength(0);
      document.documentElement.setAttribute('data-theme', 'light');
      await vi.waitFor(() => expect(fills.at(-1)).toBe('rgb(2, 2, 2)'));
      expect(gradients).toEqual(['rgb(3, 3, 3)', 'rgb(2, 2, 2)']);
      document.documentElement.removeAttribute('style');
    });
  });
});
