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
