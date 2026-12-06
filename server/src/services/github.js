/**
 * GitHub import service. Security contract:
 * - host is fixed (api.github.com) and the owner is fixed in config; neither
 *   ever comes from a request (anti-SSRF);
 * - the optional token only travels in the Authorization header and is never
 *   logged or placed in an error message;
 * - only name/language/url/date are mapped from the payload.
 */
export const GITHUB_OWNER = 'Mohamedademm';
const API_HOST = 'https://api.github.com';
const TIMEOUT_MS = 5000;
const MAX_BYTES = 1024 * 1024;
const TTL_MS = 10 * 60 * 1000;

export class GithubError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = 'GithubError';
    this.status = status;
    this.code = code;
    Object.assign(this, extra);
  }
}
const upstream = () => new GithubError(502, 'GITHUB_UNAVAILABLE', 'GitHub is unavailable');

async function readBounded(res) {
  const declared = Number(res.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_BYTES) throw upstream();
  if (!res.body?.getReader) {
    const text = await res.text();
    if (text.length > MAX_BYTES) throw upstream();
    return text;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel().catch(() => {});
      throw upstream();
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function mapRepo(r) {
  const prefix = `https://github.com/${GITHUB_OWNER}/`;
  if (
    !r ||
    typeof r.name !== 'string' ||
    typeof r.html_url !== 'string' ||
    !r.html_url.startsWith(prefix)
  ) {
    return null;
  }
  return {
    name: r.name.slice(0, 120),
    language: typeof r.language === 'string' ? r.language.slice(0, 40) : null,
    url: r.html_url,
    updatedAt: typeof r.pushed_at === 'string' ? r.pushed_at : null,
  };
}

export function createGithubService({
  token,
  fetchImpl = globalThis.fetch,
  now = Date.now,
  ttlMs = TTL_MS,
} = {}) {
  let cache = null; // { at, items }

  async function listDrafts() {
    if (cache && now() - cache.at < ttlMs) return cache.items;

    const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-import' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const url = `${API_HOST}/users/${GITHUB_OWNER}/repos?per_page=100&sort=pushed&type=owner`;

    let text;
    try {
      const res = await fetchImpl(url, {
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const limited =
        res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0');
      if (limited) {
        const reset = Number(res.headers.get('x-ratelimit-reset'));
        const retryAfter = Number.isFinite(reset) && reset > 0
          ? Math.max(1, Math.ceil(reset - now() / 1000))
          : 60;
        throw new GithubError(429, 'GITHUB_RATE_LIMITED', 'GitHub rate limit reached', {
          retryAfter,
        });
      }
      if (!res.ok) throw upstream();
      text = await readBounded(res);
    } catch (err) {
      if (err instanceof GithubError) throw err;
      throw upstream(); // network error, timeout, redirect: no internal detail
    }

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw upstream();
    }
    if (!Array.isArray(data)) throw upstream();
    const items = data.map(mapRepo).filter(Boolean);
    cache = { at: now(), items };
    return items;
  }

  return { listDrafts };
}
