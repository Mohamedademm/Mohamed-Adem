import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../i18n/I18nContext.jsx';
import Provisional from './Provisional.jsx';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const renderBadge = (id) =>
  render(
    <I18nProvider>
      <Provisional id={id} />
    </I18nProvider>,
  );

describe('<Provisional />', () => {
  it('affiche le badge "À compléter" en developpement', () => {
    const { container } = renderBadge('contact.email');
    expect(screen.getByText('À compléter')).toBeInTheDocument();
    expect(container.querySelector('[data-provisional="contact.email"]')).toHaveAttribute('title');
  });

  it('badge absent quand import.meta.env.DEV est faux', () => {
    vi.stubEnv('DEV', false);
    const { container } = renderBadge('contact.email');
    expect(screen.queryByText('À compléter')).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });

  it('id non declare : erreur en developpement, rien en production', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderBadge('about.inconnu')).toThrow(/non declare/);
    spy.mockRestore();
    cleanup();
    vi.stubEnv('DEV', false);
    expect(() => renderBadge('about.inconnu')).not.toThrow();
  });
});
