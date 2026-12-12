import { createHash } from 'node:crypto';
import { ipKeyGenerator } from 'express-rate-limit';

const MAX_KEYS = 1000;

const sha = (s) => createHash('sha256').update(s).digest('hex');

/**
 * Login failure throttle (in memory), IN ADDITION to the per-IP limiter.
 * - Main key = account + IP: a third party only ever blocks its own IP, never the admin.
 * - Global per-account ceiling (default 100 failures/hour, configurable), much higher than
 *   the per-IP limit. RESIDUAL RISK: a distributed attacker (100+ IPs/hour) can still lock the
 *   account for the rest of that window; the IP of the last successful login (24 h) is exempt.
 * Short fixed windows; blocked requests do not extend them; a success resets the account.
 */
export function createAccountThrottle({
  limit = 10,
  windowMs = 5 * 60 * 1000,
  globalLimit = 100,
  globalWindowMs = 60 * 60 * 1000,
  trustedMs = 24 * 60 * 60 * 1000,
  now = () => Date.now(),
} = {}) {
  const fails = new Map(); // account|ip hash -> { count, resetAt }
  const globals = new Map(); // account hash -> { count, resetAt }
  const trusted = new Map(); // ip -> expiresAt
  const accountOf = (email) => sha(String(email).trim().toLowerCase());
  const pairOf = (email, ip) => `${accountOf(email)}|${sha(String(ip ? ipKeyGenerator(String(ip), 64) : ip))}`;

  const prune = () => {
    const t = now();
    for (const m of [fails, globals]) for (const [k, v] of m) if (v.resetAt <= t) m.delete(k);
    for (const [k, v] of trusted) if (v <= t) trusted.delete(k);
    // Eviction: drop the LEAST significant entry (lowest count, then oldest), so a flood of bogus
    // accounts cannot evict a real account's counter.
    for (const m of [fails, globals])
      while (m.size >= MAX_KEYS) {
        let kMin;
        let cMin = Infinity;
        for (const [k, v] of m) if (v.count < cMin) { cMin = v.count; kMin = k; }
        m.delete(kMin);
      }
    while (trusted.size >= MAX_KEYS) trusted.delete(trusted.keys().next().value);
  };

  const bump = (map, key, max, span) => {
    const t = now();
    const e = map.get(key);
    if (e && e.resetAt > t) {
      if (e.count < max) e.count += 1; // never extends resetAt
    } else {
      prune();
      map.set(key, { count: 1, resetAt: t + span });
    }
  };

  const wait = (map, key, max, t) => {
    const e = map.get(key);
    if (!e || e.resetAt <= t || e.count < max) return 0;
    return Math.ceil((e.resetAt - t) / 1000);
  };

  return {
    /** Seconds to wait, or 0 when the attempt may proceed. */
    retryAfter(email, ip) {
      const t = now();
      if ((trusted.get(ip) ?? 0) > t) return 0; // IP of the last successful login: never self-locked
      const own = wait(fails, pairOf(email, ip), limit, t);
      if (own > 0) return own;
      return wait(globals, accountOf(email), globalLimit, t);
    },
    fail(email, ip) {
      bump(fails, pairOf(email, ip), limit, windowMs);
      bump(globals, accountOf(email), globalLimit, globalWindowMs);
    },
    success(email, ip) {
      const a = accountOf(email);
      for (const k of [...fails.keys()]) if (k.startsWith(`${a}|`)) fails.delete(k);
      globals.delete(a);
      prune();
      trusted.set(ip, now() + trustedMs);
    },
  };
}
