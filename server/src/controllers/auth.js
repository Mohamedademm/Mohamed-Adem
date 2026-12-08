import { createHash, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { loginSchema } from '../schemas/auth.js';
import { isProduction } from '../config/env.js';
import { COOKIE_NAME, TOKEN_TTL_SECONDS, verifySession } from '../middleware/requireAdmin.js';
import { getSessionState } from '../middleware/sessionState.js';
import { createAccountThrottle } from '../middleware/accountThrottle.js';
import { dummyHashFor } from '../config/bcrypt.js';

const sha = (s) => createHash('sha256').update(String(s).toLowerCase()).digest();
const sameEmail = (a, b) => timingSafeEqual(sha(a), sha(b));

const invalid = (res) =>
  res
    .status(401)
    .json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });

export function createAuthController(env, { throttle = createAccountThrottle() } = {}) {
  // Compared when the e-mail is unknown; SAME bcrypt cost as the configured hash (no timing oracle).
  const dummyHash = dummyHashFor(env.ADMIN_PASSWORD_HASH);
  const session = getSessionState(env);
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: isProduction(env),
    path: '/',
  };

  return {
    async login(req, res) {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res
          .status(400)
          .json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid request body' } });
      }
      const { email, password } = parsed.data;
      const wait = throttle.retryAfter(email, req.ip);
      if (wait > 0) {
        res.set('Retry-After', String(wait));
        return res
          .status(429)
          .json({ error: { code: 'RATE_LIMITED', message: 'Too many login attempts, try later' } });
      }
      const emailOk = sameEmail(email, env.ADMIN_EMAIL);
      let passOk = false;
      try {
        passOk = await bcrypt.compare(password, emailOk ? env.ADMIN_PASSWORD_HASH : dummyHash);
      } catch {
        passOk = false;
      }
      if (!(emailOk && passOk)) {
        throttle.fail(email, req.ip);
        return invalid(res);
      }
      throttle.success(email, req.ip);

      const token = jwt.sign({ role: 'admin', ...session.claims() }, env.JWT_SECRET, {
        algorithm: 'HS256',
        subject: env.ADMIN_EMAIL.toLowerCase(),
        expiresIn: TOKEN_TTL_SECONDS,
      });
      res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: TOKEN_TTL_SECONDS * 1000 });
      return res.json({ ok: true, admin: { email: env.ADMIN_EMAIL.toLowerCase() } });
    },

    logout(req, res) {
      // Real revocation: only a valid session can bump the counter (anonymous calls cannot log the admin out).
      if (verifySession(env, req.cookies?.[COOKIE_NAME])) session.revoke();
      res.clearCookie(COOKIE_NAME, cookieOptions);
      res.json({ ok: true });
    },

    me(req, res) {
      res.json({ admin: { email: req.admin.email } });
    },
  };
}
