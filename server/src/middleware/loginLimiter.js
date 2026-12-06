import { rateLimit } from 'express-rate-limit';

/** 5 failed login attempts / 15 min / IP. A fresh store per call (testable). */
export function createLoginLimiter({ limit = 5, windowMs = 15 * 60 * 1000 } = {}) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many login attempts, try later' } },
  });
}
