import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import mongoose from 'mongoose';
import { SignupChallenge } from '../models/SignupChallenge.js';
import { createSignupSmsSender } from './signupSms.js';

const RESEND_SECONDS = 60;
const LIFETIME_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const problem = (statusCode, message) => Object.assign(new Error(message), { statusCode });
const invalidCode = () => problem(422, 'The code is incorrect or no longer valid. Try again or request a new code.');

export class SmsDeliveryError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function createPhoneOtp(env, sendSms = createSignupSmsSender(env), unavailableMessage = 'Signup text messages are temporarily unavailable.') {
  const preview = env.SIGNUP_OTP_PREVIEW && env.NODE_ENV !== 'production';
  const digest = (phone, challengeId, code, binding) => createHmac('sha256', env.JWT_SECRET)
    .update((binding ? ['phone-change-otp', binding, phone, challengeId, code] : ['signup-otp', phone, challengeId, code]).join(':'))
    .digest('hex');

  async function issue(phone, { key = phone, binding } = {}) {
    if (!preview && !sendSms) throw new SmsDeliveryError(503, unavailableMessage);
    const now = new Date();
    const challengeId = randomUUID();
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    const resendAt = new Date(now.getTime() + RESEND_SECONDS * 1000);
    const expiresAt = new Date(now.getTime() + LIFETIME_MS);
    try {
      await SignupChallenge.updateOne(
        { _id: key, resendAt: mongoose.trusted({ $lte: now }) },
        { $set: { challengeId, binding, codeDigest: digest(phone, challengeId, code, binding), preview, attemptsLeft: MAX_ATTEMPTS, resendAt, expiresAt } },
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
        await SignupChallenge.updateOne({ _id: key, challengeId }, { $set: { attemptsLeft: 0 } });
        throw new SmsDeliveryError(502, 'We couldn’t send a text. Please try again in a minute.');
      }
    }
    return { challengeId, resendAfterSeconds: RESEND_SECONDS, ...(preview && { previewCode: code }) };
  }

  async function consume({ phone, challengeId, code }, complete, { key = phone, binding } = {}) {
    const eligible = () => ({
      _id: key,
      ...(binding && { binding }),
      challengeId,
      preview,
      attemptsLeft: mongoose.trusted({ $gt: 0 }),
      expiresAt: mongoose.trusted({ $gt: new Date() }),
    });
    const record = await SignupChallenge.findOne(eligible()).select('+codeDigest').lean();
    if (!record) throw invalidCode();
    const codeDigest = digest(phone, challengeId, code, binding);
    if (!timingSafeEqual(Buffer.from(record.codeDigest, 'hex'), Buffer.from(codeDigest, 'hex'))) {
      await SignupChallenge.updateOne(eligible(), { $inc: { attemptsLeft: -1 } });
      throw invalidCode();
    }
    // Consume the code and update the account in the same transaction.
    return mongoose.connection.transaction(async (session) => {
      const consumed = await SignupChallenge.deleteOne({ ...eligible(), codeDigest }, { session });
      if (!consumed.deletedCount) throw invalidCode();
      return complete(session, !preview);
    });
  }

  return { issue, consume };
}
