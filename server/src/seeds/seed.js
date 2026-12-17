import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { BRAND_NAME } from '../config/constants.js';
import { getEnv } from '../config/env.js';
import { Category } from '../models/Category.js';
import { Coupon } from '../models/Coupon.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { phoneMatchPattern } from '../utils/phone.js';
import { toSlug } from '../utils/slug.js';

const env = getEnv();

const catalog = [
  { category: 'Blouses', product: { name: 'Mogra Embroidered Blouse', description: 'A tailored silk-blend blouse with hand-finished floral embroidery for festive dressing.', price: 2499, salePrice: 2199, variants: [{ sku: 'SAS-BLO-MOGRA-S-IVORY', size: 'S', color: 'Ivory', stock: 8 }, { sku: 'SAS-BLO-MOGRA-M-IVORY', size: 'M', color: 'Ivory', stock: 10 }] } },
  { category: "Kids' Dresses", product: { name: 'Peach Bloom Party Dress', description: 'A soft peach occasion dress with a comfortable cotton lining and twirl-friendly silhouette.', price: 1899, variants: [{ sku: 'SAS-KID-BLOOM-4-PEACH', size: '4Y', color: 'Peach', stock: 6 }, { sku: 'SAS-KID-BLOOM-6-PEACH', size: '6Y', color: 'Peach', stock: 7 }] } },
  { category: 'Sarees', product: { name: 'Mint Temple Border Saree', description: 'An airy mint saree with a refined temple border, designed for celebrations and evening gatherings.', price: 4299, variants: [{ sku: 'SAS-SAR-TEMPLE-OS-MINT', size: 'One Size', color: 'Mint', stock: 5 }] } },
  { category: 'Blouses', product: { name: 'Rosewater Zari Blouse', description: 'A rose-toned blouse with delicate zari detailing and a softly structured fit for evening celebrations.', price: 2799, salePrice: 2499, variants: [{ sku: 'SAS-BLO-ROSEWATER-S-ROSE', size: 'S', color: 'Rose', stock: 5 }, { sku: 'SAS-BLO-ROSEWATER-M-ROSE', size: 'M', color: 'Rose', stock: 8 }] } },
  { category: 'Blouses', product: { name: 'Marigold Mirrorwork Blouse', description: 'A festive marigold blouse finished with small mirrorwork accents and a comfortable cotton lining.', price: 3199, variants: [{ sku: 'SAS-BLO-MIRROR-S-MARIGOLD', size: 'S', color: 'Marigold', stock: 4 }, { sku: 'SAS-BLO-MIRROR-L-MARIGOLD', size: 'L', color: 'Marigold', stock: 6 }] } },
  { category: 'Blouses', product: { name: 'Indigo Lotus Silk Blouse', description: 'A deep indigo silk-blend blouse with lotus-inspired embroidery and a clean, tailored neckline.', price: 3499, salePrice: 3199, variants: [{ sku: 'SAS-BLO-LOTUS-M-INDIGO', size: 'M', color: 'Indigo', stock: 7 }, { sku: 'SAS-BLO-LOTUS-L-INDIGO', size: 'L', color: 'Indigo', stock: 5 }] } },
  { category: "Kids' Dresses", product: { name: 'Lavender Twirl Dress', description: 'A light lavender occasion dress with a full skirt, soft lining, and room to move and play.', price: 2199, variants: [{ sku: 'SAS-KID-TWIRL-4-LAVENDER', size: '4Y', color: 'Lavender', stock: 5 }, { sku: 'SAS-KID-TWIRL-8-LAVENDER', size: '8Y', color: 'Lavender', stock: 4 }] } },
  { category: "Kids' Dresses", product: { name: 'Coral Star Anarkali Dress', description: 'A coral Anarkali-style dress with subtle star motifs, made for family gatherings and festivities.', price: 2499, salePrice: 2299, variants: [{ sku: 'SAS-KID-STAR-6-CORAL', size: '6Y', color: 'Coral', stock: 6 }, { sku: 'SAS-KID-STAR-10-CORAL', size: '10Y', color: 'Coral', stock: 3 }] } },
  { category: "Kids' Dresses", product: { name: 'Sunshine Kantha Frock', description: 'A sunny yellow cotton frock with Kantha-inspired stitching and an easy fit for all-day comfort.', price: 1799, variants: [{ sku: 'SAS-KID-KANTHA-2-YELLOW', size: '2Y', color: 'Yellow', stock: 8 }, { sku: 'SAS-KID-KANTHA-4-YELLOW', size: '4Y', color: 'Yellow', stock: 5 }] } },
  { category: 'Sarees', product: { name: 'Rose Gold Chanderi Saree', description: 'A light Chanderi saree in a warm rose-gold tone, finished with a fine woven border.', price: 5899, salePrice: 5499, variants: [{ sku: 'SAS-SAR-CHANDERI-OS-ROSEGOLD', size: 'One Size', color: 'Rose Gold', stock: 4 }] } },
  { category: 'Sarees', product: { name: 'Indigo Kanjivaram Silk Saree', description: 'A celebration-ready indigo silk saree with a contrasting traditional border and rich drape.', price: 12499, variants: [{ sku: 'SAS-SAR-KANJI-OS-INDIGO', size: 'One Size', color: 'Indigo', stock: 3 }] } },
  { category: 'Sarees', product: { name: 'Pearl Organza Floral Saree', description: 'A graceful pearl-toned organza saree with fine floral details for receptions and special evenings.', price: 6999, salePrice: 6499, variants: [{ sku: 'SAS-SAR-ORGANZA-OS-PEARL', size: 'One Size', color: 'Pearl', stock: 5 }] } },
  { category: 'Sarees', product: { name: 'Turmeric Handloom Cotton Saree', description: 'A breathable handloom cotton saree in turmeric yellow with a simple, versatile woven border.', price: 3899, variants: [{ sku: 'SAS-SAR-HANDLOOM-OS-TURMERIC', size: 'One Size', color: 'Turmeric', stock: 7 }] } },
];

