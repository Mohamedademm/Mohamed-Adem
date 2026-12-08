import { createHash } from 'node:crypto';

const MAX_KEYS = 1000;

/**
 * Per-account failure throttle (in memory), IN ADDITION to the per-IP limiter.
 * Anti-lockout design: short fixed window; blocked requests do not extend it; a success
 * resets the account; the IP of the last successful login (24 h) is never blocked by it.
 */
export function createAccountThrottle({
  limit = 10,
  windowMs = 5 * 60 * 1000,
  trustedMs = 24 * 60 * 60 * 1000,
  now = () => Date.now(),
} = {}) {
  const fails = new Map(); // key -> { count, resetAt }
  const trusted = new Map(); // ip -> expiresAt
  const keyOf = (email) =>
    createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex');

  const prune = () => {
    const t = now();
    for (const [k, v] of fails) if (v.resetAt <= t) fails.delete(k);
    for (const [k, v] of trusted) if (v <= t) trusted.delete(k);
    while (fails.size >= MAX_KEYS) fails.delete(fails.keys().next().value);
  };

  return {
    /** Seconds to wait, or 0 when the attempt may proceed. */
    retryAfter(email, ip) {
      const e = fails.get(keyOf(email));
      const t = now();
      if (!e || e.resetAt <= t || e.count < limit) return 0;
      if ((trusted.get(ip) ?? 0) > t) return 0;
      return Math.ceil((e.resetAt - t) / 1000);
    },
    fail(email) {
      const k = keyOf(email);
      const t = now();
      const e = fails.get(k);
      if (e && e.resetAt > t) {
        if (e.count < limit) e.count += 1; // never extends resetAt
      } else {
        prune();
        fails.set(k, { count: 1, resetAt: t + windowMs });
      }
    },
    success(email, ip) {
      fails.delete(keyOf(email));
      prune();
      trusted.set(ip, now() + trustedMs);
    },
  };
}
