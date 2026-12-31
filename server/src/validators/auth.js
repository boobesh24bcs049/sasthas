import { z } from 'zod';
import { normalizePhone } from '../utils/phone.js';

const fitsBcrypt = (value) => Buffer.byteLength(value) <= 72;
const tooLong = 'Your password is too long. Try a shorter password.';
const password = z.string().min(12, 'Password must contain at least 12 characters').refine(fitsBcrypt, tooLong);
export const currentPassword = z.string().min(1).refine(fitsBcrypt, tooLong);
export const phoneNumber = z.string({ error: 'Enter a phone number' }).trim()
  .min(7, 'Enter a valid phone number').max(25, 'Enter a valid phone number').regex(/^\+?[\d\s().-]+$/, 'Enter a valid phone number')
  .transform(normalizePhone).refine((value) => value.length >= 7 && value.length <= 15, 'Enter a valid phone number');
export const signupCodeSchema = z.object({
  phone: phoneNumber.refine((value) => /^[6-9]\d{9}$/.test(value), 'Enter a 10-digit Indian mobile number'),
});
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  password,
  ...signupCodeSchema.shape,
  challengeId: z.uuid(),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the six-digit verification code'),
});
export const loginSchema = z.object({
  phone: phoneNumber,
  password: currentPassword,
  portal: z.literal('admin').optional(),
});
export const passwordSchema = z.object({
  currentPassword,
  newPassword: password,
});
