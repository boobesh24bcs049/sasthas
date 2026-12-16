import mongoose from 'mongoose';
import { Category } from '../models/Category.js';

export function visibleCollections(activeCollections) {
  const children = new Map();
  for (const collection of activeCollections) {
    const key = String(collection.parent || '');
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(collection);
  }
  const visible = new Set();
  const queue = [...(children.get('') || [])];
  for (const collection of queue) {
    const id = String(collection._id);
    if (visible.has(id)) continue;
    visible.add(id);
    queue.push(...(children.get(id) || []));
  }
  return activeCollections.filter((collection) => visible.has(String(collection._id)));
}

export async function storefrontProductFilter(category, session = null) {
  const visible = visibleCollections(await Category.find({ isActive: true }).select('_id parent slug').session(session).lean());
  let matching = visible;
  if (category) {
    const root = mongoose.isObjectIdOrHexString(category)
      ? visible.find((entry) => String(entry._id) === category.toLowerCase())
      : visible.find((entry) => entry.slug === category);
    const descendants = new Set(root ? [String(root._id)] : []);
    for (const id of descendants) {
      for (const entry of visible) {
        if (String(entry.parent) === id) descendants.add(String(entry._id));
      }
    }
    matching = visible.filter((entry) => descendants.has(String(entry._id)));
  }
  return { isActive: true, category: mongoose.trusted({ $in: matching.map((entry) => entry._id) }) };
}

export function imageForColor(product, color) {
  const key = color?.trim().toLowerCase();
  const defaultKey = (product.defaultColor || product.variants.find((variant) => variant.isActive)?.color)?.trim().toLowerCase();
  return product.images?.find((image) => (
    (image.color?.trim().toLowerCase() || defaultKey) === key
  ))?.url;
}
