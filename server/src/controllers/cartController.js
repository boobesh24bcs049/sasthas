import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { couponBreakdown } from '../services/pricingService.js';
import { success } from '../utils/apiResponse.js';

async function verifiedVariant(productId, variantId) {
  const product = await Product.findOne({ _id: productId, isActive: true });
  const variant = product?.variants.id(variantId);
  if (!product || !variant || !variant.isActive) { const error = new Error('This product variant is unavailable'); error.statusCode = 422; throw error; }
  return { product, variant };
}
function imageForColor(product, color) { const key = (color || '').toLowerCase(); return product.images?.find((image) => image.color?.toLowerCase() === key)?.url; }
async function userCart(userId) { return (await Cart.findOne({ user: userId })) || new Cart({ user: userId, items: [] }); }
export async function serializeCart(cart) {
  await cart.populate('items.product', 'name slug price salePrice images variants isActive');
  const items = cart.items.flatMap((item) => {
    const product = item.product;
    const variant = product?.variants?.id(item.variantId);
    if (!product || !product.isActive || !variant || !variant.isActive) return [];
    const price = product.salePrice ?? product.price;
    return [{ id: String(item._id), product: { id: String(product._id), name: product.name, slug: product.slug, image: imageForColor(product, variant.color), price }, variant: { id: String(variant._id), sku: variant.sku, size: variant.size, color: variant.color, stock: variant.stock }, qty: item.qty, lineTotal: price * item.qty }];
  });
  return { items, subtotal: items.reduce((total, item) => total + item.lineTotal, 0) };
}
export async function getCart(req, res) { const cart = await userCart(req.user.id); return success(res, { data: await serializeCart(cart), message: 'Cart retrieved' }); }
export async function addCartItem(req, res) { const cart = await userCart(req.user.id); const { product, variant } = await verifiedVariant(req.body.productId, req.body.variantId); const existing = cart.items.find((item) => String(item.product) === String(product._id) && String(item.variantId) === String(variant._id)); if (existing) existing.qty = Math.min(existing.qty + req.body.qty, variant.stock); else cart.items.push({ product: product._id, variantId: variant._id, sku: variant.sku, size: variant.size, color: variant.color, qty: Math.min(req.body.qty, variant.stock) }); await cart.save(); return success(res, { status: 201, data: await serializeCart(cart), message: 'Added to cart' }); }
export async function updateCartItem(req, res) { const cart = await userCart(req.user.id); const item = cart.items.id(req.params.itemId); if (!item) return res.status(404).json({ success: false, data: null, message: 'Cart item not found' }); const { variant } = await verifiedVariant(item.product, item.variantId); if (req.body.qty > variant.stock) return res.status(422).json({ success: false, data: null, message: 'Requested quantity is unavailable' }); item.qty = req.body.qty; await cart.save(); return success(res, { data: await serializeCart(cart), message: 'Cart updated' }); }
export async function removeCartItem(req, res) { const cart = await userCart(req.user.id); const item = cart.items.id(req.params.itemId); if (!item) return res.status(404).json({ success: false, data: null, message: 'Cart item not found' }); item.deleteOne(); await cart.save(); return success(res, { data: await serializeCart(cart), message: 'Item removed' }); }
export async function mergeCart(req, res) { const cart = await userCart(req.user.id); for (const item of req.body.items) { const { product, variant } = await verifiedVariant(item.productId, item.variantId); const current = cart.items.find((entry) => String(entry.product) === String(product._id) && String(entry.variantId) === String(variant._id)); if (current) current.qty = Math.min(current.qty + item.qty, variant.stock); else cart.items.push({ product: product._id, variantId: variant._id, sku: variant.sku, size: variant.size, color: variant.color, qty: Math.min(item.qty, variant.stock) }); } await cart.save(); return success(res, { data: await serializeCart(cart), message: 'Guest cart merged' }); }
export async function previewCoupon(req, res) { const cart = await userCart(req.user.id); const { subtotal } = await serializeCart(cart); return success(res, { data: { subtotal, ...(await couponBreakdown(req.body.code, subtotal)) }, message: 'Coupon checked' }); }
