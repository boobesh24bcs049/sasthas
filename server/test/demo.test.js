import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fixture, password } from './fixture.js';
import { User } from '../src/models/User.js';
import { CatalogImage } from '../src/models/CatalogImage.js';
import { Coupon } from '../src/models/Coupon.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { glb } from './media.js';

test('Demo storefront with no provider credentials', async (t) => {
  const { base, client } = await fixture(t, { DEMO_MODE: 'true' });
  const post = (actor, path, body) => actor.request(path, { method: 'POST', body });
  async function register(name, phone) {
    const actor = client();
    await actor.request('/auth/me');
    const account = await actor.signup({ name, phone, password: password() });
    assert.equal(account.status, 201);
    return { ...actor, id: account.data.id };
  }
  const admin = await register('Manager', '9000000300');
  await User.updateOne({ _id: admin.id }, { $set: { role: 'admin' } });
  const shopper = await register('Customer', '9000000301');
  const upload = (actor, bytes, filename = 'photo.jpg', type = 'image/jpeg') => {
    const raw = new FormData();
    raw.set('file', new Blob([bytes], { type }), filename);
    return actor.request('/admin/products/upload', { method: 'POST', raw });
  };
  const bytes = await readFile(new URL('../../client/public/editorial/blouses.webp', import.meta.url));
  const photo = await upload(admin, bytes);
  assert.equal(photo.status, 201, photo.message);
  const url = photo.data.url;
  await t.test('validated photos round-trip, deduplicate and support public caching', async () => {
    assert.match(url, /^\/api\/images\/[0-9a-f]{64}$/);
    assert.equal((await upload(shopper, bytes)).status, 403);
    assert.equal((await upload(admin, Buffer.from('invalid'))).status, 422);
    assert.equal((await upload(admin, bytes)).data.url, url);
    assert.equal(await CatalogImage.countDocuments(), 1);
    const response = await fetch(base + url);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/webp');
    assert.match(response.headers.get('cache-control'), /immutable/);
    assert.ok(bytes.equals(Buffer.from(await response.arrayBuffer())));
    const etag = response.headers.get('etag');
    const head = await fetch(base + url, { method: 'HEAD' });
    assert.equal(head.headers.get('content-length'), String(bytes.length));
    assert.equal(head.headers.get('etag'), etag);
    const revalidated = await fetch(base + url, { headers: { 'If-None-Match': etag, 'Cache-Control': 'max-age=0' } });
    assert.equal(revalidated.status, 304);
    assert.equal((await revalidated.arrayBuffer()).byteLength, 0);
    const missing = await fetch(base + '/api/images/' + '0'.repeat(64), { method: 'HEAD' });
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get('cache-control'), 'no-store');
    assert.equal((await fetch(base + '/api/images/' + '0'.repeat(64))).status, 404);
    assert.equal((await fetch(base + '/api/images/bad-id')).status, 422);
  });

  const modelBytes = glb();
  const model = await upload(admin, modelBytes, 'blouse.glb', 'model/gltf-binary');
  assert.equal(model.status, 201, model.message);
  assert.equal(model.data.resourceType, 'raw');
  assert.match(model.data.url, /^\/api\/models\/[0-9a-f]{64}$/);
  const modelResponse = await fetch(base + model.data.url);
  assert.equal(modelResponse.status, 200);
  assert.equal(modelResponse.headers.get('content-type'), 'model/gltf-binary');
  assert.ok(modelBytes.equals(Buffer.from(await modelResponse.arrayBuffer())));

  const category = await post(admin, '/admin/categories', { name: 'Silks', banner: photo.data });
  assert.equal(category.status, 201, category.message);
  const product = await post(admin, '/admin/products', {
    name: 'Mint Silk', description: 'Hand embroidered blouse', category: category.data.id,
    images: [{ ...photo.data, color: 'Mint' }], modelUrl: model.data.url, price: 2500,
    variants: [{ sku: 'MINT-S', color: 'Mint', size: 'S', stock: 4 }],
  });
  assert.equal(product.status, 201, product.message);
  assert.equal((await shopper.request('/categories')).data[0].banner.url, url);
  assert.equal((await shopper.request('/products/mint-silk')).data.images[0].url, url);
  assert.equal((await shopper.request('/products/mint-silk')).data.modelUrl, model.data.url);
  const item = { productId: product.data.id, variantId: product.data.variants[0]._id, qty: 1 };
  await Coupon.create({ code: 'DEMO10', type: 'percent', value: 10, usageLimit: 1 });
  assert.equal((await post(shopper, '/cart', item)).status, 201);

  await t.test('invalid coupon leaves the cart, stock and order history unchanged', async () => {
    assert.equal((await post(shopper, '/orders', { couponCode: 'INVALID' })).status, 422);
    assert.equal((await shopper.request('/cart')).data.items.length, 1);
    assert.equal((await Product.findById(item.productId)).totalStock, 4);
    assert.equal(await Order.countDocuments(), 0);
  });

  await t.test('one cart commits once, keeps its image and never becomes paid revenue', async () => {
    const { data: quote } = await shopper.request('/orders/quote?couponCode=demo10');
    assert.equal(quote.demoMode, true);
    assert.equal(quote.checkoutKey, null);
    const submit = () => post(shopper, '/orders', { couponCode: 'demo10', total: 1, paymentStatus: 'paid' });
    const attempts = await Promise.all([submit(), submit()]);
    assert.deepEqual(attempts.map((result) => result.status).sort(), [201, 422]);
    const order = attempts.find((result) => result.status === 201).data;
    assert.equal(order.paymentStatus, 'demo');
    assert.equal(order.status, 'confirmed');
    assert.equal(order.total, 2250);
    assert.equal(order.items[0].image, url);
    const history = await shopper.request('/orders');
    assert.equal(history.data.length, 1);
    assert.deepEqual(history.data[0].items, [{ name: order.items[0].name, image: url }]);
    assert.deepEqual(Object.keys(history.data[0]).sort(),
      ['_id', 'createdAt', 'items', 'orderNumber', 'paymentStatus', 'status', 'total']);
    assert.equal((await shopper.request('/orders/' + order._id)).data.items[0].qty, order.items[0].qty);
    assert.deepEqual((await admin.request('/orders')).data, []);
    assert.equal(order.razorpayPaymentId, undefined);
    assert.equal((await shopper.request('/cart')).data.items.length, 0);
    assert.equal((await Product.findById(item.productId)).totalStock, 3);
    assert.equal((await Coupon.findOne()).usedCount, 1);
    assert.equal(await Order.countDocuments(), 1);
    const dashboard = (await admin.request('/admin/stats')).data;
    assert.equal(dashboard.revenue, 0);
    assert.equal(dashboard.pendingOrders, 0);
    assert.equal(dashboard.orderCount, 1);
    assert.equal(dashboard.recentOrders[0].paymentStatus, 'demo');
    assert.equal((await admin.request('/admin/orders/' + order._id)).data.demoMode, true);
    assert.equal((await post(admin, '/admin/orders/' + order._id + '/refund', {})).status, 409);
    assert.equal((await post(shopper, '/payment/create-order', { orderId: order._id })).status, 409);
  });

  await t.test('cancelling from both portals concurrently restores the purchased size only once', async () => {
    const order = await Order.findOne();
    const [customer, manager] = await Promise.all([
      shopper.request('/orders/' + order.id + '/cancel', { method: 'PUT' }),
      admin.request('/admin/orders/' + order.id + '/status', { method: 'PUT', body: { status: 'cancelled' } }),
    ]);
    assert.deepEqual([customer.status, manager.status].sort(), [200, 409]);
    const saved = await Product.findById(item.productId);
    assert.equal(saved.totalStock, 4);
    assert.equal(saved.variants[0].stock, 4);
    const result = await Order.findById(order.id);
    assert.equal(result.status, 'cancelled');
    assert.equal(result.statusHistory.filter((entry) => entry.status === 'cancelled').length, 1);
  });

  await t.test('demo delivery stages are tracked without enabling payment, returns, or reviews', async () => {
    const saved = await admin.request('/admin/shipping', { method: 'PUT', body: { flatRate: 129.5, freeShippingThreshold: 3000 } });
    assert.equal(saved.status, 200);
    await post(shopper, '/cart', item);
    assert.equal((await shopper.request('/orders/quote')).data.shipping, 129.5);
    const created = await post(shopper, '/orders', {});
    assert.equal(created.status, 201);
    assert.equal(created.data.shipping, 129.5);
    const path = '/orders/' + created.data._id;
    const update = (status, fields = {}) => admin.request('/admin' + path + '/status', { method: 'PUT', body: { status, ...fields } });
    assert.equal((await update('packed')).status, 200);
    assert.equal((await update('shipped', { carrier: 'Test courier', trackingNumber: 'DEMO123' })).status, 200);
    assert.equal((await update('out_for_delivery')).status, 200);
    assert.equal((await update('delivered')).status, 200);
    const delivered = (await shopper.request(path)).data;
    assert.equal(delivered.paymentStatus, 'demo');
    assert.equal(delivered.shipment.trackingNumber, 'DEMO123');
    assert.equal(delivered.canReturn, false);
    assert.equal((await post(shopper, path + '/return', { reason: 'Incorrect size' })).status, 422);
    assert.equal((await shopper.request('/products/' + item.productId)).data.canReview, false);
    assert.equal((await post(shopper, '/products/' + item.productId + '/reviews', { rating: 5, comment: 'Demo review' })).status, 403);
    assert.equal((await post(admin, '/admin' + path + '/refund', {})).status, 409);
    assert.equal((await admin.request('/admin/stats')).data.revenue, 0);
  });
});
