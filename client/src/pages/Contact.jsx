import Provisional from '../content/Provisional.jsx';
import { SocialLinkList } from '../components/home/SocialLinks.jsx';
import { useT } from '../i18n/useT.js';
import Seo from '../seo/Seo.jsx';
import ContactForm from '../components/contact/ContactForm.jsx';
import GlassCard from '../components/ui/GlassCard.jsx';

export default function Contact() {
  const t = useT('contact');
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <Seo route="contact" path="/contact" />
      <h1 className="page-title">{t('title')}</h1>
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
          <SocialLinkList newTabLabel={t('social.newTab')} className="flex-col items-stretch" />
          <p>
            {t('provisional.email')}
            <Provisional id="contact.email" />
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
