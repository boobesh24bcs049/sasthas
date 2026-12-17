import mongoose from 'mongoose';

function fileSchema(contentTypes) {
  return new mongoose.Schema({
    _id: { type: String, required: true },
    contentType: { type: String, enum: contentTypes, required: true },
    bytes: { type: Buffer, required: true },
  }, { timestamps: true });
}

export const CatalogImage = mongoose.model('CatalogImage', fileSchema(['image/jpeg', 'image/png', 'image/webp']));
export const CatalogModel = mongoose.model('CatalogModel', fileSchema(['model/gltf-binary']));
