import Provisional from '../content/Provisional.jsx';
import { PROFILE } from '../content/profile.js';
import { useT } from '../i18n/useT.js';
import Seo from '../seo/Seo.jsx';
import ContactForm from '../components/contact/ContactForm.jsx';
import GlassCard from '../components/ui/GlassCard.jsx';

export default function Contact() {
  const t = useT('contact');
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <Seo route="contact" path="/contact" />
      <h1 className="mb-2 font-display text-4xl font-bold">{t('title')}</h1>
      <p className="mb-8 max-w-prose text-muted">{t('intro')}</p>
      <div className="grid gap-6 md:grid-cols-[2fr_1fr]">
        <GlassCard as="section" aria-labelledby="contact-form-title">
          <h2 id="contact-form-title" className="mb-4 font-display text-xl font-bold">
            {t('form.heading')}
          </h2>
          <ContactForm />
        </GlassCard>
        <GlassCard as="section" aria-labelledby="contact-details-title" className="self-start">
          <h2 id="contact-details-title" className="mb-3 font-display text-xl font-bold">
            {t('social.heading')}
          </h2>
          <p className="mt-0">{t('social')}</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {PROFILE.social.map((s) => (
              <li key={s.id}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-touch items-center text-accent underline"
                >
                  {s.label}
                  <span className="sr-only"> {t('social.newTab')}</span>
                </a>
              </li>
            ))}
          </ul>
          <p>
            {t('provisional.email')}
            <Provisional id="contact.email" />
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
