import { rateLimit } from 'express-rate-limit';

/**
 * CV uploads: 10 / hour per IP AND 10 / hour per admin account (mount after requireAdmin).
 * Fresh stores per call (testable). Returns two middlewares.
 */
export function createUploadLimiter({ limit = 10, windowMs = 60 * 60 * 1000 } = {}) {
  const base = {
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many uploads, try later' } },
  };
  return [
    rateLimit(base),
    rateLimit({ ...base, keyGenerator: (req) => `acct:${req.admin?.email ?? 'unknown'}` }),
  ];
}
