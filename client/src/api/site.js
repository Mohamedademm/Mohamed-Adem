import snapshot from '../content/site.snapshot.json';
import { sanitizeSite } from '../content/site.js';

const BASE = import.meta.env.VITE_API_URL ?? '';

/** Snapshot lu de facon synchrone : premier rendu identique cote serveur (prerendu) et cote navigateur (hydratation). */
export const getSiteSnapshot = () => sanitizeSite(snapshot);

/** Contenu du site : API si reponse OK et corps valide ; sinon (reseau, non-OK, JSON ou corps invalide) snapshot. */
export async function getSite({ signal } = {}) {
  try {
    const res = await fetch(`${BASE}/api/site`, { headers: { Accept: 'application/json' }, signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const site = sanitizeSite((await res.json())?.site);
    if (site) return site;
  } catch (err) {
    if (signal?.aborted) throw err;
  }
  return getSiteSnapshot();
}
