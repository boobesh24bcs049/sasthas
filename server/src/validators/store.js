import { z } from 'zod';
import { normalizePhone } from '../utils/phone.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const qty = z.number().int().min(1).max(20);
export const addCartSchema = z.object({ productId: objectId, variantId: objectId, qty: qty.default(1) });
export const updateCartSchema = z.object({ qty });
export const mergeCartSchema = z.object({ items: z.array(addCartSchema).max(50) });
export const couponPreviewSchema = z.object({ code: z.string().trim().min(2).max(32) });
export const productIdParams = z.object({ id: objectId });
export const cartItemParams = z.object({ itemId: objectId });
const profilePhone = z.string().trim().min(7).max(25).regex(/^\+?[\d\s().-]+$/, 'Enter a valid phone number').transform(normalizePhone).refine((value) => value.length >= 7 && value.length <= 15, 'Enter a valid phone number');
export const profileSchema = z.object({ name: z.string().trim().min(2).max(100).optional(), phone: z.union([profilePhone, z.literal('')]).optional() });
export const addressSchema = z.object({ label: z.string().trim().min(1).max(50), fullName: z.string().trim().min(2).max(120), phone: z.string().trim().min(7).max(20), line1: z.string().trim().min(3).max(200), line2: z.string().trim().max(200).optional(), city: z.string().trim().min(2).max(80), state: z.string().trim().min(2).max(80), pincode: z.string().regex(/^\d{6}$/, 'Enter a 6-digit PIN code'), isDefault: z.boolean().default(false) });
export const reviewSchema = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().min(2).max(2000) });