const fashionCatalog = [
  { category: 'Festive Sarees', product: { name: 'Kumkum Kanjivaram Silk Saree', description: 'A rich silk saree in deep kumkum red with a traditional gold zari border for weddings and festive celebrations.', price: 12999, variants: [{ sku: 'SAS-FS-KUMKUM-OS-RED', size: 'One Size', color: 'Kumkum Red', stock: 4 }] } },
  { category: 'Festive Sarees', product: { name: 'Peacock Banarasi Brocade Saree', description: 'A jewel-toned Banarasi brocade saree with ornate woven detailing and a graceful celebratory drape.', price: 10999, variants: [{ sku: 'SAS-FS-PEACOCK-OS-BLUE', size: 'One Size', color: 'Peacock Blue', stock: 3 }] } },
  { category: 'Everyday Kurtas', product: { name: 'Indigo Dabu Cotton Kurta', description: 'A breathable cotton kurta with indigo Dabu-inspired motifs, an easy silhouette, and a comfortable everyday finish.', price: 1899, variants: [{ sku: 'SAS-EK-DABU-S-INDIGO', size: 'S', color: 'Indigo', stock: 5 }, { sku: 'SAS-EK-DABU-M-INDIGO', size: 'M', color: 'Indigo', stock: 6 }, { sku: 'SAS-EK-DABU-L-INDIGO', size: 'L', color: 'Indigo', stock: 4 }] } },
  { category: 'Everyday Kurtas', product: { name: 'Sage Chikankari Straight Kurta', description: 'A soft sage straight kurta with delicate Chikankari-inspired embroidery for polished everyday dressing.', price: 2299, variants: [{ sku: 'SAS-EK-SAGE-S-SAGE', size: 'S', color: 'Sage', stock: 4 }, { sku: 'SAS-EK-SAGE-M-SAGE', size: 'M', color: 'Sage', stock: 5 }, { sku: 'SAS-EK-SAGE-L-SAGE', size: 'L', color: 'Sage', stock: 4 }] } },
  { category: 'Anarkali Suits', product: { name: 'Gulabi Mirrorwork Anarkali Set', description: 'A rose-pink Anarkali set with subtle mirrorwork accents and a flowing skirt for family occasions.', price: 6499, variants: [{ sku: 'SAS-AS-GULABI-S-ROSE', size: 'S', color: 'Rose Pink', stock: 3 }, { sku: 'SAS-AS-GULABI-M-ROSE', size: 'M', color: 'Rose Pink', stock: 4 }, { sku: 'SAS-AS-GULABI-L-ROSE', size: 'L', color: 'Rose Pink', stock: 3 }] } },
  { category: 'Anarkali Suits', product: { name: 'Ivory Chanderi Anarkali Set', description: 'An ivory Chanderi-inspired Anarkali with fine gold-toned detailing and a light dupatta for celebrations.', price: 7299, variants: [{ sku: 'SAS-AS-IVORY-S-IVORY', size: 'S', color: 'Ivory', stock: 3 }, { sku: 'SAS-AS-IVORY-M-IVORY', size: 'M', color: 'Ivory', stock: 4 }, { sku: 'SAS-AS-IVORY-L-IVORY', size: 'L', color: 'Ivory', stock: 2 }] } },
  { category: 'Lehengas & Skirts', product: { name: 'Marigold Gota Patti Lehenga Set', description: 'A marigold lehenga set with Gota Patti-inspired trim and a festive blouse for joyful occasions.', price: 8999, variants: [{ sku: 'SAS-LS-MARIGOLD-S-YELLOW', size: 'S', color: 'Marigold', stock: 2 }, { sku: 'SAS-LS-MARIGOLD-M-YELLOW', size: 'M', color: 'Marigold', stock: 3 }, { sku: 'SAS-LS-MARIGOLD-L-YELLOW', size: 'L', color: 'Marigold', stock: 2 }] } },
  { category: 'Lehengas & Skirts', product: { name: 'Wine Velvet Occasion Skirt', description: 'A wine-colored occasion skirt with a softly structured flare, designed to pair with embroidered festive tops.', price: 4999, variants: [{ sku: 'SAS-LS-WINE-S-WINE', size: 'S', color: 'Wine', stock: 3 }, { sku: 'SAS-LS-WINE-M-WINE', size: 'M', color: 'Wine', stock: 4 }, { sku: 'SAS-LS-WINE-L-WINE', size: 'L', color: 'Wine', stock: 3 }] } },
  { category: 'Dupattas & Stoles', product: { name: 'Rani Phulkari Silk Dupatta', description: 'A bright rani-pink silk-blend dupatta with Phulkari-inspired motifs to finish festive and occasion outfits.', price: 1999, variants: [{ sku: 'SAS-DS-RANI-OS-PINK', size: 'One Size', color: 'Rani Pink', stock: 7 }] } },
  { category: 'Dupattas & Stoles', product: { name: 'Mehendi Kota Doria Stole', description: 'A lightweight mehendi-green Kota Doria-inspired stole with a delicate woven check and fine edging.', price: 1499, variants: [{ sku: 'SAS-DS-MEHENDI-OS-GREEN', size: 'One Size', color: 'Mehendi Green', stock: 8 }] } },
  { category: 'Co-ord Sets', product: { name: 'Terracotta Printed Co-ord Set', description: 'A relaxed terracotta co-ord set with a coordinated printed top and trousers for effortless day-to-evening wear.', price: 3299, variants: [{ sku: 'SAS-CC-TERRA-S-RUST', size: 'S', color: 'Terracotta', stock: 4 }, { sku: 'SAS-CC-TERRA-M-RUST', size: 'M', color: 'Terracotta', stock: 5 }, { sku: 'SAS-CC-TERRA-L-RUST', size: 'L', color: 'Terracotta', stock: 4 }] } },
  { category: 'Co-ord Sets', product: { name: 'Ivory Block-print Co-ord Set', description: 'An ivory cotton co-ord set with understated block-print motifs and a comfortable tailored shape.', price: 2899, variants: [{ sku: 'SAS-CC-IVORY-S-IVORY', size: 'S', color: 'Ivory', stock: 4 }, { sku: 'SAS-CC-IVORY-M-IVORY', size: 'M', color: 'Ivory', stock: 5 }, { sku: 'SAS-CC-IVORY-L-IVORY', size: 'L', color: 'Ivory', stock: 3 }] } },
  { category: 'Occasion Gowns', product: { name: 'Midnight Embroidered Evening Gown', description: 'A midnight-blue evening gown with fine tonal embroidery and a fluid floor-length silhouette for formal occasions.', price: 8499, variants: [{ sku: 'SAS-OG-MIDNIGHT-S-NAVY', size: 'S', color: 'Midnight Blue', stock: 2 }, { sku: 'SAS-OG-MIDNIGHT-M-NAVY', size: 'M', color: 'Midnight Blue', stock: 3 }, { sku: 'SAS-OG-MIDNIGHT-L-NAVY', size: 'L', color: 'Midnight Blue', stock: 2 }] } },
  { category: 'Occasion Gowns', product: { name: 'Blush Organza Celebration Gown', description: 'A blush organza celebration gown with soft layered volume and delicate floral accents for special evenings.', price: 7799, variants: [{ sku: 'SAS-OG-BLUSH-S-PINK', size: 'S', color: 'Blush', stock: 2 }, { sku: 'SAS-OG-BLUSH-M-PINK', size: 'M', color: 'Blush', stock: 3 }, { sku: 'SAS-OG-BLUSH-L-PINK', size: 'L', color: 'Blush', stock: 2 }] } },
].map((item) => ({ ...item, product: { ...item.product, isActive: false, isFeatured: false } }));

