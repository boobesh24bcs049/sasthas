import crypto from 'node:crypto';
import { DEFAULT_CSRF_COOKIE_NAME } from '../config/constants.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function cookieOptions(env) {
  return {
    httpOnly: false,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function setCsrfCookie(res, env) {
  const name = env.CSRF_COOKIE_NAME || DEFAULT_CSRF_COOKIE_NAME;
  const token = crypto.randomBytes(32).toString('hex');
  res.cookie(name, token, cookieOptions(env));
  return token;
}

function browserOrigin(req) {
  const origin = req.get('Origin');
  if (origin !== undefined) return origin;
  const referer = req.get('Referer');
  if (referer === undefined) return undefined;
  return URL.canParse(referer) ? new URL(referer).origin : 'null';
}

export function csrfProtection(env) {
  return (req, res, next) => {
    if (!MUTATING_METHODS.has(req.method)) return next();
    const source = browserOrigin(req);
    const sameStore = req.app.locals.servesStorefront && source === `${req.protocol}://${req.get('Host')}`;
    if (source !== undefined && source !== env.CLIENT_URL && !sameStore) {
      return res.status(403).json({ success: false, data: null, message: 'Request origin is not allowed' });
    }
    const name = env.CSRF_COOKIE_NAME || DEFAULT_CSRF_COOKIE_NAME;
    const cookieToken = req.cookies?.[name];
    const headerToken = req.get('X-CSRF-Token');
    if (typeof cookieToken !== 'string' || !cookieToken || !headerToken) return res.status(403).json({ success: false, data: null, message: 'CSRF token is required' });
    const cookie = Buffer.from(cookieToken);
    const header = Buffer.from(headerToken);
    if (cookie.length !== header.length || !crypto.timingSafeEqual(cookie, header)) {
      return res.status(403).json({ success: false, data: null, message: 'Invalid CSRF token' });
    }
    return next();
  };
}
