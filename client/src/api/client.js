import snapshot from '../content/projects.snapshot.json';

const BASE = import.meta.env.VITE_API_URL ?? '';

const isText = (v) => typeof v === 'string' && v.length > 0;

/** Forme minimale attendue d'un projet public : slug + titre bilingue. */
export const isProjectShape = (p) =>
  p !== null && typeof p === 'object' && isText(p.slug) && isText(p.title?.fr) && isText(p.title?.en);

const byOrder = (list) => [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

async function fetchJson(path, signal) {
  const res = await fetch(`${BASE}${path}`, { headers: { Accept: 'application/json' }, signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Projets : API si reponse OK et corps valide ; sinon (reseau, non-OK, corps invalide ou vide) snapshot du seed. */
export async function getProjects({ signal } = {}) {
  try {
    const body = await fetchJson('/api/projects', signal);
    if (Array.isArray(body?.items) && body.items.length > 0 && body.items.every(isProjectShape)) {
      return byOrder(body.items);
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }
  return byOrder(snapshot);
}

/** Un projet par slug : meme repli ; null si le slug est inconnu partout. */
export async function getProject(slug, { signal } = {}) {
  try {
    const body = await fetchJson(`/api/projects/${encodeURIComponent(slug)}`, signal);
    if (isProjectShape(body?.project) && body.project.slug === slug) return body.project;
  } catch (err) {
    if (signal?.aborted) throw err;
  }
  return snapshot.find((p) => p.slug === slug) ?? null;
}
