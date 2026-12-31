import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { fixture, password } from './fixture.js';
import { getRazorpay } from '../src/config/razorpay.js';
import { User } from '../src/models/User.js';
import { Category } from '../src/models/Category.js';
import { Product } from '../src/models/Product.js';
import { Coupon } from '../src/models/Coupon.js';
import { Order } from '../src/models/Order.js';

const digest = (key, body) => createHmac('sha256', key).update(body).digest('hex');
const address = {
  label: 'Home', fullName: 'Test Shopper', phone: '9000000000', line1: '21 Example Road',
  city: 'Chennai', state: 'Tamil Nadu', pincode: '600001',
};

test('Phase 5 | local checkout, capture, returns and refunds', async (t) => {
  const { env, client } = await fixture(t, {
    RAZORPAY_KEY_ID: 'rzp_test_local', RAZORPAY_KEY_SECRET: password(), RAZORPAY_WEBHOOK_SECRET: password(),
  });
  // Only replace remote API calls. Signatures, raw body parsing and MongoDB transactions run normally.
  const gateway = getRazorpay(env);
  const captures = new Map();
  const refunds = [];
  t.mock.method(gateway.orders, 'create', async (fields) => ({ ...fields, id: 'order_' + randomUUID(), status: 'created' }));
  t.mock.method(gateway.payments, 'fetch', async (id) => captures.get(id));
  t.mock.method(gateway.payments, 'refund', async (id, { amount }) => {
    const refund = { id: 'rfnd_' + randomUUID(), amount, currency: 'INR', payment_id: id };
    refunds.push(refund);
    return refund;
  });

  const category = await Category.create({ name: 'Blouses', slug: 'blouses' });
  const product = async (sku, stock) => Product.create({
    name: sku, slug: sku, category: category.id, price: 2400, salePrice: 2000,
    description: 'Sample blouse for checkout', variants: [{ sku, size: 'S', color: 'Blue', stock }],
  });
  const blouse = await product('blue', 12);
  await Coupon.create({ code: 'WELCOME10', type: 'percent', value: 10, minOrderAmount: 999, maxDiscount: 300 });
  const post = (actor, path, body, method = 'POST') => actor.request(path, { method, body });
  let nextPhone = 9000000200;
  async function shopper() {
    const actor = client();
    await actor.request('/auth/me');
    const account = await actor.signup({ phone: String(nextPhone++), password: password(), name: 'Buyer' });
    assert.equal(account.status, 201);
    const saved = await post(actor, '/users/addresses', address);
    return { ...actor, user: account.data.id, addressId: saved.data[0]._id };
  }
  const admin = await shopper();
  await User.updateOne({ _id: admin.user }, { $set: { role: 'admin' } });
  const updateStatus = (order, status, fields = {}) => post(admin, '/admin/orders/' + order._id + '/status', { status, ...fields }, 'PUT');
  async function dispatch(order, trackingNumber) {
    assert.equal((await updateStatus(order, 'confirmed')).status, 200);
    assert.equal((await updateStatus(order, 'packed')).status, 200);
    assert.equal((await updateStatus(order, 'shipped', { carrier: 'Courier', trackingNumber })).status, 200);
  }
  async function add(actor, item, qty = 1) {
    const response = await post(actor, '/cart', { productId: item.id, variantId: item.variants[0].id, qty });
    assert.equal(response.status, 201, response.message);
  }
  async function prepare(actor, couponCode) {
    const { data: quote } = await actor.request('/orders/quote' + (couponCode ? '?couponCode=' + couponCode : ''));
    const result = await post(actor, '/orders', { addressId: actor.addressId, couponCode });
    assert.equal(result.status, 201, result.message);
    const order = result.data;
    assert.equal(order.total, quote.total);
    const checkout = await post(actor, '/payment/create-order', { orderId: order._id });
    assert.equal(checkout.status, 200, checkout.message);
    const provider = checkout.data.providerOrder;
    assert.equal(provider.amount, order.total * 100);
    const payment = { id: 'pay_' + randomUUID(), order_id: provider.id, status: 'captured', currency: 'INR', amount: provider.amount, method: 'upi' };
    captures.set(payment.id, payment);
    const verify = () => post(actor, '/payment/verify', {
      orderId: order._id, razorpayOrderId: provider.id, razorpayPaymentId: payment.id,
      razorpaySignature: digest(env.RAZORPAY_KEY_SECRET, provider.id + '|' + payment.id),
    });
    return { order, payment, verify };
  }
  async function webhook(event, entity) {
    const raw = JSON.stringify({ event, payload: { [event.split('.')[0]]: { entity } } }, null, 2);
    const response = await client().request('/payment/webhook', {
      raw, method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': digest(env.RAZORPAY_WEBHOOK_SECRET, raw) },
    });
    assert.equal(response.status, 200, response.message);
  }
  const stock = async (item) => (await Product.findById(item.id)).totalStock;

  await t.test('a valid promotion rejects an unknown code and totals below its minimum', async () => {
    const customer = await shopper();
    const accessory = await Product.create({
      name: 'Trial accessory', slug: 'trial-accessory', category: category.id, price: 599,
      description: 'Sample accessory for minimum order testing',
      variants: [{ sku: 'TRIAL-ONE', size: 'One Size', color: 'Ivory', stock: 4 }],
    });
    await add(customer, accessory);
    assert.equal((await customer.request('/orders/quote?couponCode=WELCOME10')).status, 422);
    assert.equal((await customer.request('/orders/quote?couponCode=UNKNOWN')).status, 422);
    assert.equal((await customer.request('/orders/quote')).data.discount, 0);
  });

  await t.test('payment capture commits once, then delivery, return and asynchronous refund', async () => {
    const customer = await shopper();
    await add(customer, blouse, 2);
    const { payment, order, verify } = await prepare(customer, 'welcome10');
    assert.deepEqual([order.subtotal, order.discount, order.shipping, order.total], [4000, 300, 0, 3700]);
    assert.equal(await stock(blouse), 12);
    payment.status = 'authorized';
    assert.equal((await verify()).status, 202);
    assert.equal(await stock(blouse), 12);
    payment.status = 'captured';
    const paid = await verify();
    assert.equal(paid.status, 200, paid.message);
    assert.equal(paid.data.status, 'placed');
    assert.equal(paid.data.paymentStatus, 'paid');
    assert.equal(paid.data.razorpayPaymentMethod, 'upi');
    await webhook('payment.captured', payment);
    assert.equal(await stock(blouse), 10);
    assert.equal((await Coupon.findOne()).usedCount, 1);
    assert.equal((await customer.request('/cart')).data.items.length, 0);
    const path = '/orders/' + order._id;
    const updatedAddress = await post(customer, '/users/addresses/' + customer.addressId, { ...address, line1: '50 Other Road' }, 'PUT');
    assert.equal(updatedAddress.status, 200);
    assert.equal((await customer.request(path)).data.shippingAddress.line1, address.line1);
    const manage = '/admin' + path;
    const search = await admin.request('/admin/orders?search=Buyer');
    assert.equal(search.data[0]._id, order._id);
    assert.equal(search.data[0].refund.status, 'none');
    assert.equal(search.data[0].shippingAddress, undefined);
    assert.equal(search.data[0].razorpayPaymentId, undefined);
    assert.equal((await admin.request(manage)).data.shippingAddress.line1, address.line1);
    const dashboard = (await admin.request('/admin/stats')).data;
    assert.equal(dashboard.revenue, 3700);
    assert.equal(dashboard.pendingOrders, 1);
    const saleDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date(order.createdAt));
    assert.equal(dashboard.salesTrend.find((day) => day.date === saleDay).revenue, 3700);
    assert.equal((await updateStatus(order, 'packed')).status, 409);
    assert.equal((await updateStatus(order, 'confirmed')).data.status, 'confirmed');
    assert.equal((await updateStatus(order, 'shipped', { carrier: 'Courier', trackingNumber: 'TEST123' })).status, 409);
    assert.equal((await updateStatus(order, 'packed')).data.status, 'packed');
    assert.equal((await admin.request('/admin/stats')).data.pendingOrders, 1);
    assert.equal((await post(customer, path + '/cancel', {}, 'PUT')).status, 409);
    assert.equal((await updateStatus(order, 'shipped')).status, 422);
    assert.equal((await updateStatus(order, 'shipped', { carrier: 'Courier', trackingNumber: 'TEST123' })).status, 200);
    assert.equal((await updateStatus(order, 'delivered')).status, 409);
    assert.equal((await updateStatus(order, 'out_for_delivery')).data.status, 'out_for_delivery');
    const failed = await updateStatus(order, 'delivery_failed', { note: 'Recipient unavailable' });
    assert.equal(failed.data.status, 'delivery_failed');
    assert.ok(failed.data.shipment.deliveryFailedAt);
    assert.equal(failed.data.statusHistory.at(-1).note, 'Recipient unavailable');
    assert.equal((await admin.request('/admin/orders?status=delivery_failed')).data[0]._id, order._id);
    assert.equal((await updateStatus(order, 'delivered')).status, 409);
    const retry = await updateStatus(order, 'out_for_delivery');
    assert.equal(retry.data.status, 'out_for_delivery');
    assert.equal(retry.data.shipment.trackingNumber, 'TEST123');
    assert.ok(retry.data.shipment.outForDeliveryAt);
    assert.ok(Date.parse(retry.data.shipment.outForDeliveryAt) >= Date.parse(failed.data.shipment.deliveryFailedAt));
    const tracking = (await customer.request(path)).data;
    assert.equal(tracking.status, 'out_for_delivery');
    assert.equal(tracking.canReturn, false);
    assert.equal(tracking.shipment.shippedAt, failed.data.shipment.shippedAt);
    assert.deepEqual(tracking.statusHistory.slice(-3).map(({ status }) => status), ['out_for_delivery', 'delivery_failed', 'out_for_delivery']);
    assert.equal((await updateStatus(order, 'delivered')).status, 200);
    assert.equal((await customer.request(path)).data.canReturn, true);
    assert.equal((await post(customer, path + '/return', { reason: 'Fit' })).status, 200);
    assert.equal((await post(admin, manage + '/return', { decision: 'approve', note: 'Accepted' }, 'PUT')).data.status, 'returned');
    const refund = await post(admin, manage + '/refund');
    assert.equal(refund.status, 202, refund.message);
    assert.equal((await post(admin, manage + '/refund')).status, 409);
    await webhook('refund.created', refunds[0]);
    assert.equal((await customer.request(path)).data.paymentStatus, 'paid');
    await webhook('refund.processed', refunds[0]);
    assert.equal((await customer.request(path)).data.paymentStatus, 'refunded');
  });

  await t.test('webhook records payment after tab closes and delivery time controls returns', async () => {
    const customer = await shopper();
    await add(customer, blouse);
    const { order, payment } = await prepare(customer, 'WELCOME10');
    assert.equal(order.shipping, 99);
    await webhook('payment.failed', { ...payment, status: 'failed' });
    const path = '/orders/' + order._id;
    assert.equal((await customer.request(path)).data.paymentStatus, 'failed');
    await webhook('payment.captured', payment);
    const captured = (await customer.request(path)).data;
    assert.equal(captured.status, 'placed');
    assert.equal(captured.razorpayPaymentMethod, 'upi');
    assert.equal(await stock(blouse), 9);
    await Order.updateOne({ _id: order._id }, { $set: {
      status: 'delivered', 'shipment.deliveredAt': new Date(Date.now() - env.RETURN_WINDOW_DAYS * 86400000 - 1000),
    } });
    assert.equal((await customer.request(path)).data.canReturn, false);
    assert.equal((await post(customer, path + '/return', { reason: 'Size' })).status, 422);
  });

  await t.test('last unit race rolls back every line and requests one full refund', async () => {
    const last = await product('gold', 1);
    const buyers = await Promise.all([shopper(), shopper()]);
    const orders = await Promise.all(buyers.map(async (actor) => {
      await add(actor, blouse);
      await add(actor, last);
      return prepare(actor, 'WELCOME10');
    }));
    const before = refunds.length;
    const results = await Promise.all(orders.map(({ verify }) => verify()));
    assert.deepEqual(results.map((r) => r.status), [200, 200]);
    assert.deepEqual(results.map((r) => r.data.status).sort(), ['cancelled', 'placed']);
    const cancelled = results.find((r) => r.data.status === 'cancelled').data;
    assert.equal(cancelled.refund.status, 'processing');
    assert.equal(cancelled.paymentStatus, 'paid');
    assert.equal(cancelled.statusHistory.at(-1).note, 'Out of stock after payment');
    assert.equal(refunds.length, before + 1);
    assert.equal(refunds.at(-1).amount, cancelled.total * 100);
    assert.equal(await stock(last), 0);
    assert.equal((await Product.findById(last.id)).variants[0].stock, 0);
    assert.equal(await stock(blouse), 8);
    assert.equal((await Coupon.findOne()).usedCount, 3);
  });

  await t.test('only paid orders can be confirmed, and cancellation restores paid stock before dispatch', async () => {
    const customer = await shopper();
    const before = await stock(blouse);
    await add(customer, blouse);
    const first = await prepare(customer);
    assert.equal((await updateStatus(first.order, 'confirmed')).status, 409);
    assert.equal((await post(customer, '/orders/' + first.order._id + '/cancel', {}, 'PUT')).status, 200);
    assert.equal(await stock(blouse), before);
    const second = await prepare(customer);
    assert.equal((await second.verify()).data.status, 'placed');
    assert.equal(await stock(blouse), before - 1);
    assert.equal((await post(customer, '/orders/' + second.order._id + '/cancel', {}, 'PUT')).status, 200);
    assert.equal(await stock(blouse), before);

    await add(customer, blouse);
    const third = await prepare(customer);
    await third.verify();
    assert.equal((await updateStatus(third.order, 'confirmed')).status, 200);
    assert.equal((await updateStatus(third.order, 'packed')).status, 200);
    const path = '/admin/orders/' + third.order._id;
    assert.equal((await post(admin, path + '/refund')).status, 202);
    assert.equal((await updateStatus(third.order, 'shipped', { carrier: 'Courier', trackingNumber: 'TEST123' })).status, 409);
    assert.equal((await updateStatus(third.order, 'cancelled')).status, 200);
    assert.equal(await stock(blouse), before);
  });

  await t.test('a parcel already shipped can be marked delivered after a refund', async () => {
    const customer = await shopper();
    await add(customer, blouse);
    const { order, verify } = await prepare(customer);
    await verify();
    const path = '/admin/orders/' + order._id;
    await dispatch(order, 'TEST456');
    assert.equal((await post(admin, path + '/refund')).status, 202);
    await webhook('refund.processed', refunds.at(-1));
    assert.equal((await updateStatus(order, 'out_for_delivery')).status, 200);
    const delivered = await updateStatus(order, 'delivered');
    assert.equal(delivered.status, 200);
    assert.equal(delivered.data.paymentStatus, 'refunded');
    assert.ok(delivered.data.shipment.deliveredAt);
  });

  await t.test('an admin can cancel a failed delivery when the parcel returns and restock it once', async () => {
    const customer = await shopper();
    const item = await product('returned-parcel', 4);
    await add(customer, item);
    const { order, verify } = await prepare(customer);
    await verify();
    await dispatch(order, 'TEST789');
    assert.equal((await updateStatus(order, 'out_for_delivery')).status, 200);
    assert.equal((await updateStatus(order, 'delivery_failed')).status, 200);
    assert.equal(await stock(item), 3);
    assert.equal((await post(customer, '/orders/' + order._id + '/cancel', {}, 'PUT')).status, 409);
    const returns = await Promise.all([updateStatus(order, 'cancelled'), updateStatus(order, 'cancelled')]);
    assert.deepEqual(returns.map(({ status }) => status).sort(), [200, 409]);
    const returned = returns.find(({ status }) => status === 200).data;
    assert.equal(returned.status, 'cancelled');
    assert.equal(returned.statusHistory.at(-1).note, 'Parcel returned to store');
    assert.equal(returned.shipment.trackingNumber, 'TEST789');
    assert.equal(await stock(item), 4);
  });

  await t.test('restocking an approved return respects discontinued sizes and duplicate decisions', async () => {
    const customer = await shopper();
    const item = await product('satin', 3);
    await add(customer, item, 2);
    const { order, verify } = await prepare(customer);
    await verify();
    await Order.updateOne({ _id: order._id }, { $set: { status: 'return_requested' } });
    await Product.updateOne({ _id: item.id }, { $set: { 'variants.0.isActive': false, totalStock: 0 } });
    const approve = () => post(admin, '/admin/orders/' + order._id + '/return', {
      decision: 'approve', note: 'Received', restockItems: true,
    }, 'PUT');
    assert.equal((await approve()).status, 200);
    assert.equal((await approve()).status, 409);
    const saved = await Product.findById(item.id);
    assert.equal(saved.totalStock, 0);
    assert.equal(saved.variants[0].stock, 3);
  });
});

