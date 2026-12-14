import { useCallback } from 'react';
import { useI18n } from '../../../i18n/I18nContext.jsx';
import { useT } from '../../../i18n/useT.js';

export const MAX_CV_BYTES = 5 * 1024 * 1024;

/** Remplace {cle} par la valeur (texte seul : le resultat n'est jamais interprete comme du HTML). */
export const fill = (text, params) => text.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ''));

/** Date sans heure, dans la langue active ; valeur invalide -> chaine vide. */
export function useFormatDay() {
  const { lang } = useI18n();
  return (value) => {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(d);
  };
}

/** Taille lisible (Ko/Mo ou KB/MB selon la langue). */
export function useFormatSize() {
  const { lang } = useI18n();
  const t = useT('adminCv');
  return useCallback(
    (bytes) => {
      const n = Number(bytes);
      if (!Number.isFinite(n) || n < 0) return '';
      const nf = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
      return n >= 1024 * 1024 ? `${nf.format(n / 1024 / 1024)} ${t('size.mb')}` : `${nf.format(n / 1024)} ${t('size.kb')}`;
    },
    [lang, t],
  );
}

/** Empreinte courte (8 caracteres hexadecimaux) ; autre chose -> chaine vide. */
export const shortSha = (sha) => (typeof sha === 'string' && /^[0-9a-f]{8,64}$/.test(sha) ? sha.slice(0, 8) : '');

/** Enregistre un Blob sous un nom fixe choisi par l'application (jamais par le serveur). */
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
