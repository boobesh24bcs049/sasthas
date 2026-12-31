import { z } from 'zod';
import { ORDER_STATUSES } from '../config/constants.js';

const couponFields = z.object({
  code: z.string().trim().regex(/^[A-Za-z0-9]{4,20}$/, 'Use 4–20 letters or digits').transform((value) => value.toUpperCase()),
  type: z.enum(['percent', 'flat']),
  value: z.number().finite().positive(),
  minOrderAmount: z.number().finite().nonnegative().optional(),
  maxDiscount: z.number().finite().positive().nullable().optional(),
  usageLimit: z.number().int().min(1).nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  isActive: z.boolean().optional(),
});
const couponRules = (value) => (value.type !== 'percent' || (value.value >= 1 && value.value <= 90))
  && (!value.expiresAt || new Date(value.expiresAt).getTime() >= Date.now());
export const couponSchema = couponFields.refine(couponRules, { path: ['value'], message: 'Percent must be 1–90 and expiry cannot be in the past' });

export const updateCouponSchema = couponFields.partial().refine((value) => (!value.type || value.type !== 'percent' || value.value === undefined || value.value <= 90)
  && (!value.expiresAt || new Date(value.expiresAt).getTime() >= Date.now()), { path: ['value'], message: 'Percent must be 1–90 and expiry cannot be in the past' });
export const orderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
  carrier: z.string().trim().min(2).max(100).optional(),
  trackingNumber: z.string().trim().min(2).max(100).optional(),
}).refine((value) => value.status !== 'shipped' || (value.carrier && value.trackingNumber), { path: ['trackingNumber'], message: 'Courier and tracking number are required when shipping an order' });
export const returnDecisionSchema = z.object({ decision: z.enum(['approve', 'reject']), note: z.string().trim().min(1).max(500), restockItems: z.boolean().default(false) });
const shippingAmount = z.number().finite().nonnegative().max(Number.MAX_SAFE_INTEGER / 100)
  .multipleOf(0.01, 'Enter an amount with up to two decimal places');
export const shippingSettingsSchema = z.object({ flatRate: shippingAmount, freeShippingThreshold: shippingAmount });
export const restockSchema = z.object({ variantId: z.string().regex(/^[a-f\d]{24}$/i), delta: z.number().int().positive().max(100000) });
export const adminListQuerySchema = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), search: z.string().trim().max(100).optional(), status: z.string().trim().max(40).optional() });
