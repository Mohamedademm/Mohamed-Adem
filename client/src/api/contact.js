const BASE = import.meta.env.VITE_API_URL ?? '';

export const CSRF_HEADER = 'x-requested-with';
export const CSRF_VALUE = 'portfolio';
export const FIELD_NAMES = Object.freeze(['name', 'email', 'subject', 'body']);

/** Erreur metier de l'envoi. kind : 'validation' | 'rate' | 'network' | 'server'. */
export class ContactError extends Error {
  constructor(kind, { fields = {}, status } = {}) {
    super(`contact:${kind}`);
    this.kind = kind;
    this.fields = fields;
    this.status = status;
  }
}

/** Ne garde que les champs connus, avec des messages sous forme de liste de textes. */
function cleanFields(raw) {
  const out = {};
  if (raw === null || typeof raw !== 'object') return out;
  for (const name of FIELD_NAMES) {
    const v = raw[name];
    if (Array.isArray(v) && v.length > 0) out[name] = v.filter((m) => typeof m === 'string');
  }
  return out;
}

/**
 * POST /api/contact (JSON, en-tete CSRF). Les donnees personnelles ne passent que dans le corps,
 * jamais dans l'URL. Resout { ok: true } ; sinon leve une ContactError.
 */
export async function sendContact({ name, email, subject, body, website = '' }, { signal } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', [CSRF_HEADER]: CSRF_VALUE },
      body: JSON.stringify({ name, email, subject, body, website }),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ContactError('network');
  }
  if (res.ok) return { ok: true };
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* corps non JSON */
  }
  if (res.status === 429) throw new ContactError('rate', { status: 429 });
  if (res.status === 400) {
    throw new ContactError('validation', { status: 400, fields: cleanFields(payload?.error?.fields) });
  }
  throw new ContactError('server', { status: res.status });
}
