import mongoose from 'mongoose';

const variantSchema = new mongoose.Schema({
  sku: { type: String, required: true, unique: true, trim: true, uppercase: true },
  size: { type: String, required: true, trim: true },
  color: { type: String, required: true, trim: true },
  customization: { type: String, trim: true, maxlength: 200 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  isActive: { type: Boolean, default: true },
}, { _id: true });

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 200 },
  slug: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  price: { type: Number, required: true, min: 0 },
  salePrice: { type: Number, min: 0 },
  defaultColor: { type: String, trim: true, maxlength: 50 },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', index: true },
  images: [{ url: String, publicId: String, alt: String, color: { type: String, trim: true, maxlength: 50 } }],
  variants: [variantSchema],
  totalStock: { type: Number, default: 0, min: 0 },
  modelUrl: { type: String, trim: true },
  ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
  ratingCount: { type: Number, default: 0, min: 0 },
  isFeatured: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

productSchema.index({ name: 'text', description: 'text' });
productSchema.index({ isActive: 1, category: 1, createdAt: -1, _id: -1 });
productSchema.pre('validate', function computeTotalStock() {
  this.totalStock = this.variants.filter((variant) => variant.isActive).reduce((sum, variant) => sum + variant.stock, 0);
});

export const Product = mongoose.model('Product', productSchema);
