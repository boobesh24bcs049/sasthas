import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function requireAuth(env) {
  return asyncHandler(async (req, res, next) => {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) return res.status(401).json({ success: false, data: null, message: 'Authentication required' });
    let payload;
    try { payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }); } catch { return res.status(401).json({ success: false, data: null, message: 'Invalid or expired session' }); }
    if (!mongoose.isValidObjectId(payload.sub)) return res.status(401).json({ success: false, data: null, message: 'Invalid session' });
    const user = await User.findById(payload.sub).select('+tokenVersion');
    if (!user || user.tokenVersion !== payload.tokenVersion) return res.status(401).json({ success: false, data: null, message: 'Session has been revoked' });
    req.user = user;
    return next();
  });
}

export function optionalAuth(env) {
  return asyncHandler(async (req, res, next) => {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) return next();
    let payload;
    try { payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }); }
    catch { return next(); }
    if (!mongoose.isValidObjectId(payload.sub)) return next();
    const user = await User.findById(payload.sub).select('+tokenVersion');
    if (user && user.tokenVersion === payload.tokenVersion) req.user = user;
    return next();
  });
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) return res.status(403).json({ success: false, data: null, message: 'Insufficient permissions' });
    return next();
  };
}
