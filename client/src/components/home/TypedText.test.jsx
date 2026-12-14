import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../../i18n/I18nContext.jsx';
import TypedText from './TypedText.jsx';

const setReduced = (reduced) => {
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: reduced && q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
};
const ITEMS = ['Alpha', 'Beta'];
const setup = () => {
  const r = render(
    <I18nProvider>
      <TypedText items={ITEMS} />
    </I18nProvider>,
  );
  return { ...r, typed: () => r.container.querySelector('[data-typed]').textContent };
};
const advance = (ms) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('TypedText (WCAG 2.2.2)', () => {
  it('TypedText: frappe image par image puis bascule sur le libelle suivant', () => {
    setReduced(false);
    const { typed } = setup();
    const frames = [];
    for (let i = 0; i < 12; i += 1) {
      advance(80);
      frames.push(typed());
    }
    expect(frames.slice(0, 5)).toEqual(['A', 'Al', 'Alp', 'Alph', 'Alpha']);
    advance(1700);
    advance(80 * 3);
    expect(typed().startsWith('B')).toBe(true);
  });

  it('TypedText: un bouton pause accessible est present quand l animation tourne', () => {
    setReduced(false);
    setup();
    const btn = screen.getByRole('button');
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    expect(btn).toHaveAccessibleName();
  });

  it('TypedText: pause fige le texte, lecture reprend sans repartir de zero', () => {
    setReduced(false);
    const { typed } = setup();
    advance(240);
    const btn = screen.getByRole('button');
    fireEvent.click(btn);
    expect(btn).toHaveAttribute('aria-pressed', 'true');
    const frozen = typed();
    advance(5000);
    expect(typed()).toBe(frozen);
    fireEvent.click(btn);
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    advance(160);
    expect(typed().length).toBeGreaterThan(frozen.length);
    expect(typed().startsWith(frozen)).toBe(true);
  });

  it('TypedText: reduced-motion, texte statique et aucun bouton', () => {
    setReduced(true);
    const { typed } = setup();
    advance(3000);
    expect(typed()).toBe('Alpha');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