test('admin shipping rates apply to fresh quotes and orders without changing saved totals', async (t) => {
  const { client } = await fixture(t, {
    RAZORPAY_KEY_ID: 'rzp_test_local', RAZORPAY_KEY_SECRET: password(), RAZORPAY_WEBHOOK_SECRET: password(),
    SHIPPING_FLAT_RATE: '79', FREE_SHIPPING_THRESHOLD: '1999',
  });
  async function register(name, phone) {
    const actor = client();
    await actor.request('/auth/me');
    const account = await actor.signup({ name, phone, password: password() });
    assert.equal(account.status, 201);
    return { ...actor, id: account.data.id };
  }
  const admin = await register('Manager', '9000000820');
  await User.updateOne({ _id: admin.id }, { role: 'admin' });
  const customer = await register('Shopper', '9000000821');
  const post = (path, body) => customer.request(path, { method: 'POST', body });
  const savedAddress = await post('/users/addresses', address);
  assert.equal(savedAddress.status, 201);
  const category = await Category.create({ name: 'Blouses', slug: 'blouses' });
  const product = await Product.create({
    name: 'Shipping test blouse', slug: 'shipping-test-blouse', category: category.id, price: 2000,
    description: 'Sample blouse for shipping tests', variants: [{ sku: 'SHIP-S', size: 'S', color: 'Blue', stock: 3 }],
  });
  assert.equal((await post('/cart', { productId: product.id, variantId: product.variants[0].id, qty: 1 })).status, 201);
  await Coupon.create({ code: 'WELCOME10', type: 'percent', value: 10 });
  const settingsPath = '/admin/shipping';
  const setRates = (body) => admin.request(settingsPath, { method: 'PUT', body });
  const newOrder = () => post('/orders', { addressId: savedAddress.data[0]._id, couponCode: 'WELCOME10' });
  const defaults = { flatRate: 79, freeShippingThreshold: 1999 };
  assert.deepEqual((await admin.request(settingsPath)).data, defaults);
  assert.equal((await client().request(settingsPath)).status, 401);
  assert.equal((await customer.request(settingsPath)).status, 403);
  assert.equal((await customer.request(settingsPath, { method: 'PUT', body: defaults })).status, 403);
  assert.equal((await admin.request(settingsPath, { method: 'PUT', body: defaults, headers: { 'X-CSRF-Token': undefined } })).status, 403);
  assert.equal((await setRates({ ...defaults, flatRate: -1 })).status, 422);
  assert.equal((await setRates({ ...defaults, flatRate: 149.555 })).status, 422);
  assert.equal((await setRates({ flatRate: 150 })).status, 422);
  assert.deepEqual((await admin.request(settingsPath)).data, defaults);

  const original = await newOrder();
  assert.equal(original.status, 201);
  assert.equal(original.data.shipping, 79);
  const rates = { flatRate: 149.55, freeShippingThreshold: 2000 };
  assert.equal((await setRates(rates)).status, 200);
  assert.deepEqual((await admin.request(settingsPath)).data, rates);
  assert.equal((await customer.request('/orders/quote')).data.shipping, 0);
  const discounted = (await customer.request('/orders/quote?couponCode=WELCOME10')).data;
  assert.equal(discounted.shipping, 149.55);
  assert.equal(discounted.total, 1949.55);
  const revised = await newOrder();
  assert.equal(revised.status, 201);
  assert.equal(revised.data.total, discounted.total);
  assert.equal((await setRates({ flatRate: 0, freeShippingThreshold: 0 })).status, 200);
  assert.equal((await customer.request('/orders/quote?couponCode=WELCOME10')).data.shipping, 0);
  assert.equal((await customer.request('/orders/' + original.data._id)).data.shipping, 79);
  assert.equal((await customer.request('/orders/' + revised.data._id)).data.shipping, 149.55);
});
