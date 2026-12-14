import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import '@testing-library/jest-dom/vitest';
import { SiteProvider } from '../../content/SiteContext.jsx';
import { I18nProvider } from '../../i18n/I18nContext.jsx';
import ContactInfo from './ContactInfo.jsx';

const wrap = (contact) => (
  <I18nProvider>
    <SiteProvider value={{ profile: { name: 'X', headline: { fr: 'a', en: 'b' } }, social: [], contact }}>
      <ContactInfo />
    </SiteProvider>
  </I18nProvider>
);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('ContactInfo (T9.9)', () => {
  it('n affiche rien si visible=false (ni valeur ni lien)', () => {
    const { container } = render(
      wrap({ city: '', email: { value: 'secret@example.invalid', visible: false }, phone: { value: '+000000000', visible: false } }),
    );
    expect(container.innerHTML).not.toMatch(/secret@example|000000000/);
    expect(container.querySelector('a')).toBeNull();
  });

  it('affiche e-mail et telephone fournis et visibles, en liens mailto/tel', () => {
    render(wrap({ city: 'Ville-Test', email: { value: 'a@example.invalid', visible: true }, phone: { value: '+123 456 789', visible: true } }));
    expect(screen.getByRole('link', { name: 'a@example.invalid' })).toHaveAttribute('href', 'mailto:a@example.invalid');
    expect(screen.getByRole('link', { name: '+123 456 789' })).toHaveAttribute('href', 'tel:+123456789');
    expect(screen.getByText('Ville-Test')).toBeInTheDocument();
  });

  it('refuse une valeur capable d injecter un en-tete (?subject=, retour ligne)', () => {
    const { container } = render(
      wrap({ city: '', email: { value: 'a@example.invalid?subject=x&bcc=y@example.invalid', visible: true }, phone: { value: 'javascript:1', visible: true } }),
    );
    expect(container.querySelector('a')).toBeNull();
  });

  it('jamais ecrit dans le HTML prerendu, meme si la valeur est visible', () => {
    const html = renderToString(wrap({ city: '', email: { value: 'a@example.invalid', visible: true }, phone: { value: '+123456', visible: true } }));
    expect(html).not.toMatch(/a@example\.invalid|123456/);
  });
});
