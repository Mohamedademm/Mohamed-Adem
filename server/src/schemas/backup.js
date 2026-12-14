import { z } from 'zod';
import { siteContentSchema } from './site.js';
import { projectCreateSchema } from './project.js';

export const BACKUP_FORMAT = 'portfolio-export';
export const BACKUP_FORMAT_VERSION = 1;
export const MAX_IMPORT_BYTES = 1024 * 1024; // 1 Mo
export const MAX_PROJECTS = 200;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 20;

/**
 * True if any key could act as a Mongo operator or touch the prototype chain
 * ($..., a.b, __proto__, constructor, prototype), at any depth. Too deep = refused.
 */
export function hasForbiddenKey(value, depth = 0) {
  if (value === null || typeof value !== 'object') return false;
  if (depth > MAX_DEPTH) return true;
  return Object.entries(value).some(
    ([k, v]) => k.startsWith('$') || k.includes('.') || FORBIDDEN_KEYS.has(k) || hasForbiddenKey(v, depth + 1),
  );
}

/** Same strict schemas as the live API: nothing is accepted here that the admin forms would refuse. */
export const backupImportSchema = z
  .object({
    format: z.literal(BACKUP_FORMAT),
    formatVersion: z.literal(BACKUP_FORMAT_VERSION),
    exportedAt: z.string().max(40),
    siteVersion: z.number().int().min(0).optional(),
    site: siteContentSchema,
    projects: z
      .array(projectCreateSchema)
      .max(MAX_PROJECTS)
      .refine((l) => new Set(l.map((p) => p.slug)).size === l.length, 'duplicate slug'),
  })
  .strict();
