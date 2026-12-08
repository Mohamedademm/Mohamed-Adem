import { useI18n } from '../../../i18n/I18nContext.jsx';
import { useT } from '../../../i18n/useT.js';
import Button from '../../../components/ui/Button.jsx';

/** Date lisible dans la langue active ; valeur invalide -> chaine vide (jamais "Invalid Date"). */
export function useFormatDate() {
  const { lang } = useI18n();
  return (value) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(d);
  };
}

/** Etat chargement / erreur commun (statut poli pour le chargement, alerte pour l'erreur). */
export function LoadState({ status, networkError, onRetry }) {
  const t = useT('admin');
  if (status === 'loading') {
    return (
      <p role="status" aria-busy="true" className="text-muted">
        {t('common.loading')}
      </p>
    );
  }
  return (
    <div role="alert" className="rounded-md border border-danger p-4">
      <p className="text-danger">
        <span aria-hidden="true">! </span>
        {t(networkError ? 'common.errorNetwork' : 'common.error')}
      </p>
      <Button variant="secondary" onClick={onRetry} className="mt-3">
        {t('common.retry')}
      </Button>
    </div>
  );
}

/** Adresse utilisable dans un lien mailto : forme stricte, sans caractere de controle ni parametre. */
const SAFE_EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){1,5}$/;
export const safeMailto = (value) => (typeof value === 'string' && value.length <= 200 && SAFE_EMAIL.test(value) ? `mailto:${value}` : null);
