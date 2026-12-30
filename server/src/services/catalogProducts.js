import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { activeProductFilter, visibleCollections } from './catalogVisibility.js';

export function productSort(sort, priceField = 'price') {
  const fields = {
    newest: { createdAt: -1 },
    price_asc: { [priceField]: 1 },
    price_desc: { [priceField]: -1 },
    popular: { ratingCount: -1, ratingAvg: -1, createdAt: -1 },
  };
  return { ...fields[sort], _id: -1 };
}

export async function findStorefrontProducts(query) {
  const active = await Category.find({ isActive: true }).select('_id parent slug name').lean();
  const matching = visibleCollections(active, query.category);
  const catalog = activeProductFilter(matching);
  const [total, products, colors] = await queryProducts(query, catalog);
  // Reuse the same visibility snapshot instead of fetching categories again.
  const categories = new Map(matching.map(({ _id, name, slug }) => [String(_id), { _id, name, slug }]));
  for (const product of products) product.category = categories.get(String(product.category));
  return [total, products, colors];
}

async function queryProducts(query, catalog) {
  if (query.search) catalog.$text = mongoose.trusted({ $search: query.search });
  const filter = { ...catalog };
  if (query.inStock || query.color) {
    const variant = { isActive: true };
    if (query.inStock) variant.stock = { $gt: 0 };
    if (query.color) {
      const literal = query.color.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      variant.color = new RegExp(`^${literal}$`, 'i');
    }
    filter.variants = mongoose.trusted({ $elemMatch: variant });
  }
  const colors = query.facets ? Product.aggregate([
    { $match: catalog },
    { $unwind: '$variants' },
    { $match: { 'variants.isActive': true, 'variants.color': { $type: 'string', $ne: '' } } },
    { $group: { _id: { $toLower: '$variants.color' }, label: { $min: '$variants.color' } } },
    { $sort: { _id: 1 } },
  ]) : undefined;

  const { page, limit, sort, minPrice, maxPrice } = query;
  const offset = (page - 1) * limit;
  const priceBounds = {
    ...(minPrice !== undefined && { $gte: minPrice }),
    ...(maxPrice !== undefined && { $lte: maxPrice }),
  };
  const hasPriceBounds = Object.keys(priceBounds).length > 0;
  const sortByPrice = sort === 'price_asc' || sort === 'price_desc';
  if (!hasPriceBounds && !sortByPrice) {
    return Promise.all([
      Product.countDocuments(filter),
      Product.find(filter).sort(productSort(sort)).skip(offset).limit(limit).lean(),
      colors,
    ]);
  }

  // Keep the charged price expression aligned with checkout. No stored price
  // or inventory field needs updating when a sale starts or ends.
  const stages = [
    { $match: filter },
    { $set: { effectivePrice: { $ifNull: ['$salePrice', '$price'] } } },
  ];
  if (hasPriceBounds) stages.push({ $match: { effectivePrice: priceBounds } });

  const [totals, products, availableColors] = await Promise.all([
    hasPriceBounds ? Product.aggregate([...stages, { $count: 'total' }]) : Product.countDocuments(filter),
    Product.aggregate([
      ...stages,
      { $sort: productSort(sort, 'effectivePrice') },
      { $skip: offset },
      { $limit: limit },
      { $unset: 'effectivePrice' },
    ]),
    colors,
  ]);
  return [hasPriceBounds ? (totals[0]?.total || 0) : totals, products, availableColors];
}
