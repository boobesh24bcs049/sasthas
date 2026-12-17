import mongoose from 'mongoose';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { Review } from '../models/Review.js';
import { Order } from '../models/Order.js';
import { success } from '../utils/apiResponse.js';
import { toSlug } from '../utils/slug.js';
import { LOW_STOCK_THRESHOLD } from '../config/constants.js';
import { storefrontProductFilter } from '../services/catalogVisibility.js';
import { findStorefrontProducts, productSort } from '../services/catalogProducts.js';

function adminProductFilter(query) {
  const filter = {};
  // `search` has already passed the strict query validator. Mark this one
  // server-created MongoDB operator as trusted so global sanitizeFilter still
  // protects every client-controlled filter.
  if (query.search) filter.$text = mongoose.trusted({ $search: query.search });
  if (query.minPrice !== undefined || query.maxPrice !== undefined) filter.price = mongoose.trusted({ ...(query.minPrice !== undefined ? { $gte: query.minPrice } : {}), ...(query.maxPrice !== undefined ? { $lte: query.maxPrice } : {}) });
  if (query.inStock) filter.totalStock = mongoose.trusted({ $gt: 0 });
  if (query.active !== undefined) filter.isActive = query.active;
  return filter;
}

async function resolveCategoryFilter(filter, category) {
  if (!category) return filter;
  const found = await Category.findOne(mongoose.isObjectIdOrHexString(category) ? { _id: category } : { slug: category }).select('_id');
  if (!found) return { ...filter, _id: null };
  const categoryIds = [found._id];
  let parents = [found._id];
  while (parents.length) {
    const children = await Category.find({ parent: mongoose.trusted({ $in: parents }), _id: mongoose.trusted({ $nin: categoryIds }) }).select('_id').lean();
    parents = children.map((child) => child._id);
    categoryIds.push(...parents);
  }
  return { ...filter, category: mongoose.trusted({ $in: categoryIds }) };
}

async function ensureCategory(categoryId) {
  if (!(await Category.exists({ _id: categoryId }))) {
    const error = new Error('Category not found');
    error.statusCode = 422;
    throw error;
  }
}

function asProduct(product) {
  const data = product.toObject ? product.toObject() : product;
  const { _id, ...rest } = data;
  const variants = data.variants || [];
  const activeVariants = variants.filter((variant) => variant.isActive !== false);
  const requestedDefault = data.defaultColor || '';
  const defaultColor = activeVariants.find((variant) => variant.color.toLowerCase() === requestedDefault.toLowerCase())?.color || activeVariants[0]?.color || requestedDefault || variants[0]?.color || '';
  const images = (data.images || []).map((image) => image.color ? image : { ...image, color: defaultColor });
  const defaultImages = images.filter((image) => image.color?.toLowerCase() === defaultColor.toLowerCase());
  const otherColorImages = images.filter((image) => image.color && image.color.toLowerCase() !== defaultColor.toLowerCase());
  const orderedImages = defaultImages.length ? [...defaultImages, ...otherColorImages] : images;
  const colors = [...new Set(activeVariants.map((variant) => variant.color))];
  const orderedColors = [defaultColor, ...colors.filter((color) => color !== defaultColor)];
  const colorOptions = orderedColors.filter(Boolean).map((color) => {
    const colorVariants = variants.filter((variant) => variant.isActive !== false && variant.color === color);
    return {
      color,
      isDefault: color === defaultColor,
      sizes: colorVariants.map((variant) => ({ size: variant.size, inStock: variant.stock > 0, stock: variant.stock })),
      availableSizes: [...new Set(colorVariants.filter((variant) => variant.stock > 0).map((variant) => variant.size))],
      inStock: colorVariants.some((variant) => variant.stock > 0),
    };
  });
  return { ...rest, images: orderedImages, defaultColor, colorOptions, id: String(_id) };
}

function validateImageColors(images, variants, { requireEveryActiveColor = false } = {}) {
  const variantColors = new Set(variants.map((variant) => variant.color.trim().toLowerCase()));
  if (images.some((image) => !image.color?.trim() || !variantColors.has(image.color.trim().toLowerCase()))) {
    const error = new Error('Every product image must be assigned to a color that matches a product variant.');
    error.statusCode = 422;
    throw error;
  }
  const assetColors = new Map();
  for (const image of images) {
    const assetId = image.publicId || image.url;
    const color = image.color.trim().toLowerCase();
    const previousColor = assetColors.get(assetId);
    if (previousColor) {
      const error = new Error(previousColor === color ? 'The same image cannot be added more than once.' : 'Each image can belong to only one color.');
      error.statusCode = 422;
      throw error;
    }
    assetColors.set(assetId, color);
  }
  if (requireEveryActiveColor) {
    const activeColors = new Set(variants.filter((variant) => variant.isActive !== false).map((variant) => variant.color.trim().toLowerCase()));
    const photographedColors = new Set(images.map((image) => image.color.trim().toLowerCase()));
    if ([...activeColors].some((color) => !photographedColors.has(color))) {
      const error = new Error('Add at least one separate image for every active product color.');
      error.statusCode = 422;
      throw error;
    }
  }
}

