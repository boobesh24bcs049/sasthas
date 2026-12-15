import { getCloudinary } from '../config/cloudinary.js';
import { success } from '../utils/apiResponse.js';

function uploadBuffer(cloudinary, buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => error ? reject(error) : resolve(result));
    stream.end(buffer);
  });
}

export function createUploadController(env) {
  return async (req, res) => {
    const cloudinary = getCloudinary(env);
    const resourceType = req.asset.kind === 'model' ? 'raw' : 'image';
    const result = await uploadBuffer(cloudinary, req.file.buffer, { folder: 'sasthas/products', resource_type: resourceType, use_filename: false, unique_filename: true });
    const url = req.asset.kind === 'image'
      ? cloudinary.url(result.public_id, { secure: true, fetch_format: 'auto', quality: 'auto' })
      : result.secure_url;
    return success(res, { status: 201, data: { url, publicId: result.public_id, resourceType }, message: 'Asset uploaded' });
  };
}
