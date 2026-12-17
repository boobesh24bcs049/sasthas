import { z } from 'zod';
import { normalizePhone } from '../utils/phone.js';

const password = z.string().min(12, 'Password must contain at least 12 characters').refine((value) => Buffer.byteLength(value) <= 72, 'Your password is too long. Try a shorter password.');
export const phoneNumber = z.string({ error: 'Enter a phone number' }).trim()
  .min(7, 'Enter a valid phone number').max(25, 'Enter a valid phone number').regex(/^\+?[\d\s().-]+$/, 'Enter a valid phone number')
  .transform(normalizePhone).refine((value) => value.length >= 7 && value.length <= 15, 'Enter a valid phone number');
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  password,
  phone: phoneNumber,
});
export const loginSchema = z.object({
  phone: phoneNumber,
  password: z.string().min(1).max(128),
  portal: z.literal('admin').optional(),
});
export const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: password,
});
