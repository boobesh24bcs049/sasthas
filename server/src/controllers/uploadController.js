import { createHash, randomUUID } from 'node:crypto';
import { CatalogImage, CatalogModel } from '../models/CatalogImage.js';
import { getCloudinary, PRODUCT_FOLDER, PRODUCT_UPLOAD_TAG } from '../config/cloudinary.js';
import { failure, success } from '../utils/apiResponse.js';

function uploadBuffer(cloudinary, buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => error ? reject(error) : resolve(result));
    stream.end(buffer);
  });
}

export function serveCatalogFile(collection) {
  return async (req, res) => {
    const { id } = req.params;
    // The validated id is the content digest. Revalidation and HEAD need
    // metadata only, even for large images and models.
    res.set('ETag', '"' + id + '"');
    const fresh = req.fresh;
    const metadataOnly = fresh || req.method === 'HEAD';
    const file = metadataOnly
      ? (await collection.aggregate([
        { $match: { _id: id } },
        { $project: { contentType: 1, size: { $binarySize: '$bytes' } } },
      ]))[0]
      : await collection.findById(id);
    if (!file) {
      res.removeHeader('ETag');
      return failure(res, { status: 404, message: 'File not found' });
    }
    res.set({
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    if (fresh) return res.status(304).end();
    res.set('Content-Type', file.contentType);
    if (metadataOnly) return res.set('Content-Length', String(file.size)).end();
    return res.send(file.bytes);
  };
}

export function createUploadController(env) {
  return async (req, res) => {
    const isModel = req.asset.kind === 'model';
    const resourceType = isModel ? 'raw' : 'image';
    if (env.DEMO_MODE) {
      const bytes = req.file.buffer;
      const id = createHash('sha256').update(bytes).digest('hex');
      const collection = isModel ? CatalogModel : CatalogImage;
      await collection.updateOne({ _id: id }, {
        $setOnInsert: { bytes, contentType: req.asset.mimeType },
      }, { upsert: true, runValidators: true });
      return success(res, {
        status: 201, message: isModel ? 'Model saved' : 'Photo saved',
        data: { url: (isModel ? '/api/models/' : '/api/images/') + id, publicId: 'mongo/' + id, resourceType },
      });
    }
    const cloudinary = getCloudinary(env);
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
