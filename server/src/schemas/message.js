import { z } from 'zod';

/** Public contact input. `website` is the honeypot (must stay empty for humans). */
export const messageInputSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    email: z.email().max(200),
    subject: z.string().trim().min(1).max(150),
    body: z.string().trim().min(1).max(5000),
    website: z.string().max(200).optional(),
  })
  .strict();

/** Message ids are 24-hex strings (Mongo ObjectId; the memory fake uses the same format). */
export const messageIdSchema = z.string().regex(/^[0-9a-f]{24}$/i);

/** Admin PATCH: the read flag and nothing else. */
export const messagePatchSchema = z.object({ read: z.boolean() }).strict();
