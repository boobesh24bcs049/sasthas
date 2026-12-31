import { Cart } from '../models/Cart.js';
import { cartSnapshot, loadCartProducts } from './cartAvailability.js';
import { couponBreakdown, shippingFor } from './pricingService.js';
import { getShippingSettings } from './shippingSettings.js';

export async function checkedCart(entries, session = null) {
  const snapshot = cartSnapshot(entries, await loadCartProducts(entries, session));
  if (snapshot.changes.removed || snapshot.changes.reduced) {
    throw Object.assign(new Error('Availability changed. Return to your bag and review the updated items.'), { statusCode: 409 });
  }
  return snapshot;
}

export async function quoteOrder(user, couponCode, env, session = null) {
  const cart = await Cart.findOne({ user }).session(session);
  if (!cart?.items.length) throw Object.assign(new Error('Your cart is empty'), { statusCode: 422 });
  const { items, subtotal } = await checkedCart(cart.items, session);
  const coupon = couponCode ? await couponBreakdown(couponCode, subtotal, session) : { discount: 0 };
  if (couponCode && !coupon.valid) throw Object.assign(new Error(coupon.message), { statusCode: 422 });
  const balance = Math.round((subtotal - coupon.discount) * 100) / 100;
  const shipping = shippingFor(balance, await getShippingSettings(env, session));
  const total = Math.round((balance + shipping) * 100) / 100;
  return {
    items: items.map(({ product, variant, qty }) => ({
      product: product.id, variantId: variant.id, sku: variant.sku, size: variant.size, color: variant.color,
      name: product.name, price: product.price, image: product.image, qty,
    })),
    subtotal, discount: coupon.discount, couponCode: coupon.code, shipping, total,
  };
}
