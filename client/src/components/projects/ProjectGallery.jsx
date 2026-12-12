import { ImageOff } from 'lucide-react';
import { safeHttpUrl } from '../../content/safeUrl.js';
import Provisional from '../../content/Provisional.jsx';
import { useI18n } from '../../i18n/I18nContext.jsx';
import { useT } from '../../i18n/useT.js';

/** Galerie : images du projet (media: [{ src, alt: {fr,en} }]) ; sinon emplacements reserves (provisoire declare). */
export default function ProjectGallery({ media = [] }) {
  const { lang } = useI18n();
  const t = useT('projects');
  const items = media.map((m) => ({ ...m, src: safeHttpUrl(m?.url ?? m?.src) })).filter((m) => m.src && m.alt?.[lang]);
  return (
    <section aria-labelledby="gallery-title" className="mt-10">
      <h2 id="gallery-title" className="mb-4 font-display text-xl font-bold">
        {t('detail.gallery')}
      </h2>
      {items.length > 0 ? (
        <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2">
          {items.map((m) => (
            <li key={m.src}>
              <img src={m.src} alt={m.alt[lang]} loading="lazy" className="h-auto w-full rounded-lg border border-border" />
            </li>
          ))}
        </ul>
      ) : (
        <>
          <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2">
            {[1, 2].map((n) => (
              <li
                key={n}
                data-gallery-placeholder
                className="flex aspect-video flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-surface p-4 text-center text-muted"
              >
                <ImageOff aria-hidden="true" size={28} />
                <span>
                  {t('provisional.placeholder')}
                  <Provisional id="projects.placeholder" />
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">
            {t('provisional.screenshots')}
            <Provisional id="projects.screenshots" />
          </p>
        </>
      )}
    </section>
  );
}
