import { createHash, randomUUID } from 'node:crypto';
import { CatalogImage } from '../models/CatalogImage.js';
import { getCloudinary, PRODUCT_FOLDER, PRODUCT_UPLOAD_TAG } from '../config/cloudinary.js';
import { failure, success } from '../utils/apiResponse.js';

function uploadBuffer(cloudinary, buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => error ? reject(error) : resolve(result));
    stream.end(buffer);
  });
}

export async function getCatalogImage(req, res) {
  const image = await CatalogImage.findById(req.params.id);
  if (!image) return failure(res, { status: 404, message: 'Photo not found' });
  res.set({
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'Content-Type': image.contentType,
    ETag: '"' + image.id + '"',
  });
  return res.send(image.bytes);
}

export function createUploadController(env) {
  return async (req, res) => {
    if (env.DEMO_MODE && req.asset.kind === 'image') {
      const bytes = req.file.buffer;
      const id = createHash('sha256').update(bytes).digest('hex');
      await CatalogImage.updateOne({ _id: id }, {
        $setOnInsert: { bytes, contentType: req.asset.mimeType },
      }, { upsert: true, runValidators: true });
      return success(res, {
        status: 201, message: 'Photo saved',
        data: { url: '/api/images/' + id, publicId: 'mongo/' + id, resourceType: 'image' },
      });
    }
    const cloudinary = getCloudinary(env);
    const resourceType = req.asset.kind === 'model' ? 'raw' : 'image';
    let result;
    try {
      result = await uploadBuffer(cloudinary, req.file.buffer, {
        folder: PRODUCT_FOLDER, tags: [PRODUCT_UPLOAD_TAG], resource_type: resourceType, overwrite: false,
        ...(resourceType === 'raw' ? { public_id: randomUUID() + '.glb' } : { unique_filename: true }),
      });
    } catch {
      return failure(res, { status: 502, message: 'The media service could not store this file. Please try again.' });
    }
    const url = req.asset.kind === 'image'
      ? cloudinary.url(result.public_id, { secure: true, version: result.version, fetch_format: 'auto', quality: 'auto' })
      : result.secure_url;
    return success(res, { status: 201, data: { url, publicId: result.public_id, resourceType }, message: 'Asset uploaded' });
  };
}
