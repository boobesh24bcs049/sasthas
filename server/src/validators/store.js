import { z } from 'zod';
import { normalizePhone } from '../utils/phone.js';
import { MAX_CART_LINES, MAX_CART_QUANTITY } from '../config/constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const qty = z.number().int().min(1).max(MAX_CART_QUANTITY);
export const addCartSchema = z.object({ productId: objectId, variantId: objectId, qty: qty.default(1) });
export const updateCartSchema = z.object({ qty });
export const mergeCartSchema = z.object({ items: z.array(addCartSchema).max(MAX_CART_LINES) });
export const cartAvailabilityQuery = z.object({
  line: z.preprocess((value) => Array.isArray(value) ? value : value === undefined ? [] : [value],
    z.array(z.string().regex(/^[a-f\d]{24}:[a-f\d]{24}:\d{1,2}$/i)
      .refine((entry) => qty.safeParse(Number(entry.split(':')[2])).success)).max(MAX_CART_LINES)),
}).transform(({ line }) => ({
  items: line.map((entry) => {
    const [product, variantId, qty] = entry.toLowerCase().split(':');
    return { product, variantId, qty: Number(qty) };
  }),
}));
export const couponPreviewSchema = z.object({ code: z.string().trim().min(2).max(32) });
export const productIdParams = z.object({ id: objectId });
export const cartItemParams = z.object({ itemId: objectId });
const profilePhone = z.string().trim().min(7).max(25).regex(/^\+?[\d\s().-]+$/, 'Enter a valid phone number').transform(normalizePhone).refine((value) => value.length >= 7 && value.length <= 15, 'Enter a valid phone number');
export const profileSchema = z.object({ name: z.string().trim().min(2).max(100).optional(), phone: z.union([profilePhone, z.literal('')]).optional() });
export const addressSchema = z.object({
  label: z.string().trim().min(1).max(50),
  fullName: z.string().trim().min(2).max(120),
  phone: z.union([z.string().trim().min(7).max(20), z.literal('')]).optional(),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().regex(/^\d{6}$/, 'Enter a 6-digit PIN code'),
  isDefault: z.boolean().default(false),
});
export const reviewSchema = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().min(2).max(2000) });