const previewImages = new Map([
  ['Blouses', '/editorial/blouses.webp'],
  ["Kids' Dresses", '/editorial/kids-dresses.webp'],
  ['Sarees', '/editorial/sarees.webp'],
]);

async function ensureAdmin() {
  const email = env.SEED_ADMIN_EMAIL?.toLowerCase();
  const phone = env.SEED_ADMIN_PHONE;
  if (!email && !phone) throw new Error('Set SEED_ADMIN_PHONE before running the seed');

  const byEmail = email ? await User.findOne({ email }).select('role phone +phoneKey') : null;
  const phoneMatches = phone
    ? await User.find({ phone: phoneMatchPattern(phone) }).select('role phone +phoneKey').limit(2)
    : [];
  const byPhone = phoneMatches[0];
  if (phoneMatches.length > 1 || (byEmail && byPhone && !byEmail._id.equals(byPhone._id))) {
    throw new Error('The seed phone number is already linked to another account');
  }
  const existing = byEmail || byPhone;
  if (existing) {
    if (existing.role !== 'admin') throw new Error('The seed details belong to a customer. Use a separate phone number for the admin.');
    if (!phone && !existing.phone) throw new Error('Set SEED_ADMIN_PHONE to give the existing admin a sign-in number');
    if (phone && (existing.phone !== phone || existing.phoneKey !== phone)) {
      existing.phone = phone;
      existing.phoneKey = phone;
      await existing.save();
    }
    return;
  }
  if (!phone || !env.SEED_ADMIN_PASSWORD) throw new Error('Set SEED_ADMIN_PHONE and SEED_ADMIN_PASSWORD to create an admin');
  await User.create({
    name: BRAND_NAME + ' Admin', email, phone, phoneKey: phone, role: 'admin',
    passwordHash: await bcrypt.hash(env.SEED_ADMIN_PASSWORD, 12),
  });
}

