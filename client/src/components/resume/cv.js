// Acces a la version publiee du CV (metadonnees seulement : les octets sont servis par /api/cv/file).
const BASE = import.meta.env.VITE_API_URL ?? '';

export const cvFileUrl = (sha256, { download = false } = {}) => {
  const q = [];
  if (download) q.push('download=1');
  if (typeof sha256 === 'string' && /^[0-9a-f]{8,}$/.test(sha256)) q.push(`v=${sha256.slice(0, 8)}`);
  return `${BASE}/api/cv/file${q.length ? `?${q.join('&')}` : ''}`;
};

/** Metadonnees du CV publie, ou null (404, reseau, corps invalide). Ne leve jamais, sauf si le signal est annule. */
export async function getCvMeta({ signal } = {}) {
  try {
    const res = await fetch(`${BASE}/api/cv`, { headers: { Accept: 'application/json' }, signal });
    if (!res.ok) return null;
    const cv = (await res.json())?.cv;
    return cv && typeof cv.sha256 === 'string' && /^[0-9a-f]{8,}$/.test(cv.sha256) ? cv : null;
  } catch (err) {
    if (signal?.aborted) throw err;
    return null;
  }
}
