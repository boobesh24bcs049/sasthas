import { z } from 'zod';
import { AUTH_COOKIE_NAME, DEFAULT_CSRF_COOKIE_NAME } from './constants.js';
import { phoneNumber } from '../validators/auth.js';

const optional = (schema) => z.preprocess((value) => value === '' ? undefined : value, schema.optional());
const origin = z.url({ protocol: /^https?$/ })
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password;
  }, 'Use the storefront origin without a path, query or credentials')
  .transform((value) => new URL(value).origin);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DEMO_MODE: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGO_URI: z.string().trim().regex(/^mongodb(?:\+srv)?:\/\/.+/, 'Expected a MongoDB connection string'),
  JWT_SECRET: z.string().refine((value) => value.trim().length >= 32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().regex(/^[1-9]\d{0,7}[smhdw]$/, 'Use a duration such as 7d or 12h').default('7d'),
  SIGNUP_OTP_PREVIEW: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  MSG91_AUTH_KEY: optional(z.string().trim().min(1)),
  MSG91_SIGNUP_TEMPLATE_ID: optional(z.string().trim().min(1)),
  CLIENT_URL: origin.default('http://localhost:5173'),
  COOKIE_DOMAIN: optional(z.string().trim().regex(/^\.?[a-zA-Z0-9.-]+$/)),
  CSRF_COOKIE_NAME: z.string().regex(/^[\w-]+$/).refine((name) => name !== AUTH_COOKIE_NAME, 'Cookie names must differ').default(DEFAULT_CSRF_COOKIE_NAME),
  RETURN_WINDOW_DAYS: z.coerce.number().int().positive().default(7),
  CLOUDINARY_CLEANUP_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  SEED_ADMIN_EMAIL: optional(z.email()),
  SEED_ADMIN_PHONE: optional(phoneNumber),
  SEED_ADMIN_PASSWORD: optional(z.string().min(12).refine((value) => Buffer.byteLength(value) <= 72, 'Password must fit within 72 UTF-8 bytes')),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  SHIPPING_FLAT_RATE: z.coerce.number().nonnegative().default(99),
  FREE_SHIPPING_THRESHOLD: z.coerce.number().nonnegative().default(1999),
}).superRefine((env, context) => {
  if (env.NODE_ENV === 'production' && env.SIGNUP_OTP_PREVIEW) {
    context.addIssue({ code: 'custom', path: ['SIGNUP_OTP_PREVIEW'], message: 'OTP preview is only available in development and tests' });
  }
  if (env.NODE_ENV === 'production' && !env.CLIENT_URL.startsWith('https://')) {
    context.addIssue({ code: 'custom', path: ['CLIENT_URL'], message: 'Production requires an HTTPS storefront origin' });
  }
});

export function getEnv(input = process.env) {
  const result = envSchema.safeParse(input);
  if (!result.success) {
    const messages = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    throw new Error(`Invalid environment: ${messages}`);
  }
  return result.data;
}
