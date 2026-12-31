import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: String, // Signup uses the phone number. A phone change uses a key scoped to the account.
  binding: String,
  challengeId: { type: String, required: true },
  codeDigest: { type: String, required: true, select: false },
  preview: { type: Boolean, required: true },
  attemptsLeft: { type: Number, required: true },
  resendAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const SignupChallenge = mongoose.model('SignupChallenge', schema);
