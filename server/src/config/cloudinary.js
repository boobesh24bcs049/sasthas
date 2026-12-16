import { v2 as cloudinary } from 'cloudinary';

export const PRODUCT_FOLDER = 'sasthas/products';
export const PRODUCT_UPLOAD_TAG = 'sasthas-catalog-upload';

export function getCloudinary(env) {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    const error = new Error('Cloudinary is not configured');
    error.statusCode = 503;
    throw error;
  }
  cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });
  return cloudinary;
}
