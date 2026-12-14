import { useI18n } from '../../i18n/I18nContext.jsx';
import { pick } from '../../content/site.js';

/** Citation (blockquote). Rien si vide. */
export default function Quote({ quote }) {
  const { lang } = useI18n();
  const text = pick(quote, lang);
  if (!text) return null;
  return (
    <figure data-section="quote" data-reveal className="mx-auto m-0 w-full max-w-6xl px-4 py-8 sm:px-6">
      <blockquote className="m-0 border-l-4 border-accent pl-4 font-display text-xl font-bold italic [overflow-wrap:anywhere]">
        <p className="m-0">{text}</p>
      </blockquote>
    </figure>
  );
}
