const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
export const CSRF_HEADER = 'x-requested-with';
export const CSRF_VALUE = 'portfolio';

/**
 * CSRF defence for cookie auth: write methods need a custom header (cannot be
 * set cross-site without a CORS preflight, which only CLIENT_ORIGIN passes)
 * and, when the browser sends Origin, it must equal CLIENT_ORIGIN.
 */
export function csrf(env) {
  const allowed = new URL(env.CLIENT_ORIGIN).origin;
  return (req, res, next) => {
    if (!WRITE_METHODS.has(req.method)) return next();
    const origin = req.get('origin');
    if (req.get(CSRF_HEADER) !== CSRF_VALUE || (origin !== undefined && origin !== allowed)) {
      return res
        .status(403)
        .json({ error: { code: 'CSRF_REJECTED', message: 'Missing or invalid CSRF protection' } });
    }
    next();
  };
}
