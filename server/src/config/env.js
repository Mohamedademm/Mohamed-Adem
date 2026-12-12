import { z } from 'zod';

const schema = z.object({
  // Anything other than an explicit 'development' or 'test' behaves as production.
  NODE_ENV: z
    .string()
    .optional()
    .transform((v) => (v === 'development' || v === 'test' ? v : 'production')),
  // Number of reverse-proxy hops to trust for req.ip (never `true`).
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  ADMIN_EMAIL: z.email(),
  ADMIN_PASSWORD_HASH: z.string().min(1),
  CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
  GITHUB_TOKEN: z.string().min(1).optional(),
});

// In production a placeholder or low-entropy secret is refused (the .env.example value must not boot).
const WEAK_SECRET = /dummy|change.?me|example/i;
const isStrongSecret = (v) => !WEAK_SECRET.test(v) && new Set(v).size >= 10;

/** True unless NODE_ENV is explicitly 'development' or 'test' (fail-safe). */
export const isProduction = (env) => env?.NODE_ENV !== 'development' && env?.NODE_ENV !== 'test';

/**
 * Validate environment variables. Throws an Error naming the invalid
 * variables (never their values, to avoid leaking secrets in logs).
 */
export function loadEnv(source = process.env) {
  const cleaned = {};
  for (const key of Object.keys(schema.shape)) {
    const value = source[key];
    if (value !== undefined && value !== '') cleaned[key] = value;
  }
  const result = schema.safeParse(cleaned);
  if (result.success && result.data.NODE_ENV === 'production' && !isStrongSecret(result.data.JWT_SECRET)) {
    throw new Error('Invalid or missing environment variables: JWT_SECRET');
  }
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((i) => i.path.join('.')))];
    throw new Error(`Invalid or missing environment variables: ${names.join(', ')}`);
  }
  return Object.freeze(result.data);
}
