// Modele et validation de confort du contenu du site (la securite reste cote serveur : schemas/site.js).
// Une seule description sert a la validation ET au rendu de l'editeur (pages/Content).

const KEY = /^[a-z0-9-]{1,40}$/;
const OPT_KEY = /^[a-z0-9-]{0,40}$/;
const PERIOD = /^\d{4}(-\d{2})?$/;
const EMAIL = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[^\s@<>]{2,}$/;
const PHONE = /^[+0-9 ().-]{3,30}$/;
const TRACKING = /^(igsh|utm_.*|fbclid|gclid)$/i;

const loc = (name, max, extra = {}) => ({ name, type: 'loc', max, ...extra });
const text = (name, max, extra = {}) => ({ name, type: 'text', max, ...extra });

export const SECTIONS = {
  profile: {
    kind: 'object',
    fields: [text('name', 80, { required: true }), loc('headline', 120), text('location', 80), { name: 'photoKey', type: 'key' }],
  },
  home: {
    kind: 'object',
    fields: [loc('greeting', 80), { name: 'intro', type: 'locList', max: 600, maxItems: 8, area: true }, { name: 'typed', type: 'locList', max: 60, maxItems: 10 }],
  },
  about: {
    kind: 'object',
    fields: [
      loc('title', 80),
      { name: 'bio', type: 'locList', max: 1200, maxItems: 8, area: true },
      loc('study', 600, { area: true }),
      { name: 'hobbies', type: 'locList', max: 120, maxItems: 12 },
      loc('quote', 200),
      { name: 'portraitKey', type: 'key' },
    ],
  },
  skills: {
    kind: 'list',
    maxItems: 60,
    ordered: true,
    idFrom: 'label',
    titleField: 'label',
    fields: [text('label', 60, { required: true }), { name: 'group', type: 'select', options: ['skill', 'tool'] }, { name: 'iconKey', type: 'key', required: true }],
    blank: () => ({ label: '', group: 'skill', iconKey: '' }),
  },
  education: {
    kind: 'list',
    maxItems: 10,
    titleField: 'school',
    fields: [text('school', 120, { required: true }), loc('degree', 120), loc('field', 120), { name: 'start', type: 'period', required: true }, { name: 'end', type: 'period' }, loc('note', 400, { area: true })],
    blank: () => ({ school: '', degree: { fr: '', en: '' }, field: { fr: '', en: '' }, start: '', end: '', note: { fr: '', en: '' } }),
  },
  experience: {
    kind: 'list',
    maxItems: 20,
    ordered: true,
    titleField: 'org',
    fields: [text('org', 120, { required: true }), loc('role', 120), { name: 'start', type: 'period', required: true }, { name: 'end', type: 'period' }, loc('summary', 800, { area: true })],
    blank: () => ({ org: '', role: { fr: '', en: '' }, start: '', end: '', summary: { fr: '', en: '' } }),
  },
  languages: {
    kind: 'list',
    maxItems: 10,
    titleField: null,
    fields: [loc('name', 40), loc('level', 40)],
    blank: () => ({ name: { fr: '', en: '' }, level: { fr: '', en: '' } }),
  },
  social: {
    kind: 'list',
    maxItems: 12,
    ordered: true,
    idFrom: 'label',
    titleField: 'label',
    fields: [text('label', 60, { required: true }), { name: 'url', type: 'url', required: true }],
    blank: () => ({ label: '', url: '' }),
  },
  contact: {
    kind: 'object',
    fields: [{ name: 'email', type: 'contact', pattern: EMAIL, max: 200 }, { name: 'phone', type: 'contact', pattern: PHONE, max: 200 }, text('city', 80)],
  },
  footer: { kind: 'object', fields: [loc('text', 200)] },
};

export const SECTION_NAMES = Object.keys(SECTIONS);

let seq = 0;
const uid = () => `k${(seq += 1)}`;
const emptyLoc = () => ({ fr: '', en: '' });
const asLoc = (v) => ({ fr: typeof v?.fr === 'string' ? v.fr : '', en: typeof v?.en === 'string' ? v.en : '' });
const str = (v) => (typeof v === 'string' ? v : '');

function fieldFrom(f, v) {
  if (f.type === 'loc') return asLoc(v);
  if (f.type === 'locList') return (Array.isArray(v) ? v : []).map((x) => ({ _k: uid(), ...asLoc(x) }));
  if (f.type === 'contact') return { value: str(v?.value), visible: v?.visible === true };
  return str(v);
}

/** Document serveur -> brouillon editable (cles internes _k pour des cles React stables, null -> ''). */
export function fromSite(name, value) {
  const s = SECTIONS[name];
  if (s.kind === 'object') return Object.fromEntries(s.fields.map((f) => [f.name, fieldFrom(f, value?.[f.name])]));
  const items = Array.isArray(value) ? [...value] : [];
  if (s.ordered) items.sort((a, b) => (a?.order ?? 0) - (b?.order ?? 0));
  return items.map((it) => ({
    _k: uid(),
    ...(it?.id ? { id: it.id } : {}),
    ...Object.fromEntries(s.fields.map((f) => [f.name, fieldFrom(f, it?.[f.name])])),
  }));
}

