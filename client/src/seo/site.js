// URL publique du site : lue depuis VITE_SITE_URL, jamais en dur. Absente ou invalide -> '' (aucun canonical, aucun hreflang, aucun og:url).
export function siteUrl() {
  const raw = String(import.meta.env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[^\s/]+(\/[^\s]*)?$/.test(raw) ? raw : '';
}