async function seedCatalog() {
  const samples = process.argv.includes('--with-drafts') ? [...catalog, ...fashionCatalog] : catalog;
  const categories = new Map();
  for (const { category: name, product } of samples) {
    if (!categories.has(name)) {
      const slug = toSlug(name);
      const category = await Category.findOne({ slug }) || await Category.create({
        name, slug, displayOrder: categories.size + 1, isActive: previewImages.has(name),
      });
      categories.set(name, category);
    }
    const slug = toSlug(product.name);
    if (await Product.exists({ slug })) continue;
    const color = product.variants[0].color;
    const url = previewImages.get(name);
    await Product.create({
      isActive: true, isFeatured: true, ...product, slug, defaultColor: color,
      category: categories.get(name)._id,
      images: url ? [{ url, alt: name + ' collection preview', color }] : [],
    });
  }
  if (!(await Coupon.exists({ code: 'WELCOME10' }))) {
    await Coupon.create({ code: 'WELCOME10', type: 'percent', value: 10, minOrderAmount: 999, maxDiscount: 300 });
  }
}

try {
  await connectDatabase(env.MONGO_URI);
  await ensureAdmin();
  if (env.NODE_ENV !== 'production' && !process.argv.includes('--admin-only')) {
    await seedCatalog();
    console.log('Sample catalog and WELCOME10 checked.');
  }
  console.log('Admin account checked. Existing data preserved.');
} finally {
  await mongoose.disconnect();
}
