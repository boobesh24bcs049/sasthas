import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mediaServer, glb } from './media.js';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Product } from '../src/models/Product.js';
import { Coupon } from '../src/models/Coupon.js';
import { User } from '../src/models/User.js';

test('Phase 2 | catalog with isolated provider endpoint', async (t) => {
  const uploads = await mediaServer(t);
  // Cloudinary selects its HTTP transport during module initialization.
  const { fixture, password } = await import('./fixture.js');
  const { client, env } = await fixture(t, {
    CLOUDINARY_CLOUD_NAME: 'local', CLOUDINARY_API_KEY: 'local', CLOUDINARY_API_SECRET: password(),
  });
  const email = 'manager@example.com';
  const phone = '9000000100';
  const secret = password();
  const admin = client();
  const guest = client();
  const seed = (adminPassword, existingEmail = '') => promisify(execFile)(process.execPath, [
    fileURLToPath(new URL('../src/seeds/seed.js', import.meta.url)),
  ], {
    env: { ...process.env, ...env, SEED_ADMIN_EMAIL: existingEmail, SEED_ADMIN_PHONE: phone, SEED_ADMIN_PASSWORD: adminPassword },
    windowsHide: true,
  });

  await seed(secret);
  await t.test('repeat seed preserves stock, variant IDs, coupon settings and admin login', async () => {
    const product = await Product.findOne({ slug: 'mogra-embroidered-blouse' });
    const id = product.variants[0].id;
    product.variants[0].stock = 1;
    await product.save();
    const coupon = await Coupon.findOne({ code: 'WELCOME10' });
    assert.deepEqual([coupon.value, coupon.minOrderAmount, coupon.maxDiscount], [10, 999, 300]);
    coupon.usedCount = 2;
    coupon.isActive = false;
    await coupon.save();
    const originalAdmin = await User.findOne({ phone });
    assert.equal(originalAdmin.email, undefined);
    await User.updateOne({ _id: originalAdmin.id }, { $set: { email }, $unset: { phone: 1, phoneKey: 1 } });
    await seed(password(), email);
    await seed(password());
    assert.equal((await User.findOne({ phone })).id, originalAdmin.id);
    const saved = await Product.findById(product.id);
    assert.equal(saved.variants.id(id).stock, 1);
    assert.equal(await User.countDocuments(), 1);
    assert.equal(await Product.countDocuments(), 13);
    assert.equal(await Coupon.countDocuments({ isActive: false, usedCount: 2 }), 1);
  });

  await admin.request('/auth/me');
  const login = await admin.request('/auth/login', { method: 'POST', body: { phone, password: secret } });
  assert.equal(login.status, 200);
  const write = (path, body, method = 'POST') => admin.request('/admin/' + path, { method, body });
  const upload = (bytes, filename) => {
    const raw = new FormData();
    raw.append('file', new Blob([bytes]), filename);
    return admin.request('/admin/products/upload', { method: 'POST', raw });
  };

  await t.test('public search, sale prices, pagination, color and category filters', async () => {
    const categories = await guest.request('/categories');
    assert.deepEqual(categories.data.map((c) => c.productCount), [4, 4, 5]);
    const first = await guest.request('/products?category=blouses&limit=2&sort=price_asc');
    const next = await guest.request('/products?category=blouses&limit=2&sort=price_asc&page=2');
    assert.equal(first.meta.totalPages, 2);
    const all = [...first.data, ...next.data];
    const newest = await guest.request('/products?category=blouses');
    for (const product of [...all, ...newest.data]) {
      assert.equal(product.category.slug, 'blouses');
      assert.equal(product.category.name, 'Blouses');
      assert.equal(product.colorOptions[0].color, product.defaultColor);
      for (const option of product.colorOptions) {
        const variants = product.variants.filter((v) => v.isActive && v.color === option.color);
        const available = variants.filter((v) => v.stock > 0).map((v) => v.size);
        assert.deepEqual(option.availableSizes, [...new Set(available)]);
        assert.equal(option.inStock, available.length > 0);
      }
    }
    assert.equal(new Set(all.map((p) => p.id)).size, 4);
    assert.deepEqual(all.map((p) => p.salePrice ?? p.price), [2199, 2499, 3199, 3199]);
    const found = await guest.request('/products?search=mogra&color=ivory&inStock=true&minPrice=2100&maxPrice=2200');
    assert.equal(found.meta.total, 1);
    assert.equal(found.data[0].slug, 'mogra-embroidered-blouse');
    assert.ok(found.data[0].images[0].url);
    assert.equal((await guest.request('/products?minPrice=20&maxPrice=10')).status, 422);
    assert.equal((await guest.request('/products?category=unknown')).meta.total, 0);
  });

  await t.test('cleanup only removes opted-in, old, unreferenced store uploads', async (tt) => {
    const { getCloudinary, PRODUCT_UPLOAD_TAG } = await import('../src/config/cloudinary.js');
    const { cleanupOrphanedProductImages } = await import('../src/services/cleanupCloudinaryUploads.js');
    const { Order } = await import('../src/models/Order.js');
    const { api } = getCloudinary(env);
    const historical = 'sasthas/products/historical';
    const product = await Product.findOne();
    await Order.create({
      user: (await User.findOne())._id, orderNumber: 'SAMPLE-1', subtotal: 999, total: 999,
      items: [{ product: product._id, variantId: product.variants[0]._id, image: 'https://example.com/' + historical + '.webp', qty: 1 }],
    });
    const old = { created_at: '2020-01-01', tags: [PRODUCT_UPLOAD_TAG] };
    const orphan = 'sasthas/products/orphan';
    tt.mock.method(api, 'resources', async () => ({ resources: [
      { ...old, public_id: historical }, { ...old, public_id: orphan },
      { ...old, public_id: 'another/account' }, { ...old, public_id: 'sasthas/products/manual', tags: [] },
      { ...old, public_id: 'sasthas/products/recent', created_at: new Date().toISOString() },
    ] }));
    const deleted = [];
    tt.mock.method(api, 'delete_resources', async ([id]) => {
      deleted.push(id);
      return { deleted: { [id]: 'deleted' } };
    });
    assert.equal(await cleanupOrphanedProductImages(env), 0);
    assert.equal(await cleanupOrphanedProductImages({ ...env, CLOUDINARY_CLEANUP_ENABLED: true }), 1);
    assert.deepEqual(deleted, [orphan]);
  });

  await t.test('invalid and oversized assets never reach the provider', async () => {
    assert.equal((await upload(Buffer.from('not an image'), 'sample.jpg')).status, 422);
    assert.equal((await upload(Buffer.from('glTF'), 'sample.glb')).status, 422);
    const image = Buffer.alloc(5 * 1024 * 1024 + 1);
    image.set([0xff, 0xd8, 0xff]);
    assert.equal((await upload(image, 'too-large.jpg')).status, 422);
    const model = Buffer.alloc(10 * 1024 * 1024 + 1);
    model.set(glb());
    const response = await upload(model, 'too-large.glb');
    assert.equal(response.status, 422);
    assert.match(response.message, /10 MB/);
    assert.equal(uploads.length, 0);
  });

  await t.test('admin media upload, CRUD, simultaneous restocks and catalog visibility', async () => {
    const bytes = await readFile(new URL('../../client/public/editorial/blouses.webp', import.meta.url));
    const image = await upload(bytes, 'sample.webp');
    assert.equal(image.status, 201, image.message);
    assert.match(image.data.url, /f_auto,q_auto/);
    const model = await upload(glb(), 'sample.glb');
    assert.equal(model.status, 201, model.message);
    assert.equal(model.data.resourceType, 'raw');
    assert.deepEqual(uploads.map((item) => item.path), ['/v1_1/local/image/upload', '/v1_1/local/raw/upload']);
    assert.ok(uploads[0].data.includes(bytes));
    assert.ok(uploads[1].data.includes(glb()));

    const parent = await write('categories', { name: 'Wedding', displayOrder: 7, isActive: false });
    assert.equal(parent.status, 201);
    const root = 'categories/' + parent.data.id;
    const edited = await write(root, { description: 'Wedding collection' }, 'PUT');
    assert.equal(edited.data.displayOrder, 7);
    assert.equal(edited.data.isActive, false);
    const child = await write('categories', { name: 'Silks', parent: parent.data.id });
    assert.equal(child.status, 201);
    assert.equal((await write(root, { parent: child.data.id }, 'PUT')).status, 422);
    const variant = { sku: 'test-silk', size: 'S', color: 'Mint', stock: 3 };
    const body = {
      name: 'Mint silk', description: 'Embroidered silk', price: 999, category: child.data.id,
      images: [{ ...image.data, color: variant.color }], modelUrl: model.data.url,
      variants: [variant, { ...variant, size: 'L', sku: 'silk-l', isActive: false, stock: 6 }],
    };
    const created = await write('products', body);
    assert.equal(created.status, 201, JSON.stringify(created.data));
    assert.equal(created.data.totalStock, 3);
    const path = 'products/' + created.data.id;
    assert.equal((await write('products', { ...body, name: 'Different silk' })).status, 409);
    assert.equal((await guest.request('/products/mint-silk')).status, 404);
    await write(root, { isActive: true }, 'PUT');
    assert.equal((await guest.request('/products?category=wedding')).meta.total, 1);
    assert.equal((await guest.request('/products/mint-silk')).data.id, created.data.id);
    const variantId = created.data.variants[0]._id;
    const restocks = await Promise.all([2, 5].map((delta) => write(path + '/restock', { variantId, delta })));
    assert.ok(restocks.every((result) => result.status === 200));
    const variants = created.data.variants.map((row) => ({ ...row, id: row._id }));
    assert.equal((await write(path, { variants: variants.slice(0, 1) }, 'PUT')).status, 409);
    const updated = await write(path, { variants, name: 'Mint silk blouse' }, 'PUT');
    assert.equal(updated.status, 200, updated.message);
    assert.equal(updated.data.totalStock, 10);
    assert.equal(updated.data.variants[0]._id, variantId);
    assert.equal(updated.data.variants[0].stock, 10);
    const remove = (key) => write(key, undefined, 'DELETE');
    assert.equal((await remove(root)).status, 409);
    assert.equal((await remove('categories/' + child.data.id)).status, 409);
    assert.equal((await remove(path)).status, 200);
    assert.equal((await remove('categories/' + child.data.id)).status, 200);
    assert.equal((await remove(root)).status, 200);
  });
});
