// Selecteurs et assainissement du contenu du site (T9.6). Pur, sans effet de bord.
import { safeHttpUrl } from './safeUrl.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.length > 0;
const arr = (v) => (Array.isArray(v) ? v : []);
const byOrder = (list) => [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

/** Texte bilingue {fr,en} -> texte de la langue ; repli sur l'autre langue si vide ; chaine simple acceptee. */
export function pick(value, lang) {
  if (typeof value === 'string') return value;
  if (!isObj(value)) return '';
  const other = lang === 'fr' ? 'en' : 'fr';
  return (isText(value[lang]) ? value[lang] : value[other]) ?? '';
}

/** Liens sociaux : http(s) uniquement (URL normalisee), tries par order. */
export function selectSocial(site) {
  return byOrder(arr(site?.social))
    .map((s) => ({ ...s, url: safeHttpUrl(s?.url) }))
    .filter((s) => s.url !== null && isText(s.label));
}

export const selectSkills = (site, group) => byOrder(arr(site?.skills).filter((s) => s?.group === group));

/** Seule une valeur de contact fournie par l'API (donc visible) est conservee ; jamais de valeur "non visible". */
function sanitizeContact(contact) {
  const out = { city: typeof contact?.city === 'string' ? contact.city : '' };
  for (const f of ['email', 'phone']) {
    const c = contact?.[f];
    if (isObj(c) && isText(c.value) && c.visible !== false) out[f] = { value: c.value };
  }
  return out;
}

/**
 * Corps de GET /api/site (ou snapshot) -> site assaini, ou null si la forme minimale n'est pas respectee.
 * Forme minimale : profil (nom + intitule bilingue), sections tableau/objet du bon type.
 * Ne mute pas l'entree.
 */
export function sanitizeSite(raw) {
  if (!isObj(raw) || !isObj(raw.profile) || !isText(raw.profile.name)) return null;
  if (!isObj(raw.profile.headline)) return null;
  for (const k of ['home', 'about', 'footer']) if (raw[k] !== undefined && !isObj(raw[k])) return null;
  for (const k of ['skills', 'education', 'experience', 'languages', 'social']) {
    if (raw[k] !== undefined && !Array.isArray(raw[k])) return null;
  }
  if (raw.contact !== undefined && !isObj(raw.contact)) return null;
  const out = { ...structuredClone(raw) };
  out.social = selectSocial(raw).map((s) => ({ ...s }));
  for (const k of ['skills', 'education', 'experience', 'languages']) out[k] = arr(raw[k]).filter(isObj);
  out.contact = sanitizeContact(raw.contact);
  return out;
}
