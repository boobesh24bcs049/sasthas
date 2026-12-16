import { z } from 'zod';
import { normalizePhone } from '../utils/phone.js';

const password = z.string().min(12, 'Password must contain at least 12 characters').refine((value) => Buffer.byteLength(value) <= 72, 'Password must fit within 72 UTF-8 bytes');
const phone = z.string().trim().min(7).max(25).regex(/^\+?[\d\s().-]+$/, 'Enter a valid phone number').transform(normalizePhone).refine((value) => value.length >= 7 && value.length <= 15, 'Enter a valid phone number');
const loginIdentifier = z.string().trim().min(1).max(254).transform((value) => value.includes('@') ? value.toLowerCase() : normalizePhone(value)).refine((value) => value.includes('@') ? z.string().email().safeParse(value).success : value.length >= 7 && value.length <= 15, 'Enter a valid email or phone number');
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password,
  phone: phone.optional(),
});
export const loginSchema = z.object({
  email: loginIdentifier,
  password: z.string().min(1).max(128),
  portal: z.literal('admin').optional(),
});
export const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: password,
});
