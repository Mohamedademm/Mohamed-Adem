import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import Button from './Button.jsx';
import Nav from './Nav.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import BentoGrid, { BentoItem } from './BentoGrid.jsx';
import Section from './Section.jsx';
import Tag from './Tag.jsx';
import Card from './Card.jsx';
import GlassCard from './GlassCard.jsx';

afterEach(cleanup);

describe('Button', () => {
  it('Button renders <a> with href', () => {
    render(<Button href="/x">Go</Button>);
    const el = screen.getByRole('link', { name: 'Go' });
    expect(el.tagName).toBe('A');
    expect(el).toHaveAttribute('href', '/x');
  });
  it('Button renders <button> without href', () => {
    render(<Button>Go</Button>);
    expect(screen.getByRole('button', { name: 'Go' }).tagName).toBe('BUTTON');
  });
  it('Button disabled is not focusable-activatable', () => {
    let n = 0;
    const { rerender } = render(<Button disabled onClick={() => n++}>B</Button>);
    const b = screen.getByRole('button');
    expect(b).toBeDisabled();
    fireEvent.click(b);
    expect(n).toBe(0);
    rerender(<Button href="/x" disabled onClick={() => n++}>L</Button>);
    const a = screen.getByText('L');
    expect(a).not.toHaveAttribute('href');
    expect(a).toHaveAttribute('tabindex', '-1');
    expect(a).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(a);
    expect(n).toBe(0);
  });
  it('Button has touch target class and no inline style', () => {
    render(<Button>B</Button>);
    const b = screen.getByRole('button');
    expect(b.className).toMatch(/min-h-touch/);
    expect(b).not.toHaveAttribute('style');
  });
});

describe('Nav', () => {
  const links = [
    { href: '/a', label: 'A' },
    { href: '/b', label: 'B' },
  ];
  it('Nav toggle sets aria-expanded', () => {
    render(<Nav brand="Brand" links={links} />);
    const t = screen.getByRole('button', { name: 'Ouvrir le menu' });
    expect(t).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById(t.getAttribute('aria-controls'))).toHaveClass('hidden');
    fireEvent.click(t);
    const t2 = screen.getByRole('button', { name: 'Fermer le menu' });
    expect(t2).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(t2.getAttribute('aria-controls'))).not.toHaveClass('hidden');
  });
  it('Nav closes on Escape and marks current page', () => {
    render(<Nav brand="Brand" links={links} currentHref="/a" />);
    fireEvent.click(screen.getByRole('button'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('A')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('navigation')).toHaveAccessibleName('Navigation principale');
  });
});

describe('ThemeToggle', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });
  it('ThemeToggle persists data-theme', () => {
    render(<ThemeToggle />);
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByRole('button'));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('theme')).toBe('light');
    cleanup();
    render(<ThemeToggle />);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(screen.getByRole('button')).toHaveAccessibleName('Passer au theme sombre');
  });
});

describe('BentoGrid', () => {
  it('BentoGrid has no horizontal overflow at 360px (class contract)', () => {
    render(
      <BentoGrid data-testid="g">
        <BentoItem span={2} data-testid="i">
          x
        </BentoItem>
      </BentoGrid>,
    );
    const g = screen.getByTestId('g');
    expect(g).toHaveClass('grid-cols-1', 'min-w-0', 'max-w-full');
    expect(g.className).not.toMatch(/(^|\s)(w|min-w)-\[|(^|\s)grid-cols-[2-9]/);
    expect(screen.getByTestId('i')).toHaveClass('min-w-0');
    expect(screen.getByTestId('i').className).not.toMatch(/(^|\s)col-span/);
  });
});

describe('Section, Tag, Cards', () => {
  it('Section is labelled by its heading', () => {
    render(<Section title="Projets">x</Section>);
    expect(screen.getByRole('region', { name: 'Projets' })).toBeInTheDocument();
  });
  it('Tag keeps meaning in text and hides decorative icon', () => {
    render(
      <Tag tone="danger" icon={<svg data-testid="ic" />}>
        Erreur
      </Tag>,
    );
    expect(screen.getByText('Erreur')).toBeInTheDocument();
    expect(screen.getByTestId('ic').parentElement).toHaveAttribute('aria-hidden', 'true');
  });
  it('Cards use tokens, no inline style', () => {
    render(
      <>
        <Card data-testid="c">a</Card>
        <GlassCard data-testid="g">b</GlassCard>
      </>,
    );
    for (const id of ['c', 'g']) expect(screen.getByTestId(id)).not.toHaveAttribute('style');
    expect(screen.getByTestId('g').className).toMatch(/--glass-bg/);
  });
});
