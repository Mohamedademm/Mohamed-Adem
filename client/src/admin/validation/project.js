import { safeHttpUrl } from '../../content/safeUrl.js';

/** Miroir de server/src/schemas/project.js (memes bornes). Sans regex a backtracking.
 *  Plus strict que le serveur uniquement sur les URL (safeHttpUrl : pas d'identifiants embarques). */
export const RESERVED_SLUGS = ['admin', 'import-github'];
export const LIMITS = { slug: 80, title: 120, summary: 500, longText: 2000, role: 120, alt: 200, stackItem: 40, stack: 30, repo: 300, repos: 10, url: 500, media: 20, orderMax: 10000 };

const SLUG_RE = /^[a-z0-9-]+$/;
const isStr = (v) => typeof v === 'string';

function bilingual(value, max, path, errors) {
  const obj = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
  for (const lang of ['fr', 'en']) {
    const v = obj[lang];
    if (!isStr(v) || v.trim().length < 1) errors[`${path}.${lang}`] = 'required';
    else if (v.trim().length > max) errors[`${path}.${lang}`] = 'tooLong';
  }
}

function httpUrl(v, path, errors) {
  if (!isStr(v)) errors[path] = 'url';
  else if (v.length > LIMITS.url) errors[path] = 'tooLong';
  else if (safeHttpUrl(v) === null) errors[path] = 'url';
}

function githubRepo(v) {
  if (!isStr(v) || v.length > LIMITS.repo) return false;
  const s = safeHttpUrl(v);
  if (s === null) return false;
  const u = new URL(s);
  return u.protocol === 'https:' && (u.hostname === 'github.com' || u.hostname === 'www.github.com');
}

/** payload = corps tel qu'envoye a l'API. mode 'create' exige le slug ; 'update' l'ignore (immuable). */
export function validateProject(payload, { mode = 'create' } = {}) {
  const errors = {};
  const p = payload ?? {};
  if (mode === 'create') {
    const s = p.slug;
    if (!isStr(s) || s.length < 1) errors.slug = 'required';
    else if (s.length > LIMITS.slug) errors.slug = 'tooLong';
    else if (!SLUG_RE.test(s)) errors.slug = 'slug';
    else if (RESERVED_SLUGS.includes(s)) errors.slug = 'reserved';
  }
  bilingual(p.title, LIMITS.title, 'title', errors);
  bilingual(p.summary, LIMITS.summary, 'summary', errors);
  bilingual(p.problem, LIMITS.longText, 'problem', errors);
  bilingual(p.solution, LIMITS.longText, 'solution', errors);
  bilingual(p.result, LIMITS.longText, 'result', errors);

  if (!Array.isArray(p.stack)) errors.stack = 'invalid';
  else if (p.stack.length > LIMITS.stack) errors.stack = 'tooMany';
  else p.stack.forEach((s) => {
    if (!isStr(s) || s.trim().length < 1) errors.stack = 'required';
    else if (s.trim().length > LIMITS.stackItem) errors.stack = 'tooLong';
  });

  if (!isStr(p.role) || p.role.trim().length < 1) errors.role = 'required';
  else if (p.role.trim().length > LIMITS.role) errors.role = 'tooLong';

  if (!Array.isArray(p.repos)) errors.repos = 'invalid';
  else if (p.repos.length > LIMITS.repos) errors.repos = 'tooMany';
  else if (!p.repos.every(githubRepo)) errors.repos = 'repo';

  const d = p.demo;
  if (d === null || typeof d !== 'object' || Array.isArray(d) || !['live', 'video', 'none'].includes(d.type)) errors['demo.type'] = 'invalid';
  else if (d.url !== undefined) httpUrl(d.url, 'demo.url', errors);

  if (!Array.isArray(p.media)) errors.media = 'invalid';
  else if (p.media.length > LIMITS.media) errors.media = 'tooMany';
  else p.media.forEach((m, i) => {
    httpUrl(m?.url, `media.${i}.url`, errors);
    bilingual(m?.alt, LIMITS.alt, `media.${i}.alt`, errors);
  });

  for (const k of ['featured', 'published', 'toConfirm']) if (typeof p[k] !== 'boolean') errors[k] = 'invalid';
  if (!Number.isInteger(p.order) || p.order < 0 || p.order > LIMITS.orderMax) errors.order = 'order';

  return { ok: Object.keys(errors).length === 0, errors };
}

/** Etat du formulaire (texte) -> corps API. Les listes saisies en texte : une valeur par ligne / separees par virgule. */
export function toPayload(v, { mode = 'create' } = {}) {
  const orderText = String(v.order ?? '').trim();
  const body = {
    title: { fr: v.title.fr, en: v.title.en },
    summary: { fr: v.summary.fr, en: v.summary.en },
    problem: { fr: v.problem.fr, en: v.problem.en },
    solution: { fr: v.solution.fr, en: v.solution.en },
    result: { fr: v.result.fr, en: v.result.en },
    stack: v.stack.split(',').map((s) => s.trim()).filter(Boolean),
    role: v.role.trim(),
    repos: v.repos.split('\n').map((s) => s.trim()).filter(Boolean),
    demo: v.demoType !== 'none' && v.demoUrl.trim() ? { type: v.demoType, url: v.demoUrl.trim() } : { type: v.demoType },
    media: v.media.map((m) => ({ url: m.url.trim(), alt: { fr: m.altFr, en: m.altEn } })),
    featured: !!v.featured,
    published: !!v.published,
    toConfirm: !!v.toConfirm,
    order: /^\d+$/.test(orderText) ? Number(orderText) : Number.NaN,
  };
  if (mode === 'create') body.slug = v.slug.trim();
  return body;
}

export const emptyForm = () => ({
  slug: '', title: { fr: '', en: '' }, summary: { fr: '', en: '' }, problem: { fr: '', en: '' }, solution: { fr: '', en: '' }, result: { fr: '', en: '' },
  stack: '', role: '', repos: '', demoType: 'none', demoUrl: '', media: [], featured: false, published: false, toConfirm: false, order: '0',
});

export const fromProject = (p) => ({
  slug: p.slug, title: { ...p.title }, summary: { ...p.summary }, problem: { ...p.problem }, solution: { ...p.solution }, result: { ...p.result },
  stack: (p.stack ?? []).join(', '), role: p.role ?? '', repos: (p.repos ?? []).join('\n'),
  demoType: p.demo?.type ?? 'none', demoUrl: p.demo?.url ?? '',
  media: (p.media ?? []).map((m) => ({ url: m.url, altFr: m.alt?.fr ?? '', altEn: m.alt?.en ?? '' })),
  featured: !!p.featured, published: p.published !== false, toConfirm: !!p.toConfirm, order: String(p.order ?? 0),
});
