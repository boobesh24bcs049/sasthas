import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { imageForColor, storefrontProductFilter } from './catalogVisibility.js';
import { MAX_CART_QUANTITY } from '../config/constants.js';

export async function loadCartProducts(entries, session = null) {
  if (!entries.length) return new Map();
  const ids = [...new Set(entries.map((entry) => String(entry.product)))];
  const products = await Product.find({
    _id: mongoose.trusted({ $in: ids }),
    ...await storefrontProductFilter(undefined, session),
  }).session(session).select('name slug price salePrice images defaultColor variants');
  return new Map(products.map((product) => [String(product._id), product]));
}

export function cartSnapshot(entries, products) {
  const items = [];
  const changes = { removed: 0, reduced: 0 };
  let subtotalInPaise = 0;
  for (const entry of entries) {
    const productId = String(entry.product);
    const variantId = String(entry.variantId);
    const product = products.get(productId);
    const variant = product?.variants.id(variantId);
    const stock = variant?.isActive ? Math.max(0, Math.min(variant.stock, MAX_CART_QUANTITY)) : 0;
    if (!stock) {
      changes.removed += 1;
      continue;
    }
    const qty = Math.min(entry.qty, stock);
    if (qty < entry.qty) changes.reduced += 1;
    const price = product.salePrice ?? product.price;
    const lineInPaise = Math.round(price * 100) * qty;
    subtotalInPaise += lineInPaise;
    items.push({
      id: entry._id ? String(entry._id) : `local-${productId}-${variantId}`,
      product: { id: productId, name: product.name, slug: product.slug, price, image: imageForColor(product, variant.color) },
      variant: { id: variantId, sku: variant.sku, size: variant.size, color: variant.color, stock },
      qty,
      lineTotal: lineInPaise / 100,
    });
  }
  return { items, subtotal: subtotalInPaise / 100, changes };
}
