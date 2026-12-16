import { Category } from '../models/Category.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { getCloudinary, PRODUCT_FOLDER, PRODUCT_UPLOAD_TAG } from '../config/cloudinary.js';

export async function cleanupOrphanedProductImages(env) {
  if (env.DEMO_MODE || !env.CLOUDINARY_CLEANUP_ENABLED) return 0;
  const cloudinary = getCloudinary(env);
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const prefix = PRODUCT_FOLDER + '/';
  let nextCursor;
  let removed = 0;
  do {
    const result = await cloudinary.api.resources({
      resource_type: 'image', type: 'upload', prefix, tags: true, max_results: 100,
      ...(nextCursor ? { next_cursor: nextCursor } : {}),
    });
    for (const resource of result.resources) {
      const id = resource.public_id;
      if (!id?.startsWith(prefix) || !resource.tags?.includes(PRODUCT_UPLOAD_TAG)) continue;
      if (!(Date.parse(resource.created_at) < cutoff)) continue;
      const url = new RegExp('/' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:[.?#]|$)');
      // Historical orders can still display a photo after a catalog edit.
      const references = await Promise.all([
        Product.exists({ $or: [{ 'images.publicId': id }, { 'images.url': url }] }),
        Category.exists({ $or: [{ 'banner.publicId': id }, { 'image.publicId': id }, { 'banner.url': url }, { 'image.url': url }] }),
        Order.exists({ 'items.image': url }),
      ]);
      if (references.some(Boolean)) continue;
      const deletion = await cloudinary.api.delete_resources([id], { resource_type: 'image', type: 'upload', invalidate: true });
      if (deletion.deleted?.[id] === 'deleted') removed++;
    }
    nextCursor = result.next_cursor;
  } while (nextCursor);
  return removed;
}