export const listProducts = async (req, res) => {
  const query = req.validatedQuery || req.query;
  const { page, limit } = query;
  const [total, products, colors] = await findStorefrontProducts(query);
  return success(res, { data: products.map(asProduct), message: 'Products retrieved', meta: { page, limit, total, totalPages: Math.ceil(total / limit), ...(colors && { colors: colors.map((color) => color.label) }) } });
};

export const getProduct = async (req, res) => {
  const lookup = mongoose.isObjectIdOrHexString(req.params.id) ? { _id: req.params.id } : { slug: req.params.id };
  const product = await Product.findOne({ ...lookup, ...await storefrontProductFilter() }).populate('category', 'name slug').lean();
  if (!product) return res.status(404).json({ success: false, data: null, message: 'Product not found' });
  const [reviews, delivered] = await Promise.all([
    Review.find({ product: product._id }).sort({ updatedAt: -1 }).limit(20).populate('user', 'name').lean(),
    req.user && Order.exists({ user: req.user.id, status: 'delivered', 'items.product': product._id }),
  ]);
  const myReview = delivered
    ? await Review.findOne({ user: req.user.id, product: product._id }).select('rating comment').lean()
    : null;
  return success(res, { data: { ...asProduct(product), demoMode: req.app.locals.demoMode, reviews, canReview: Boolean(delivered), myReview }, message: 'Product retrieved' });
};

export const listAdminProducts = async (req, res) => {
  const query = req.validatedQuery || req.query;
  let filter = adminProductFilter(query);
  filter = await resolveCategoryFilter(filter, query.category);
  const { page, limit, sort } = query;
  const [total, products] = await Promise.all([Product.countDocuments(filter), Product.find(filter).populate('category', 'name slug').sort(productSort(sort)).skip((page - 1) * limit).limit(limit)]);
  return success(res, { data: products.map(asProduct), message: 'Products retrieved', meta: { page, limit, total, totalPages: Math.ceil(total / limit), lowStockThreshold: LOW_STOCK_THRESHOLD } });
};

export const getAdminProduct = async (req, res) => {
  const product = await Product.findById(req.params.id).populate('category', 'name slug');
  if (!product) return res.status(404).json({ success: false, data: null, message: 'Product not found' });
  return success(res, { data: asProduct(product), message: 'Product retrieved' });
};

export const createProduct = async (req, res) => {
  await ensureCategory(req.body.category);
  validateImageColors(req.body.images || [], req.body.variants || [], { requireEveryActiveColor: req.body.isActive !== false });
  if (req.body.isActive !== false && (!req.body.images?.length || !req.body.variants.some((variant) => variant.isActive !== false))) return res.status(422).json({ success: false, data: null, message: 'An active product needs at least one image and one active variant.' });
  const slug = toSlug(req.body.slug || req.body.name);
  if (!slug) return res.status(422).json({ success: false, data: null, message: 'The product link must contain letters or numbers.' });
  const product = await Product.create({ ...req.body, slug });
  return success(res, { status: 201, data: asProduct(product), message: 'Product created' });
};

