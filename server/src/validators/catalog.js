import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const money = z.number().finite().nonnegative();
const assetUrl = z.url({ protocol: /^https$/ }).max(2048);
const preview = z.enum(['/editorial/blouses.webp', '/editorial/kids-dresses.webp', '/editorial/sarees.webp']);
export const fileParamSchema = z.object({ id: z.string().regex(/^[a-f0-9]{64}$/) });
const storedImage = z.string().regex(/^\/api\/images\/[a-f0-9]{64}$/);
const modelUrl = z.union([assetUrl, z.string().regex(/^\/api\/models\/[a-f0-9]{64}$/)]);
const imageSchema = z.object({ url: z.union([assetUrl, preview, storedImage]), publicId: z.string().max(255).optional(), alt: z.string().trim().max(160).optional(), color: z.string().trim().max(50).optional().nullable() });
const variantSchema = z.object({
  id: objectId.optional(),
  sku: z.string().trim().min(2).max(80).transform((value) => value.toUpperCase()),
  size: z.string().trim().min(1).max(40),
  color: z.string().trim().min(1).max(50),
  customization: z.string().trim().max(200).optional(),
  stock: z.number().int().nonnegative(),
  isActive: z.boolean().default(true),
});

function uniqueSkus(variants) {
  return new Set(variants.map((variant) => variant.sku)).size === variants.length;
}

export const createProductSchema = z.object({
  name: z.string().trim().min(2).max(200),
  slug: z.string().trim().min(2).max(220).optional(),
  description: z.string().trim().min(10).max(5000),
  price: money,
  salePrice: money.optional(),
  defaultColor: z.string().trim().min(1).max(50).optional(),
  category: objectId,
  images: z.array(imageSchema).max(8).default([]),
  variants: z.array(variantSchema.omit({ id: true })).min(1).max(100).refine(uniqueSkus, 'Each variant SKU must be unique'),
  modelUrl: modelUrl.optional(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
}).refine((data) => data.salePrice === undefined || data.salePrice < data.price, { path: ['salePrice'], message: 'Sale price must be less than price' })
  .refine((data) => !data.defaultColor || data.variants.some((variant) => variant.color === data.defaultColor), { path: ['defaultColor'], message: 'Default color must match a product variant' });

const updateVariantSchema = variantSchema.extend({ stock: variantSchema.shape.stock.optional() });

export const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  slug: z.string().trim().min(2).max(220).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  price: money.optional(),
  salePrice: money.nullable().optional(),
  defaultColor: z.string().trim().min(1).max(50).optional(),
  category: objectId.optional(),
  images: z.array(imageSchema).max(8).optional(),
  variants: z.array(updateVariantSchema).min(1).max(100).refine(uniqueSkus, 'Each variant SKU must be unique').optional(),
  modelUrl: modelUrl.nullable().optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
}).refine((data) => data.salePrice === undefined || data.price === undefined || data.salePrice === null || data.salePrice < data.price, { path: ['salePrice'], message: 'Sale price must be less than price' });

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).optional(),
  image: imageSchema.optional(),
  description: z.string().trim().max(500).optional(),
  banner: imageSchema.nullable().optional(),
  parent: objectId.nullable().optional(),
  defaultSizeTemplate: z.object({ label: z.string().trim().max(80).optional(), sizes: z.array(z.string().trim().min(1).max(40)).max(30).default([]) }).nullable().optional(),
  displayOrder: z.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

// Keep creation defaults out of partial updates (including visibility-only changes).
export const updateCategorySchema = categorySchema.extend({
  displayOrder: categorySchema.shape.displayOrder.removeDefault(),
  isActive: categorySchema.shape.isActive.removeDefault(),
}).partial();

const booleanParam = z.enum(['true', 'false']).transform((value) => value === 'true');
export const productListQuerySchema = z.object({
  category: z.string().trim().max(120).optional(),
  search: z.string().trim().max(100).optional(),
  color: z.string().trim().min(1).max(50).optional(),
  facets: booleanParam.optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  inStock: booleanParam.optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'popular']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).refine((data) => data.maxPrice === undefined || data.minPrice === undefined || data.minPrice <= data.maxPrice, { message: 'minPrice cannot exceed maxPrice' });

export const adminProductListQuerySchema = productListQuerySchema.extend({ active: booleanParam.optional() });
export const idParamSchema = z.object({ id: objectId });
export const productLookupParamSchema = z.object({ id: z.string().trim().min(1).max(220) });
