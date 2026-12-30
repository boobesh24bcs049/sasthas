import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function authenticate(env, required) {
  return asyncHandler(async (req, res, next) => {
    const reject = (message) => required ? res.status(401).json({ success: false, data: null, message }) : next();
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) return reject('Authentication required');
    let payload;
    try { payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }); }
    catch { return reject('Invalid or expired session'); }
    if (!mongoose.isObjectIdOrHexString(payload.sub) || !Number.isInteger(payload.exp)) return reject('Invalid session');
    const user = await User.findById(payload.sub).select('+tokenVersion');
    if (!user || user.tokenVersion !== payload.tokenVersion) return reject('Session has been revoked');
    req.user = user;
    return next();
  });
}

export const requireAuth = (env) => authenticate(env, true);
export const optionalAuth = (env) => authenticate(env, false);

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) return res.status(403).json({ success: false, data: null, message: 'Insufficient permissions' });
    return next();
  };
}
