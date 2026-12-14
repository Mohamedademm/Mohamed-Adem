import { safeHttpUrl } from '../../content/safeUrl.js';

/** URL http(s) sure, sans parametre de suivi (igsh, utm_*, fbclid, gclid) ; null si invalide. */
export function cleanSocialUrl(value) {
  const href = safeHttpUrl(value);
  if (!href) return null;
  const u = new URL(href);
  for (const k of [...u.searchParams.keys()]) {
    if (k === 'igsh' || k === 'fbclid' || k === 'gclid' || k.startsWith('utm_')) u.searchParams.delete(k);
  }
  return u.href;
}