export const updateProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ success: false, data: null, message: 'Product not found' });
  if (req.body.category) await ensureCategory(req.body.category);
  const { variants, ...fields } = req.body;
  const shouldBeActive = fields.isActive ?? product.isActive;
  const nextImages = fields.images ?? product.images;
  if (fields.images !== undefined || variants !== undefined || fields.isActive === true) {
    validateImageColors(nextImages, variants || product.variants, { requireEveryActiveColor: shouldBeActive });
  }
  const hasActiveVariant = variants ? variants.some((variant) => variant.isActive !== false) : product.variants.some((variant) => variant.isActive);
  if (shouldBeActive && (!nextImages.length || !hasActiveVariant)) return res.status(422).json({ success: false, data: null, message: 'An active product needs at least one image and one active variant.' });
  const nextDefaultColor = fields.defaultColor ?? product.defaultColor;
  if (nextDefaultColor && !(variants || product.variants).some((variant) => variant.color === nextDefaultColor)) return res.status(422).json({ success: false, data: null, message: 'Default color must match a product variant' });
  if (variants) {
    const existingIds = new Set(product.variants.map((variant) => String(variant._id)));
    const requestedIds = variants.map((variant) => variant.id).filter(Boolean);
    if (requestedIds.some((variantId) => !existingIds.has(String(variantId)))) return res.status(422).json({ success: false, data: null, message: 'Variant does not belong to this product' });
    if (new Set(requestedIds).size !== requestedIds.length) return res.status(422).json({ success: false, data: null, message: 'Variant ids must be unique' });
    if (requestedIds.length !== existingIds.size) return res.status(409).json({ success: false, data: null, message: 'Keep existing variants and deactivate discontinued sizes. Reload if stock options have changed.' });
  }
  const nextPrice = fields.price ?? product.price;
  const nextSalePrice = fields.salePrice === undefined ? product.salePrice : fields.salePrice;
  if (nextSalePrice !== undefined && nextSalePrice !== null && nextSalePrice >= nextPrice) return res.status(422).json({ success: false, data: null, message: 'Sale price must be less than price' });
  if (fields.slug) {
    fields.slug = toSlug(fields.slug);
    if (!fields.slug) return res.status(422).json({ success: false, data: null, message: 'The product link must contain letters or numbers.' });
  }
  const match = { _id: product._id, updatedAt: product.updatedAt };
  let result;

  if (variants) {
    product.set(fields);
    const castFields = product.toObject();
    const fieldUpdates = Object.fromEntries(Object.keys(fields).map((key) => [key, { $literal: castFields[key] }]));
    const existing = new Map(product.variants.map((variant) => [String(variant._id), variant]));
    const retained = [];
    const added = [];
    for (const variant of variants) {
      const { id, stock = 0, ...metadata } = variant;
      if (id) {
        const current = existing.get(String(id));
        retained.push({ _id: current._id, ...metadata });
      } else {
        added.push({ _id: new mongoose.Types.ObjectId(), ...metadata, stock });
      }
    }
    const retainedIds = retained.map((variant) => variant._id);
    result = await Product.updateOne(match, [{
      $set: {
        ...fieldUpdates,
        variants: {
          $concatArrays: [
            { $map: {
              input: { $filter: { input: '$variants', as: 'variant', cond: { $in: ['$$variant._id', { $literal: retainedIds }] } } },
              as: 'variant',
              in: { $let: {
                vars: { replacement: { $arrayElemAt: [{ $filter: { input: { $literal: retained }, as: 'replacement', cond: { $eq: ['$$replacement._id', '$$variant._id'] } } }, 0] } },
                in: { $mergeObjects: ['$$variant', '$$replacement'] },
              } },
            } },
            { $literal: added },
          ],
        },
      },
    }, {
      $set: { totalStock: { $sum: { $map: { input: '$variants', as: 'variant', in: { $cond: ['$$variant.isActive', '$$variant.stock', 0] } } } } },
    }], { updatePipeline: true });
  } else if (Object.keys(fields).length) {
    result = await Product.updateOne(match, { $set: fields }, { runValidators: true });
  }
  if (result && !result.matchedCount) return res.status(409).json({ success: false, data: null, message: 'This product changed while it was being saved. Reload it and try again.' });
  const updated = await Product.findById(product._id).populate('category', 'name slug');
  return success(res, { data: asProduct(updated), message: 'Product updated' });
};

export const restockProductVariant = async (req, res) => {
  const { variantId, delta } = req.body;
  const product = await Product.findOneAndUpdate(
    { _id: req.params.id, variants: mongoose.trusted({ $elemMatch: { _id: variantId, isActive: true } }) },
    { $inc: { 'variants.$.stock': delta, totalStock: delta } },
    { returnDocument: 'after' },
  );
  if (!product) return res.status(404).json({ success: false, data: null, message: 'Active product variant not found' });
  const variant = product.variants.id(variantId);
  return success(res, { data: { product: asProduct(product), variant, delta }, message: `Added ${delta} units to stock` });
};

export const deleteProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ success: false, data: null, message: 'Product not found' });
  if (await Order.exists({ 'items.product': product._id })) return res.status(409).json({ success: false, data: null, message: 'This product is referenced by an order. Hide it instead.' });
  await product.deleteOne();
  return success(res, { message: 'Product deleted' });
};
