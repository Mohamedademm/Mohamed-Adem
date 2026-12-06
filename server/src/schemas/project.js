import { z } from 'zod';
import { bilingual, githubRepoUrlSchema, httpUrlSchema, slugSchema } from './common.js';

export const projectCreateSchema = z
  .object({
    slug: slugSchema,
    title: bilingual(120),
    summary: bilingual(500),
    problem: bilingual(2000),
    solution: bilingual(2000),
    result: bilingual(2000),
    stack: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
    role: z.string().trim().min(1).max(120),
    repos: z.array(githubRepoUrlSchema).max(10).default([]),
    demo: z
      .object({ type: z.enum(['live', 'video', 'none']), url: httpUrlSchema.optional() })
      .strict()
      .default({ type: 'none' }),
    media: z
      .array(z.object({ url: httpUrlSchema, alt: bilingual(200) }).strict())
      .max(20)
      .default([]),
    featured: z.boolean().default(false),
    order: z.number().int().min(0).max(10000).default(0),
    toConfirm: z.boolean().default(false),
  })
  .strict();

/** Updates: every field optional, still strict; slug is immutable here. */
export const projectUpdateSchema = projectCreateSchema.omit({ slug: true }).partial().strict();
