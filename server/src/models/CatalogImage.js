import mongoose from 'mongoose';

// Uploads are capped at 5 MB. Products and order snapshots reference the URL only.
const imageSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  contentType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
  bytes: { type: Buffer, required: true },
}, { timestamps: true });

export const CatalogImage = mongoose.model('CatalogImage', imageSchema);
