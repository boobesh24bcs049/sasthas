import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME } from '../config/constants.js';
import { setCsrfCookie } from '../middleware/csrf.js';
import { success } from '../utils/apiResponse.js';
import { phoneMatchPattern } from '../utils/phone.js';

const BCRYPT_ROUNDS = 12;

function authCookieOptions(env) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, addresses: user.addresses, wishlist: user.wishlist };
}

function setSession(res, user, env) {
  const token = jwt.sign({ sub: user.id, tokenVersion: user.tokenVersion, role: user.role }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
  res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions(env));
  setCsrfCookie(res, env);
}

export function createAuthController(env) {
  return {
    register: async (req, res) => {
      const existing = await User.exists({ email: req.body.email });
      if (existing) return res.status(409).json({ success: false, data: null, message: 'An account already exists for this email' });
      if (req.body.phone && await User.exists({ phone: phoneMatchPattern(req.body.phone) })) return res.status(409).json({ success: false, data: null, message: 'This phone number is already linked to an account' });
      const passwordHash = await bcrypt.hash(req.body.password, BCRYPT_ROUNDS);
      const user = await User.create({ name: req.body.name, email: req.body.email, phone: req.body.phone, passwordHash });
      setSession(res, user, env);
      return success(res, { status: 201, data: publicUser(user), message: 'Account created' });
    },
    login: async (req, res) => {
      let user;
      if (req.body.email.includes('@')) {
        user = await User.findOne({ email: req.body.email }).select('+passwordHash +tokenVersion');
      } else {
        const matches = await User.find({ phone: phoneMatchPattern(req.body.email) }).select('_id').limit(2);
        if (matches.length === 1) user = await User.findById(matches[0]._id).select('+passwordHash +tokenVersion');
      }
      if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
        return res.status(401).json({ success: false, data: null, message: 'Invalid email or password' });
      }
      if (req.body.portal === 'admin' && user.role !== 'admin') {
        return res.status(403).json({ success: false, data: null, message: 'This account is not an administrator' });
      }
      setSession(res, user, env);
      return success(res, { data: publicUser(user), message: 'Signed in' });
    },
    logout: async (req, res) => {
      await User.updateOne({ _id: req.user.id }, { $inc: { tokenVersion: 1 } });
      res.clearCookie(AUTH_COOKIE_NAME, authCookieOptions(env));
      setCsrfCookie(res, env);
      return success(res, { message: 'Signed out' });
    },
    me: async (req, res) => {
      if (!req.cookies?.[env.CSRF_COOKIE_NAME]) setCsrfCookie(res, env);
      if (!req.user) return res.status(401).json({ success: false, data: null, message: 'Authentication required' });
      return success(res, { data: publicUser(req.user), message: 'Current user' });
    },
    password: async (req, res) => {
      const user = await User.findById(req.user.id).select('+passwordHash +tokenVersion');
      if (!user || !(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
        return res.status(401).json({ success: false, data: null, message: 'Current password is incorrect' });
      }
      const passwordHash = await bcrypt.hash(req.body.newPassword, BCRYPT_ROUNDS);
      const updated = await User.updateOne(
        { _id: user.id, tokenVersion: req.user.tokenVersion },
        { $set: { passwordHash }, $inc: { tokenVersion: 1 } },
      );
      if (!updated.matchedCount) return res.status(401).json({ success: false, data: null, message: 'Please sign in again' });
      res.clearCookie(AUTH_COOKIE_NAME, authCookieOptions(env));
      setCsrfCookie(res, env);
      return success(res, { message: 'Password changed. Please sign in again.' });
    },
  };
}
