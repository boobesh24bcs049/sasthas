import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import mongoose from 'mongoose';
import { SignupChallenge } from '../models/SignupChallenge.js';
import { createSignupSmsSender } from './signupSms.js';

const RESEND_SECONDS = 60;
const LIFETIME_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const problem = (statusCode, message) => Object.assign(new Error(message), { statusCode });
const invalidCode = () => problem(422, 'The code is incorrect or no longer valid. Try again or request a new code.');

export class SignupDeliveryError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function createSignupOtp(env, sendSms = createSignupSmsSender(env)) {
  const preview = env.SIGNUP_OTP_PREVIEW && env.NODE_ENV !== 'production';
  const digest = (phone, challengeId, code) => createHmac('sha256', env.JWT_SECRET)
    .update(['signup-otp', phone, challengeId, code].join(':')).digest('hex');

  async function issue(phone) {
    if (!preview && !sendSms) throw new SignupDeliveryError(503, 'Signup text messages are temporarily unavailable.');
    const now = new Date();
    const challengeId = randomUUID();
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    const resendAt = new Date(now.getTime() + RESEND_SECONDS * 1000);
    const expiresAt = new Date(now.getTime() + LIFETIME_MS);
    try {
      await SignupChallenge.updateOne(
        { _id: phone, resendAt: mongoose.trusted({ $lte: now }) },
        { $set: { challengeId, codeDigest: digest(phone, challengeId, code), preview, attemptsLeft: MAX_ATTEMPTS, resendAt, expiresAt } },
        { upsert: true },
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
      throw problem(429, 'Please wait a minute before requesting another code.');
    }
    if (!preview) {
      try {
        await sendSms(phone, code);
      } catch {
        // Keep the resend cooldown even if delivery fails or times out.
        await SignupChallenge.updateOne({ _id: phone, challengeId }, { $set: { attemptsLeft: 0 } });
        throw new SignupDeliveryError(502, 'We couldn’t send a text. Please try again in a minute.');
      }
    }
    return { challengeId, resendAfterSeconds: RESEND_SECONDS, ...(preview && { previewCode: code }) };
  }

  async function consume({ phone, challengeId, code }, createAccount) {
    const eligible = () => ({
      _id: phone,
      challengeId,
      preview,
      attemptsLeft: mongoose.trusted({ $gt: 0 }),
      expiresAt: mongoose.trusted({ $gt: new Date() }),
    });
    const record = await SignupChallenge.findOne(eligible()).select('+codeDigest').lean();
    if (!record) throw invalidCode();
    const codeDigest = digest(phone, challengeId, code);
    if (!timingSafeEqual(Buffer.from(record.codeDigest, 'hex'), Buffer.from(codeDigest, 'hex'))) {
      await SignupChallenge.updateOne(eligible(), { $inc: { attemptsLeft: -1 } });
      throw invalidCode();
    }
    // Consume the code and create the account together. A failed write rolls
    // back both, and concurrent submissions can only consume the code once.
    return mongoose.connection.transaction(async (session) => {
      const consumed = await SignupChallenge.deleteOne({ ...eligible(), codeDigest }, { session });
      if (!consumed.deletedCount) throw invalidCode();
      return createAccount(session, !preview);
    });
  }

  return { issue, consume };
}
