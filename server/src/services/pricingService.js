import { Coupon } from '../models/Coupon.js';

export async function couponBreakdown(code, subtotal) {
  const coupon = await Coupon.findOne({ code: code.toUpperCase() });
  if (!coupon || !coupon.isActive || (coupon.expiresAt && coupon.expiresAt <= new Date()) || (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) || subtotal < coupon.minOrderAmount) return { valid: false, discount: 0, message: 'Coupon is not available for this cart' };
  const raw = coupon.type === 'percent' ? subtotal * (coupon.value / 100) : coupon.value;
  const discount = Math.min(raw, coupon.maxDiscount ?? Infinity, subtotal);
  return { valid: true, code: coupon.code, discount: Math.round(discount * 100) / 100, message: 'Coupon applied' };
}

export function shippingFor(subtotal, env) { return subtotal >= env.FREE_SHIPPING_THRESHOLD ? 0 : env.SHIPPING_FLAT_RATE; }
