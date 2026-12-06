import clsx from 'clsx';
import { ExternalLink as Icon } from 'lucide-react';
import { useT } from '../../i18n/useT.js';

/** Lien externe : nouvel onglet annonce aux lecteurs d'ecran, rel="noopener noreferrer". */
export default function ExternalLink({ href, className, children }) {
  const t = useT('common');
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={clsx(
        'inline-flex min-h-touch items-center gap-2 rounded-md text-text underline underline-offset-4 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        className,
      )}
    >
      {children}
      <Icon aria-hidden="true" size={16} />
      <span className="sr-only"> {t('footer.newTab')}</span>
    </a>
  );
}
