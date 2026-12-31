import { Coupon } from '../models/Coupon.js';

const isAvailable = (coupon) => coupon && coupon.isActive
  && (!coupon.expiresAt || coupon.expiresAt > new Date())
  && (coupon.usageLimit == null || coupon.usedCount < coupon.usageLimit);

export async function getFeaturedOffer() {
  const coupon = await Coupon.findOne({ code: 'WELCOME10' });
  return isAvailable(coupon) ? {
    code: coupon.code, type: coupon.type, value: coupon.value,
    minOrderAmount: coupon.minOrderAmount, maxDiscount: coupon.maxDiscount,
  } : null;
}

export async function couponBreakdown(code, subtotal, session = null) {
  const coupon = await Coupon.findOne({ code: code.toUpperCase() }).session(session);
  if (!isAvailable(coupon) || subtotal < coupon.minOrderAmount) return { valid: false, discount: 0, message: 'Coupon is not available for this cart' };
  const raw = coupon.type === 'percent' ? subtotal * (coupon.value / 100) : coupon.value;
  const discount = Math.min(raw, coupon.maxDiscount ?? Infinity, subtotal);
  return { valid: true, code: coupon.code, discount: Math.round(discount * 100) / 100, message: 'Coupon applied' };
}

export function shippingFor(subtotal, { flatRate, freeShippingThreshold }) {
  return subtotal >= freeShippingThreshold ? 0 : flatRate;
}
