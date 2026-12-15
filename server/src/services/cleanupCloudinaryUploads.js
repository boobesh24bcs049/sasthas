import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { getCloudinary } from '../config/cloudinary.js';

const apiCall = (cloudinary, method, args, options) => new Promise((resolve, reject) => {
  cloudinary.api[method](...args, (error, result) => error ? reject(error) : resolve(result), options);
});

export async function cleanupOrphanedProductImages(env) {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) return 0;
  const cloudinary = getCloudinary(env);
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  let nextCursor;
  let removed = 0;
  do {
    const result = await apiCall(cloudinary, 'resources', [], { resource_type: 'image', type: 'upload', prefix: 'sasthas/products', max_results: 100, ...(nextCursor ? { next_cursor: nextCursor } : {}) });
    for (const resource of result.resources || []) {
      if (new Date(resource.created_at).getTime() >= cutoff) continue;
      const [productReference, categoryReference] = await Promise.all([
        Product.exists({ 'images.publicId': resource.public_id }),
        Category.exists({ $or: [{ 'banner.publicId': resource.public_id }, { 'image.publicId': resource.public_id }] }),
      ]);
      if (!productReference && !categoryReference) {
        await apiCall(cloudinary, 'delete_resources', [[resource.public_id]], { resource_type: 'image', type: 'upload', invalidate: true });
        removed += 1;
      }
    }
    nextCursor = result.next_cursor;
  } while (nextCursor);
  return removed;
}
