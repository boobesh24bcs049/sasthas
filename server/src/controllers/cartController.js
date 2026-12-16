import { Cart } from '../models/Cart.js';
import { couponBreakdown } from '../services/pricingService.js';
import { cartSnapshot, loadCartProducts } from '../services/cartAvailability.js';
import { MAX_CART_LINES, MAX_CART_QUANTITY } from '../config/constants.js';
import { success } from '../utils/apiResponse.js';

const cartError = (message, statusCode = 422) => Object.assign(new Error(message), { statusCode });
const findCart = async (id) => await Cart.findOne({ user: id }) || new Cart({ user: id, items: [] });
const incomingEntry = ({ productId, variantId, qty }) => ({ product: productId, variantId, qty });

export async function serializeCart(cart, products = null) {
  return cartSnapshot(cart.items, products ?? await loadCartProducts(cart.items));
}

function applySnapshot(cart, snapshot) {
  if (!snapshot.changes.removed && !snapshot.changes.reduced) return false;
  const quantities = new Map(snapshot.items.map((item) => [item.id, item.qty]));
  cart.items = cart.items.filter((item) => quantities.has(String(item._id)));
  for (const item of cart.items) item.qty = quantities.get(String(item._id));
  return true;
}

function addLine(cart, product, variant, qty) {
  const existing = cart.items.find((entry) => entry.product.equals(product._id) && entry.variantId.equals(variant._id));
  if (existing) {
    existing.qty += qty;
  } else {
    cart.items.push({ product: product._id, variantId: variant._id, sku: variant.sku, size: variant.size, color: variant.color, qty });
  }
}

export async function previewGuestCart(req, res) {
  const { items } = req.validatedQuery;
  const snapshot = cartSnapshot(items, await loadCartProducts(items));
  return success(res, { data: { ...snapshot, demoMode: req.app.locals.demoMode }, message: 'Availability checked' });
}

export async function getCart(req, res) {
  res.set('Cache-Control', 'no-store');
  const cart = await findCart(req.user.id);
  const snapshot = await serializeCart(cart);
  if (applySnapshot(cart, snapshot)) await cart.save();
  return success(res, { data: { ...snapshot, demoMode: req.app.locals.demoMode }, message: 'Cart retrieved' });
}

export async function addCartItem(req, res) {
  const cart = await findCart(req.user.id);
  const entry = incomingEntry(req.body);
  const products = await loadCartProducts([...cart.items, entry]);
  const snapshot = await serializeCart(cart, products);
  applySnapshot(cart, snapshot);
  const product = products.get(entry.product.toLowerCase());
  const variant = product?.variants.id(entry.variantId);
  if (!variant?.isActive || !variant.stock) throw cartError('This size is no longer available.');
  const existing = cart.items.find((item) => item.product.equals(product._id) && item.variantId.equals(variant._id));
  const available = Math.min(variant.stock, MAX_CART_QUANTITY);
  if ((existing?.qty || 0) + entry.qty > available) throw cartError('Your bag already has the maximum available quantity for this size.');
  if (!existing && cart.items.length >= MAX_CART_LINES) throw cartError('Your bag has reached its item limit.');
  addLine(cart, product, variant, entry.qty);
  await cart.save();
  const updated = await serializeCart(cart, products);
  return success(res, { status: 201, data: { ...updated, changes: snapshot.changes }, message: 'Added to cart' });
}

export async function updateCartItem(req, res) {
  const cart = await findCart(req.user.id);
  const item = cart.items.id(req.params.itemId);
  if (!item) throw cartError('Cart item not found', 404);
  const products = await loadCartProducts(cart.items);
  const variant = products.get(String(item.product))?.variants.id(item.variantId);
  if (!variant?.isActive || req.body.qty > variant.stock) throw cartError('This quantity is no longer available.');
  item.qty = req.body.qty;
  const snapshot = await serializeCart(cart, products);
  applySnapshot(cart, snapshot);
  await cart.save();
  return success(res, { data: snapshot, message: 'Cart updated' });
}

export async function removeCartItem(req, res) {
  const cart = await findCart(req.user.id);
  const item = cart.items.id(req.params.itemId);
  if (item) item.deleteOne();
  const snapshot = await serializeCart(cart);
  const adjusted = applySnapshot(cart, snapshot);
  if (item || adjusted) await cart.save();
  return success(res, { data: snapshot, message: 'Item removed' });
}

export async function mergeCart(req, res) {
  const cart = await findCart(req.user.id);
  const incoming = req.body.items.map(incomingEntry);
  const products = await loadCartProducts([...cart.items, ...incoming]);
  const snapshot = await serializeCart(cart, products);
  applySnapshot(cart, snapshot);
  const { changes } = snapshot;
  for (const entry of incoming) {
    const product = products.get(entry.product.toLowerCase());
    const variant = product?.variants.id(entry.variantId);
    if (!variant?.isActive || !variant.stock) { changes.removed += 1; continue; }
    const existing = cart.items.find((item) => item.product.equals(product._id) && item.variantId.equals(variant._id));
    if (!existing && cart.items.length >= MAX_CART_LINES) { changes.removed += 1; continue; }
    const qty = Math.min(entry.qty, Math.max(0, Math.min(variant.stock, MAX_CART_QUANTITY) - (existing?.qty || 0)));
    if (qty < entry.qty) changes.reduced += 1;
    if (qty > 0) addLine(cart, product, variant, qty);
  }
  if (cart.isModified('items')) await cart.save();
  const updated = await serializeCart(cart, products);
  return success(res, { data: { ...updated, changes, demoMode: req.app.locals.demoMode }, message: 'Guest cart merged' });
}

export async function previewCoupon(req, res) {
  const cart = await findCart(req.user.id);
  const { items, subtotal } = await serializeCart(cart);
  const coupon = items.length
    ? await couponBreakdown(req.body.code, subtotal)
    : { valid: false, discount: 0, message: 'Add an available item to your bag first.' };
  return success(res, { data: { subtotal, ...coupon }, message: 'Coupon checked' });
}
