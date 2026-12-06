import { z } from 'zod';

export const slugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9-]+$/, 'slug must match ^[a-z0-9-]+$');

/** http(s) URL only: rejects javascript:, data:, file:, etc. */
export const httpUrlSchema = z
  .string()
  .max(500)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'URL must be http(s)');

export const githubRepoUrlSchema = z
  .string()
  .max(300)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'https:' && (u.hostname === 'github.com' || u.hostname === 'www.github.com');
    } catch {
      return false;
    }
  }, 'repo must be an https github.com URL');

export const bilingual = (max) =>
  z.object({ fr: z.string().trim().min(1).max(max), en: z.string().trim().min(1).max(max) }).strict();
