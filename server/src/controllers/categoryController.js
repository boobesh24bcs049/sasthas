import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { success } from '../utils/apiResponse.js';
import { toSlug } from '../utils/slug.js';

function asCategory(category) {
  const data = category.toObject ? category.toObject() : category;
  return { ...data, id: String(data._id), parent: data.parent ? String(data.parent._id || data.parent) : null, parentName: data.parent?.name || null };
}

export const listPublicCategories = async (req, res) => {
  const categories = await Category.aggregate([
    { $match: { isActive: true } },
    { $lookup: { from: 'products', let: { categoryId: '$_id' }, pipeline: [{ $match: { $expr: { $and: [{ $eq: ['$category', '$$categoryId'] }, { $eq: ['$isActive', true] }] } } }, { $count: 'count' }], as: 'counts' } },
    { $addFields: { productCount: { $ifNull: [{ $arrayElemAt: ['$counts.count', 0] }, 0] } } },
    { $project: { counts: 0 } },
    { $sort: { displayOrder: 1, name: 1 } },
  ]);
  const names = new Map(categories.map((category) => [String(category._id), category.name]));
  return success(res, { data: categories.map((category) => ({ ...category, parent: category.parent ? String(category.parent) : null, parentName: category.parent ? names.get(String(category.parent)) || null : null })), message: 'Categories retrieved' });
};

export const listAdminCategories = async (req, res) => success(res, { data: (await Category.find().populate('parent', 'name slug').sort({ displayOrder: 1, name: 1 })).map(asCategory), message: 'Categories retrieved' });

export const createCategory = async (req, res) => {
  if (req.body.parent && !(await Category.exists({ _id: req.body.parent }))) return res.status(422).json({ success: false, data: null, message: 'Parent category not found' });
  const category = await Category.create({ ...req.body, slug: toSlug(req.body.slug || req.body.name) });
  return success(res, { status: 201, data: asCategory(category), message: 'Category created' });
};

async function createsParentCycle(categoryId, parentId) {
  let currentId = parentId;
  const seen = new Set();
  while (currentId) {
    const key = String(currentId);
    if (key === String(categoryId) || seen.has(key)) return true;
    seen.add(key);
    const parent = await Category.findById(currentId).select('parent').lean();
    if (!parent) return false;
    currentId = parent.parent;
  }
  return false;
}

export const updateCategory = async (req, res) => {
  const update = { ...req.body };
  if (update.slug || update.name) update.slug = toSlug(update.slug || update.name);
  if (update.parent && !(await Category.exists({ _id: update.parent }))) return res.status(422).json({ success: false, data: null, message: 'Parent category not found' });
  if (update.parent && await createsParentCycle(req.params.id, update.parent)) return res.status(422).json({ success: false, data: null, message: 'This parent would create a category hierarchy loop' });
  const category = await Category.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
  if (!category) return res.status(404).json({ success: false, data: null, message: 'Category not found' });
  return success(res, { data: asCategory(category), message: 'Category updated' });
};

export const deleteCategory = async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) return res.status(404).json({ success: false, data: null, message: 'Category not found' });
  const productCount = await Product.countDocuments({ category: category._id });
  const childCount = await Category.countDocuments({ parent: category._id });
  if (productCount || childCount) return res.status(409).json({ success: false, data: null, message: `Cannot delete this category while it has ${productCount} products and ${childCount} subcategories. Reassign products and subcategories, or deactivate it.` });
  await category.deleteOne();
  return success(res, { message: 'Category deleted' });
};
