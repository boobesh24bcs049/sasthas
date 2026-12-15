import multer from 'multer';
import { detectFileSignature } from '../utils/fileSignature.js';

const MAX_MODEL_SIZE = 10 * 1024 * 1024;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_MODEL_SIZE, files: 1 } });

export const uploadSingleAsset = upload.single('file');

export function validateUploadedAsset(req, res, next) {
  if (!req.file) return res.status(422).json({ success: false, data: null, message: 'A file is required' });
  const detected = detectFileSignature(req.file.buffer);
  if (!detected) return res.status(422).json({ success: false, data: null, message: 'Unsupported or invalid file signature' });
  if (detected.kind === 'image' && req.file.size > MAX_IMAGE_SIZE) return res.status(422).json({ success: false, data: null, message: 'Image files must be 5 MB or smaller' });
  req.asset = detected;
  return next();
}
