import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import { getSessionState } from './sessionState.js';

export const COOKIE_NAME = 'portfolio_token';
export const TOKEN_TTL_SECONDS = 2 * 60 * 60;

const unauthorized = (res) =>
  res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });

/** Returns the payload of a valid, non-revoked admin token, else null. */
export function verifySession(env, token) {
  if (typeof token !== 'string' || token === '') return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (payload.role !== 'admin') return null;
    return getSessionState(env).accepts(payload) ? payload : null;
  } catch {
    return null;
  }
}

/** Verify the admin JWT cookie (HS256 only, not revoked). Sets req.admin = { email }. */
export function requireAdmin(env) {
  const parse = cookieParser();
  return (req, res, next) => {
    const run = () => {
      const payload = verifySession(env, req.cookies?.[COOKIE_NAME]);
      if (!payload) return unauthorized(res);
      req.admin = { email: payload.sub };
      return next();
    };
    if (req.cookies) return run();
    parse(req, res, run);
  };
}
