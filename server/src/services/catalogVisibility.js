import mongoose from 'mongoose';
import { Category } from '../models/Category.js';

export function visibleCollections(activeCollections, category) {
  const targetId = mongoose.isObjectIdOrHexString(category) ? category.toLowerCase() : null;
  const children = new Map();
  for (const collection of activeCollections) {
    const key = String(collection.parent || '');
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(collection);
  }
  // Only traverse from active roots. Orphans and cycles stay hidden even when
  // requested directly, and parents are processed before their children.
  const selected = new Set();
  const queue = [...(children.get('') || [])];
  for (const collection of queue) {
    const id = String(collection._id);
    const matches = targetId ? id === targetId : collection.slug === category;
    if (!category || matches || selected.has(String(collection.parent))) selected.add(id);
    queue.push(...(children.get(id) || []));
  }
  return activeCollections.filter((collection) => selected.has(String(collection._id)));
}

export function activeProductFilter(matching) {
  return { isActive: true, category: mongoose.trusted({ $in: matching.map((entry) => entry._id) }) };
}

export async function storefrontProductFilter(category, session = null) {
  const active = await Category.find({ isActive: true }).select('_id parent slug').session(session).lean();
  return activeProductFilter(visibleCollections(active, category));
}

export function imageForColor(product, color) {
  const key = color?.trim().toLowerCase();
  const defaultKey = (product.defaultColor || product.variants.find((variant) => variant.isActive)?.color)?.trim().toLowerCase();
  return product.images?.find((image) => (
    (image.color?.trim().toLowerCase() || defaultKey) === key
  ))?.url;
}
