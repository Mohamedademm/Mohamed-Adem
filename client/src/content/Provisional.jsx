import { useT } from '../i18n/useT.js';
import { getProvisional } from './provisional.js';

/** Badge discret "A completer" : rendu uniquement hors production (import.meta.env.DEV).
 *  Un id non declare dans provisional.js est une erreur en developpement/test. */
export default function Provisional({ id }) {
  const t = useT('common');
  if (!import.meta.env.DEV) return null;
  const entry = getProvisional(id);
  if (!entry) throw new Error(`Texte provisoire non declare dans content/provisional.js : "${id}"`);
  return (
    <span
      data-provisional={id}
      title={entry.needs}
      className="ml-2 inline-flex items-center rounded-full border border-warning px-2 py-0.5 align-middle text-xs font-medium text-warning"
    >
      {t('badge.provisional')}
    </span>
  );
}
