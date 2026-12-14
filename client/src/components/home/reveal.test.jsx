import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, act } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { useRef } from 'react';
import '@testing-library/jest-dom/vitest';
import { useScrollReveal } from './useScrollReveal.js';

const here = (p) => new URL(p, import.meta.url);

function Probe() {
  const ref = useRef(null);
  useScrollReveal(ref);
  return (
    <div ref={ref}>
      <p data-reveal data-testid="visible">haut</p>
      <p data-reveal data-testid="below">bas</p>
    </div>
  );
}

let observers;
function installIO() {
  observers = [];
  class IO {
    constructor(cb, opts) {
      this.cb = cb;
      this.opts = opts;
      this.targets = new Set();
      this.disconnect = vi.fn();
      observers.push(this);
    }
    observe(el) {
      this.targets.add(el);
    }
    unobserve(el) {
      this.targets.delete(el);
    }
  }
  vi.stubGlobal('IntersectionObserver', IO);
}

function setReduced(reduced) {
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: reduced && q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

beforeEach(() => setReduced(false));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('reveal au defilement', () => {
  it("n'importe pas gsap", () => {
    const src = readFileSync(here('./useScrollReveal.js'), 'utf8');
    expect(src).not.toMatch(/gsap/i);
    expect(src).not.toMatch(/\bimport\s*\(/);
  });

  it('impression : tout devient visible (beforeprint)', () => {
    installIO();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ top: 1500, bottom: 1540, height: 40 }));
    vi.stubGlobal('innerHeight', 800);
    const { getByTestId: g } = render(<Probe />);
    expect(g('below')).toHaveClass('reveal-pending');
    act(() => {
      window.dispatchEvent(new Event('beforeprint'));
    });
    expect(g('below').className).not.toMatch(/reveal-pending/);
  });

  it('ne masque pas un element deja dans le viewport', () => {
    installIO();
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
      return this.dataset?.testid === 'below'
        ? { top: 1500, bottom: 1540, height: 40 }
        : { top: 100, bottom: 140, height: 40 };
    });
    vi.stubGlobal('innerHeight', 800);
    const { getByTestId: g } = render(<Probe />);
    expect(g('visible').className).not.toMatch(/reveal-pending/);
    expect(g('below')).toHaveClass('reveal-pending');
    expect(observers.at(-1).targets.has(g('visible'))).toBe(false);
    spy.mockRestore();
  });

  it("revele a l'entree dans le viewport", () => {
    installIO();
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
      return this.dataset?.testid === 'below'
        ? { top: 1500, bottom: 1540, height: 40 }
        : { top: 100, bottom: 140, height: 40 };
    });
    vi.stubGlobal('innerHeight', 800);
    const { getByTestId } = render(<Probe />);
    const el = getByTestId('below');
    expect(el).toHaveClass('reveal-pending');
    const io = observers.at(-1);
    act(() => io.cb([{ target: el, isIntersecting: true }]));
    expect(el).not.toHaveClass('reveal-pending');
    expect(el).toHaveClass('reveal-in');
    spy.mockRestore();
  });

  it('visible sans IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ top: 1500, bottom: 1540, height: 40 }));
    const { getByTestId } = render(<Probe />);
    expect(getByTestId('below').className).not.toMatch(/reveal-pending/);
    spy.mockRestore();
  });

  it('reduced-motion : aucun element masque ni observe', () => {
    setReduced(true);
    installIO();
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ top: 1500, bottom: 1540, height: 40 }));
    const { getByTestId } = render(<Probe />);
    expect(getByTestId('below').className).not.toMatch(/reveal-/);
    expect(observers.every((o) => o.targets.size === 0)).toBe(true);
    spy.mockRestore();
  });

  it('demasque tout au demontage / changement vers reduced-motion (pas d element fige a opacity 0)', () => {
    installIO();
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ top: 1500, bottom: 1540, height: 40 }));
    vi.stubGlobal('innerHeight', 800);
    const { getByTestId, unmount } = render(<Probe />);
    const el = getByTestId('below');
    expect(el).toHaveClass('reveal-pending');
    const io = observers.at(-1);
    unmount();
    expect(io.disconnect).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('base.css : masquage seulement via .reveal-pending, sans mouvement sous reduced-motion', () => {
    const css = readFileSync(here('../../styles/base.css'), 'utf8');
    expect(css).toMatch(/\.reveal-pending\s*\{[^}]*opacity:\s*0/);
    expect(css).not.toMatch(/\[data-reveal\]\s*\{[^}]*opacity:\s*0/);
    const reduced = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.reveal-pending[^}]*\{[^}]*\}/);
    expect(reduced?.[0]).toMatch(/transform:\s*none/);
  });
});
