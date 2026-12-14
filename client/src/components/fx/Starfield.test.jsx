import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import Starfield, { computeStarCount, MAX_DPR, MAX_STARS, RESIZE_DEBOUNCE_MS, shouldRegenerate } from './Starfield.jsx';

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

  describe('cadence et DPR', () => {
    const setSize = (w, h) => {
      window.innerWidth = w;
      window.innerHeight = h;
    };
    afterEach(() => {
      Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
    });

    it('limite la cadence a 30 images/s', () => {
      mockMatchMedia(false);
      let clears = 0;
      const ctx = new Proxy({}, { get: (_, k) => (k === 'clearRect' ? () => { clears += 1; } : () => {}), set: () => true });
      HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx);
      render(<Starfield />);
      const tick = raf.mock.calls.at(-1)[0];
      clears = 0;
      raf.mockClear();
      for (let i = 0; i < 10; i += 1) tick(1000 + i * 10); // 10 frames en 100 ms
      expect(clears).toBeLessThanOrEqual(3);
      expect(raf).toHaveBeenCalledTimes(10); // la boucle continue d'etre planifiee
    });

    it('garde 30 images/s sur un ecran 60 Hz', () => {
      mockMatchMedia(false);
      let clears = 0;
      const ctx = new Proxy({}, { get: (_, k) => (k === 'clearRect' ? () => { clears += 1; } : () => {}), set: () => true });
      HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx);
      render(<Starfield />);
      const tick = raf.mock.calls.at(-1)[0];
      clears = 0;
      for (let i = 0; i < 60; i += 1) tick(1000 + i * (1000 / 60));
      expect(clears).toBeGreaterThanOrEqual(28);
      expect(clears).toBeLessThanOrEqual(31);
    });

    it('plafonne le DPR', () => {
      mockMatchMedia(true);
      setSize(1024, 800);
      Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
      const { container } = render(<Starfield />);
      expect(MAX_DPR).toBeLessThanOrEqual(1.5);
      expect(container.querySelector('canvas').width).toBe(Math.round(1024 * MAX_DPR));
    });

    it('utilise un DPR de 1 sur mobile', () => {
      mockMatchMedia(true);
      setSize(390, 800);
      Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
      const { container } = render(<Starfield />);
      expect(container.querySelector('canvas').width).toBe(390);
    });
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
