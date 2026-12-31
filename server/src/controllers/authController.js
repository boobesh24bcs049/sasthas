import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME } from '../config/constants.js';
import { setCsrfCookie } from '../middleware/csrf.js';
import { failure, success } from '../utils/apiResponse.js';
import { normalizePhone, phoneMatchPattern } from '../utils/phone.js';
import { createPhoneOtp, SmsDeliveryError } from '../services/phoneOtp.js';

const BCRYPT_ROUNDS = 12;
const PHONE_CHANGE_AUDIENCE = 'sasthas:phone-change';
const duplicatePhone = 'This phone number is already linked to an account';
const problem = (statusCode, message) => Object.assign(new Error(message), { statusCode });
// Unknown and ambiguous phone numbers still incur a password comparison.
const dummyHash = bcrypt.hash(randomBytes(32).toString('hex'), BCRYPT_ROUNDS);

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

async function sendCode(res, otp, phone, context) {
  try {
    const data = await otp.issue(phone, context);
    return success(res, { status: 202, data, message: 'Verification code requested' });
  } catch (error) {
    if (!(error instanceof SmsDeliveryError)) throw error;
    return failure(res, { status: error.statusCode, message: error.message });
  }
}

function phoneChangeContext(req, env) {
  const denied = () => problem(403, 'Verify your current password again to continue.');
  let grant;
  try {
    grant = jwt.verify(req.body.authorization, env.JWT_SECRET, { algorithms: ['HS256'], audience: PHONE_CHANGE_AUDIENCE });
  } catch {
    throw denied();
  }
  if (grant.accountId !== req.user.id || grant.sessionVersion !== req.user.tokenVersion || !grant.jti) throw denied();
  return { key: `phone-change:${req.user.id}`, binding: `${grant.jti}:${req.body.phone}` };
}

async function checkNewPhone(user, phone, session) {
  if (phone === normalizePhone(user.phone)) throw problem(422, 'Enter a different phone number.');
  if (await User.exists({ phone: phoneMatchPattern(phone) }).session(session ?? null)) throw problem(409, duplicatePhone);
}

export function createAuthController(env, sendSignupSms) {
  const signupOtp = createPhoneOtp(env, sendSignupSms);
  const phoneChangeOtp = createPhoneOtp(env, sendSignupSms, 'Phone change text messages are temporarily unavailable.');
  return {
    signupCode: async (req, res) => {
      const { phone } = req.body;
      if (await User.exists({ phone: phoneMatchPattern(phone) })) return failure(res, { status: 409, message: duplicatePhone });
      return sendCode(res, signupOtp, phone);
    },
    register: async (req, res) => {
      const { name, phone, password } = req.body;
      if (await User.exists({ phone: phoneMatchPattern(phone) })) return failure(res, { status: 409, message: duplicatePhone });
      const user = await signupOtp.consume(req.body, async (session, verifiedBySms) => {
        const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        const [account] = await User.create([{
          name, phone, phoneKey: phone, passwordHash,
          ...(verifiedBySms && { phoneVerifiedAt: new Date() }),
        }], { session });
        return account;
      });
      setSession(res, user, env);
      return success(res, { status: 201, data: publicUser(user), message: 'Account created' });
    },
    authorizePhoneChange: async (req, res) => {
      const user = await User.findById(req.user.id).select('+passwordHash +tokenVersion');
      if (!user || user.tokenVersion !== req.user.tokenVersion || !(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
        return failure(res, { status: 403, message: 'Current password is incorrect or your session changed.' });
      }
      // The grant deliberately uses different claims from a sign-in cookie.
      const authorization = jwt.sign({ accountId: user.id, sessionVersion: user.tokenVersion }, env.JWT_SECRET, {
        audience: PHONE_CHANGE_AUDIENCE, expiresIn: '15m', jwtid: randomUUID(),
      });
      return success(res, { data: { authorization }, message: 'Password verified' });
    },
    phoneChangeCode: async (req, res) => {
      const context = phoneChangeContext(req, env);
      await checkNewPhone(req.user, req.body.phone);
      return sendCode(res, phoneChangeOtp, req.body.phone, context);
    },
    changePhone: async (req, res) => {
      const context = phoneChangeContext(req, env);
      const { phone } = req.body;
      const user = await phoneChangeOtp.consume(req.body, async (session, verifiedBySms) => {
        await checkNewPhone(req.user, phone, session);
        const updated = await User.findOneAndUpdate(
          { _id: req.user.id, tokenVersion: req.user.tokenVersion, phone: req.user.phone ?? null },
          {
            $set: { phone, phoneKey: phone, ...(verifiedBySms && { phoneVerifiedAt: new Date() }) },
            $inc: { tokenVersion: 1 },
            ...(!verifiedBySms && { $unset: { phoneVerifiedAt: 1 } }),
          },
          { returnDocument: 'after', runValidators: true, session },
        ).select('+tokenVersion');
        if (!updated) throw problem(409, 'Your account changed. Refresh and try again.');
        return updated;
      }, context);
      setSession(res, user, env);
      return success(res, { data: publicUser(user), message: 'Phone number updated' });
    },
    login: async (req, res) => {
      const { phone, password, portal } = req.body;
      const matches = await User.find({ phone: phoneMatchPattern(phone) }).select('+passwordHash +tokenVersion').limit(2);
      const user = matches.length === 1 ? matches[0] : null;
      const valid = await bcrypt.compare(password, user?.passwordHash ?? await dummyHash);
      if (!user || !valid) {
        return res.status(401).json({ success: false, data: null, message: 'Invalid phone number or password' });
      }
      if (portal === 'admin' && user.role !== 'admin') {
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
