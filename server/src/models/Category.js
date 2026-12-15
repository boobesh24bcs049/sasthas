import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
  image: { url: String, publicId: String },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  banner: { url: String, publicId: String, alt: String },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
  defaultSizeTemplate: { label: { type: String, trim: true, maxlength: 80 }, sizes: [{ type: String, trim: true, maxlength: 40 }] },
  displayOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

export const Category = mongoose.model('Category', categorySchema);
