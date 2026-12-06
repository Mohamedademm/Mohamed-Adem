import { useT } from '../../i18n/useT.js';
import Provisional from '../../content/Provisional.jsx';
import { PROFILE } from '../../content/profile.js';

/** Presentation : photo = emplacement reserve (decoratif, initiales du nom), faits connus, bio provisoire. */
export default function Intro() {
  const t = useT('about');
  const initials = PROFILE.name
    .split(' ')
    .map((w) => w[0])
    .join('');
  return (
    <section aria-labelledby="about-title" className="mx-auto w-full max-w-6xl px-4 pb-8 pt-16 sm:px-6 sm:pt-20">
      <h1 id="about-title" className="m-0 mb-8 font-display text-[clamp(2.5rem,8vw,5rem)] font-bold leading-none">
        {t('title')}
      </h1>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[14rem_1fr] md:items-start">
        <figure data-reveal className="m-0 flex flex-col gap-3">
          <div
            role="img"
            aria-label={t('photo.label')}
            className="flex aspect-square w-40 items-center justify-center rounded-lg border border-dashed border-border bg-surface font-display text-5xl font-bold text-muted md:w-full"
          >
            <span aria-hidden="true">{initials}</span>
          </div>
          <figcaption className="text-sm text-muted">
            {t('provisional.photo')}
            <Provisional id="about.photo" />
          </figcaption>
        </figure>
        <div data-reveal className="flex max-w-2xl flex-col gap-4 text-lg">
          <p className="m-0">{t('intro')}</p>
          <p className="m-0 text-muted">
            {t('provisional.bio')}
            <Provisional id="about.bio" />
          </p>
        </div>
      </div>
    </section>
  );
}
