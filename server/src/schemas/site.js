import { z } from 'zod';
import { httpUrlSchema } from './common.js';

/** Bilingual text; empty allowed (an admin may fill EN later). Bounded. */
const loc = (max) =>
  z.object({ fr: z.string().trim().max(max), en: z.string().trim().max(max) }).strict();

const key = z.string().trim().regex(/^[a-z0-9-]{1,40}$/, 'must match ^[a-z0-9-]{1,40}$');
const optKey = z.string().trim().regex(/^[a-z0-9-]{0,40}$/, 'must match ^[a-z0-9-]{0,40}$');
const label = z.string().trim().min(1).max(60);
const order = z.number().int().min(0).max(1000);
const period = z.string().trim().regex(/^\d{4}(-\d{2})?$/, 'expected YYYY or YYYY-MM');

const TRACKING = /^(igsh|utm_.*|fbclid|gclid)$/i;
/** http(s) only, no credentials, no tracking parameters. */
export const siteUrlSchema = httpUrlSchema.refine((v) => {
  const u = new URL(v);
  if (u.username !== '' || u.password !== '') return false;
  return ![...u.searchParams.keys()].some((k) => TRACKING.test(k));
}, 'URL must not carry credentials or tracking parameters');

const EMAIL = /^[^\s@<>?&%,;]{1,64}@[^\s@<>?&%,;]{1,190}\.[^\s@<>?&%,;]{2,}$/;
const PHONE = /^[+0-9 ().-]{3,30}$/;
const contactField = (pattern, what) =>
  z
    .object({ value: z.string().trim().max(200), visible: z.boolean() })
    .strict()
    .refine((c) => c.value === '' || pattern.test(c.value), { message: `invalid ${what}`, path: ['value'] })
    .refine((c) => !c.visible || c.value !== '', { message: `${what} is required to be visible`, path: ['value'] });

export const sectionSchemas = {
  profile: z
    .object({ name: z.string().trim().min(1).max(80), headline: loc(120), location: z.string().trim().max(80), photoKey: optKey })
    .strict(),
  home: z
    .object({ greeting: loc(80), intro: z.array(loc(600)).max(8), typed: z.array(loc(60)).max(10) })
    .strict(),
  about: z
    .object({
      title: loc(80),
      bio: z.array(loc(1200)).max(8),
      study: loc(600),
      hobbies: z.array(loc(120)).max(12),
      quote: loc(200),
      portraitKey: optKey,
    })
    .strict(),
  skills: z
    .array(z.object({ id: key, label, group: z.enum(['skill', 'tool']), iconKey: key, order }).strict())
    .max(60),
  education: z
    .array(
      z
        .object({ school: z.string().trim().min(1).max(120), degree: loc(120), field: loc(120), start: period, end: period.nullable(), note: loc(400) })
        .strict(),
    )
    .max(10),
  experience: z
    .array(
      z
        .object({ org: z.string().trim().min(1).max(120), role: loc(120), start: period, end: period.nullable(), summary: loc(800), order })
        .strict(),
    )
    .max(20),
  languages: z.array(z.object({ name: loc(40), level: loc(40) }).strict()).max(10),
  social: z.array(z.object({ id: key, label, url: siteUrlSchema, order }).strict()).max(12),
  contact: z
    .object({ email: contactField(EMAIL, 'email'), phone: contactField(PHONE, 'phone'), city: z.string().trim().max(80) })
    .strict(),
  footer: z.object({ text: loc(200) }).strict(),
};

export const SECTION_NAMES = Object.keys(sectionSchemas);

/** Sections still to be confirmed by the owner (additive marker). */
const toConfirm = z.array(z.enum(SECTION_NAMES)).max(SECTION_NAMES.length);

/** Full document (without server-managed meta). */
export const siteContentSchema = z.object({ ...sectionSchemas, toConfirm }).strict();

/** PUT: expected version + at least one section; replaces only the sections sent. */
export const siteUpdateSchema = z
  .object({
    version: z.number().int().min(0),
    ...Object.fromEntries(Object.entries(sectionSchemas).map(([k, s]) => [k, s.optional()])),
    toConfirm: toConfirm.optional(),
  })
  .strict()
  .refine((b) => Object.keys(b).some((k) => k !== 'version'), 'at least one section is required');
