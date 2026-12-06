import { z } from 'zod';

export const loginSchema = z
  .object({ email: z.email().max(200), password: z.string().min(1).max(200) })
  .strict();
