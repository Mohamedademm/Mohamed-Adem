import { createHash, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { loginSchema } from '../schemas/auth.js';
import { isProduction } from '../config/env.js';
import { COOKIE_NAME, TOKEN_TTL_SECONDS } from '../middleware/requireAdmin.js';

// Compared when the e-mail is unknown so both paths cost one bcrypt compare.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-never-valid', 10);

const sha = (s) => createHash('sha256').update(String(s).toLowerCase()).digest();
const sameEmail = (a, b) => timingSafeEqual(sha(a), sha(b));

const invalid = (res) =>
  res
    .status(401)
    .json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });

export function createAuthController(env) {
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
      const emailOk = sameEmail(email, env.ADMIN_EMAIL);
      let passOk = false;
      try {
        passOk = await bcrypt.compare(password, emailOk ? env.ADMIN_PASSWORD_HASH : DUMMY_HASH);
      } catch {
        passOk = false;
      }
      if (!(emailOk && passOk)) return invalid(res);

      const token = jwt.sign({ role: 'admin' }, env.JWT_SECRET, {
        algorithm: 'HS256',
        subject: env.ADMIN_EMAIL.toLowerCase(),
        expiresIn: TOKEN_TTL_SECONDS,
      });
      res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: TOKEN_TTL_SECONDS * 1000 });
      return res.json({ ok: true, admin: { email: env.ADMIN_EMAIL.toLowerCase() } });
    },

    logout(_req, res) {
      res.clearCookie(COOKIE_NAME, cookieOptions);
      res.json({ ok: true });
    },

    me(req, res) {
      res.json({ admin: { email: req.admin.email } });
    },
  };
}
