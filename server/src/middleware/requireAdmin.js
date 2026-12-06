import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';

export const COOKIE_NAME = 'portfolio_token';
export const TOKEN_TTL_SECONDS = 2 * 60 * 60;

const unauthorized = (res) =>
  res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });

/** Verify the admin JWT cookie (HS256 only). Sets req.admin = { email }. */
export function requireAdmin(env) {
  const parse = cookieParser();
  return (req, res, next) => {
    const run = () => {
      const token = req.cookies?.[COOKIE_NAME];
      if (typeof token !== 'string' || token === '') return unauthorized(res);
      try {
        const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
        if (payload.role !== 'admin') return unauthorized(res);
        req.admin = { email: payload.sub };
        return next();
      } catch {
        return unauthorized(res);
      }
    };
    if (req.cookies) return run();
    parse(req, res, run);
  };
}
