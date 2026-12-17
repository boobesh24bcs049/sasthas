import { z } from 'zod';
import { normalizePhone } from '../utils/phone.js';

const password = z.string().min(12, 'Password must contain at least 12 characters').refine((value) => Buffer.byteLength(value) <= 72, 'Password must fit within 72 UTF-8 bytes');
export const phoneNumber = z.string().trim().min(7).max(25).regex(/^\+?[\d\s().-]+$/, 'Enter a valid phone number')
  .transform(normalizePhone).refine((value) => value.length >= 7 && value.length <= 15, 'Enter a valid phone number');
const emailAddress = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailAddress.optional(),
  password,
  phone: phoneNumber.optional(),
}).refine(({ email, phone }) => Boolean(phone || email), { path: ['phone'], message: 'Enter a phone number' });
export const loginSchema = z.object({
  email: z.union([emailAddress, phoneNumber]).optional(),
  phone: phoneNumber.optional(),
  password: z.string().min(1).max(128),
  portal: z.literal('admin').optional(),
}).refine(({ email, phone }) => Boolean(phone) !== Boolean(email), { path: ['phone'], message: 'Enter a sign-in number or email' })
  .transform(({ email, phone, ...fields }) => ({ ...fields, identifier: phone || email }));
export const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: password,
});
