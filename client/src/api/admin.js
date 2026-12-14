const BASE = import.meta.env.VITE_API_URL ?? '';

export const CSRF_HEADER = 'x-requested-with';
export const CSRF_VALUE = 'portfolio';
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const MAX_MESSAGE = 200;

/** Erreur normalisee : jamais de corps brut. status 0 = reseau ; fields = { champ: [textes] } (400). */
export class AdminApiError extends Error {
  constructor({ status, code, message, fields }) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

const GENERIC = { 400: 'VALIDATION_ERROR', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 429: 'RATE_LIMITED' };

/**
 * Contrat reel du serveur (400) : error.details = { "title.fr": "message" } (chaine par champ, chemin pointe,
 * "_" = erreur hors champ). On accepte aussi { champ: [messages] } (error.fields, route contact).
 * Sortie normalisee : { champ: [textes] }.
 */
function cleanFields(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === '__proto__' || k.length > 100) continue;
    const list = (Array.isArray(v) ? v : [v]).filter((m) => typeof m === 'string').map((m) => m.slice(0, MAX_MESSAGE));
    if (list.length > 0) out[k] = list;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

async function toError(res) {
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* corps non JSON : ignore, jamais expose */
  }
  const e = payload?.error;
  const code = typeof e?.code === 'string' && /^[A-Z_]{1,40}$/.test(e.code) ? e.code : (GENERIC[res.status] ?? 'SERVER_ERROR');
  const message = typeof e?.message === 'string' ? e.message.slice(0, MAX_MESSAGE) : code;
  return new AdminApiError({ status: res.status, code, message, fields: cleanFields(e?.details ?? e?.fields) });
}

/**
 * Appel JSON vers l'API. Cookie de session (httpOnly) via credentials: include ; aucun jeton cote JS.
 * En-tete CSRF sur toute mutation, jamais sur GET. Les donnees personnelles ne passent que dans le corps.
 */
export async function request(method, path, { body, signal, headers: extra, rawBody, contentType, asBlob } = {}) {
  const m = method.toUpperCase();
  const headers = { Accept: asBlob ? '*/*' : 'application/json' };
  if (WRITE_METHODS.has(m)) headers[CSRF_HEADER] = CSRF_VALUE;
  const init = { method: m, headers, credentials: 'include', signal };
  if (rawBody !== undefined) {
    // Corps brut (ex. PDF) : envoye tel quel, sans multipart ; le serveur valide type, taille et signature.
    headers['Content-Type'] = contentType;
    init.body = rawBody;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  // En-tetes additionnels (ex. jeton d'import) : jamais ceux de securite ni de type.
  for (const [k, v] of Object.entries(extra ?? {})) {
    const key = k.toLowerCase();
    if (key !== CSRF_HEADER && key !== 'content-type' && typeof v === 'string') headers[key] = v;
  }
  let res;
  try {
    res = await fetch(`${BASE}${path}`, init);
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new AdminApiError({ status: 0, code: 'NETWORK_ERROR', message: 'NETWORK_ERROR' });
  }
  if (!res.ok) throw await toError(res);
  if (asBlob) {
    try {
      return await res.blob();
    } catch {
      throw new AdminApiError({ status: res.status, code: 'BAD_RESPONSE', message: 'BAD_RESPONSE' });
    }
  }
  if (res.status === 204) return null;
  try {
    return await res.json();
  } catch {
    throw new AdminApiError({ status: res.status, code: 'BAD_RESPONSE', message: 'BAD_RESPONSE' });
  }
}

export const adminApi = {
  login: (email, password, opts) => request('POST', '/api/auth/login', { body: { email, password }, ...opts }),
  logout: (opts) => request('POST', '/api/auth/logout', opts),
  me: (opts) => request('GET', '/api/auth/me', opts),
  get: (path, opts) => request('GET', path, opts),
  post: (path, body, opts) => request('POST', path, { body, ...opts }),
  put: (path, body, opts) => request('PUT', path, { body, ...opts }),
  patch: (path, body, opts) => request('PATCH', path, { body, ...opts }),
  del: (path, opts) => request('DELETE', path, opts),
  /** Envoi d'un fichier en corps brut (PUT) avec CSRF et cookie ; reponse JSON. */
  putRaw: (path, file, contentType, opts) => request('PUT', path, { rawBody: file, contentType, ...opts }),
  /** Telechargement authentifie : renvoie un Blob (apercu d'un brouillon, export). */
  download: (path, opts) => request('GET', path, { asBlob: true, ...opts }),
};
