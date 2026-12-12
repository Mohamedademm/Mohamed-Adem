import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../../i18n/I18nContext.jsx';
import ProjectGallery from './ProjectGallery.jsx';

afterEach(cleanup);

describe('C1 contrat media serveur { url, alt }', () => {
  it('C1 une image media[{url,alt}] de l API est rendue en <img src>', () => {
    const { container } = render(
      <I18nProvider>
        <ProjectGallery media={[{ url: 'https://img.example.test/a.png', alt: { fr: 'Capture', en: 'Shot' } }]} />
      </I18nProvider>,
    );
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img.getAttribute('src')).toBe('https://img.example.test/a.png');
    expect(container.querySelector('[data-gallery-placeholder]')).toBeNull();
  });
});