export const newItem = (name) => ({ _k: uid(), ...SECTIONS[name].blank() });
export const newLoc = () => ({ _k: uid(), ...emptyLoc() });

/** Retire les cles internes (comparaison de brouillons, charge utile). */
export function strip(v) {
  if (Array.isArray(v)) return v.map(strip);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => k !== '_k').map(([k, x]) => [k, strip(x)]));
  return v;
}

export const slug = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 34);

const trimLoc = (v) => ({ fr: str(v?.fr).trim(), en: str(v?.en).trim() });

/** Brouillon -> charge utile PUT : id uniques generes, order = rang, end vide -> null, textes rognes. */
export function toPayload(name, draft) {
  const s = SECTIONS[name];
  const clean = (f, v) => {
    if (f.type === 'loc') return trimLoc(v);
    if (f.type === 'locList') return v.map(trimLoc);
    if (f.type === 'contact') {
      const value = v.value.trim();
      return { value, visible: v.visible && value !== '' };
    }
    if (f.name === 'end') return v.trim() === '' ? null : v.trim();
    return typeof v === 'string' ? v.trim() : v;
  };
  if (s.kind === 'object') return Object.fromEntries(s.fields.map((f) => [f.name, clean(f, draft[f.name])]));
  const used = new Set();
  return draft.map((it, i) => {
    const out = Object.fromEntries(s.fields.map((f) => [f.name, clean(f, it[f.name])]));
    if (s.idFrom) {
      let id = it.id && KEY.test(it.id) && !used.has(it.id) ? it.id : slug(out[s.idFrom]) || 'item';
      let n = 2;
      const base = id;
      while (used.has(id)) id = `${base.slice(0, 36)}-${n++}`;
      used.add(id);
      out.id = id;
    }
    if (s.ordered) out.order = i;
    return out;
  });
}

function checkField(f, v, path, errors) {
  const empty = (x) => typeof x !== 'string' || x.trim() === '';
  const long = (x) => typeof x === 'string' && x.trim().length > f.max;
  if (f.type === 'loc') {
    for (const l of ['fr', 'en']) if (long(v[l])) errors[`${path}.${l}`] = 'tooLong';
  } else if (f.type === 'locList') {
    if (v.length > f.maxItems) errors[path] = 'tooMany';
    v.forEach((x, i) => {
      for (const l of ['fr', 'en']) if (x[l].trim().length > f.max) errors[`${path}.${i}.${l}`] = 'tooLong';
    });
  } else if (f.type === 'contact') {
    const value = v.value.trim();
    if (value.length > f.max) errors[`${path}.value`] = 'tooLong';
    else if (value !== '' && !f.pattern.test(value)) errors[`${path}.value`] = 'format';
    else if (v.visible && value === '') errors[`${path}.value`] = 'visibleNeedsValue';
  } else if (f.type === 'key') {
    const re = f.required ? KEY : OPT_KEY;
    if (!re.test(v.trim())) errors[path] = f.required && v.trim() === '' ? 'required' : 'key';
  } else if (f.type === 'period') {
    const t = v.trim();
    if (t === '' && f.name === 'start') errors[path] = 'required';
    else if (t !== '' && !PERIOD.test(t)) errors[path] = 'period';
  } else if (f.type === 'url') {
    const t = v.trim();
    if (t === '') errors[path] = 'required';
    else {
      let ok = false;
      try {
        const u = new URL(t);
        ok = (u.protocol === 'http:' || u.protocol === 'https:') && !u.username && !u.password && ![...u.searchParams.keys()].some((k) => TRACKING.test(k));
      } catch {
        ok = false;
      }
      if (!ok) errors[path] = 'url';
    }
  } else if (f.type === 'select') {
    if (!f.options.includes(v)) errors[path] = 'required';
  } else if (f.required && empty(v)) errors[path] = 'required';
  else if (long(v)) errors[path] = 'tooLong';
}

/** Erreurs de confort : { 'chemin.relatif': code }. Chemins alignes sur ceux du serveur (sans le nom de section). */
export function validateSection(name, draft) {
  const s = SECTIONS[name];
  const errors = {};
  if (s.kind === 'object') {
    for (const f of s.fields) checkField(f, draft[f.name] ?? fieldFrom(f, undefined), f.name, errors);
  } else {
    if (draft.length > s.maxItems) errors._ = 'tooMany';
    draft.forEach((it, i) => {
      for (const f of s.fields) checkField(f, it[f.name] ?? fieldFrom(f, undefined), `${i}.${f.name}`, errors);
    });
  }
  return errors;
}
