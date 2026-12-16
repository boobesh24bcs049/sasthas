import crypto from 'node:crypto';
import { Cart } from '../models/Cart.js';
import { Order } from '../models/Order.js';
import { cartSnapshot, loadCartProducts } from '../services/cartAvailability.js';
import { couponBreakdown, shippingFor } from '../services/pricingService.js';
import { finalizeOrder } from '../services/finalizeOrder.js';
import { getRazorpay } from '../config/razorpay.js';
import { success } from '../utils/apiResponse.js';

function safeEqual(actual, expected) { const a = Buffer.from(actual || ''); const b = Buffer.from(expected || ''); return a.length === b.length && crypto.timingSafeEqual(a, b); }
async function checkedCart(entries) {
  const snapshot = cartSnapshot(entries, await loadCartProducts(entries));
  if (snapshot.changes.removed || snapshot.changes.reduced) {
    throw Object.assign(new Error('Availability changed. Return to your bag and review the updated items.'), { statusCode: 409 });
  }
  return snapshot;
}
export function createOrderController(env) { return {
  create: async (req, res) => {
    const cart = await Cart.findOne({ user: req.user.id });
    if (!cart?.items.length) return res.status(422).json({ success: false, data: null, message: 'Your cart is empty' });
    const address = req.user.addresses.id(req.body.addressId);
    if (!address) return res.status(422).json({ success: false, data: null, message: 'Choose a saved shipping address' });
    const { items: checkedItems, subtotal } = await checkedCart(cart.items);
    const items = checkedItems.map(({ product, variant, qty }) => ({
      product: product.id, variantId: variant.id, sku: variant.sku, size: variant.size, color: variant.color,
      name: product.name, price: product.price, image: product.image, qty,
    }));
    const coupon = req.body.couponCode ? await couponBreakdown(req.body.couponCode, subtotal) : { valid: false, discount: 0 };
    if (req.body.couponCode && !coupon.valid) return res.status(422).json({ success: false, data: null, message: coupon.message });
    const shipping = shippingFor(subtotal - coupon.discount, env);
    const year = new Date().getFullYear();
    const count = await Order.countDocuments();
    const order = await Order.create({
      orderNumber: `SAS-${year}-${String(count + 1).padStart(4, '0')}`,
      user: req.user.id, items, shippingAddress: address.toObject(), subtotal,
      discount: coupon.discount, couponCode: coupon.valid ? coupon.code : undefined, shipping,
      total: Math.round((subtotal - coupon.discount + shipping) * 100) / 100,
      statusHistory: [{ status: 'placed', note: 'Order created', updatedBy: req.user.id, at: new Date() }],
    });
    return success(res, { status: 201, data: order, message: 'Order created' });
  },
  list: async (req, res) => success(res, { data: await Order.find({ user: req.user.id }).sort({ createdAt: -1 }).lean(), message: 'Orders retrieved' }),
  get: async (req, res) => { const order = await Order.findOne({ _id: req.params.id, user: req.user.id }).lean(); if (!order) return res.status(404).json({ success: false, data: null, message: 'Order not found' }); return success(res, { data: order, message: 'Order retrieved' }); },
  cancel: async (req, res) => { const order = await Order.findOne({ _id: req.params.id, user: req.user.id }); if (!order) return res.status(404).json({ success: false, data: null, message: 'Order not found' }); if (!['placed', 'confirmed'].includes(order.status)) return res.status(409).json({ success: false, data: null, message: 'This order can no longer be cancelled' }); order.status = 'cancelled'; order.statusHistory.push({ status: 'cancelled', note: 'Cancelled by customer', updatedBy: req.user.id, at: new Date() }); await order.save(); return success(res, { data: order, message: 'Order cancelled' }); },
  requestReturn: async (req, res) => { const order = await Order.findOne({ _id: req.params.id, user: req.user.id }); if (!order) return res.status(404).json({ success: false, data: null, message: 'Order not found' }); const days = Math.floor((Date.now() - new Date(order.updatedAt).getTime()) / 86400000); if (order.status !== 'delivered' || days > env.RETURN_WINDOW_DAYS) return res.status(422).json({ success: false, data: null, message: 'This order is outside the return window' }); order.status = 'return_requested'; order.returnReason = req.body.reason; order.returnRequestedAt = new Date(); order.statusHistory.push({ status: 'return_requested', note: req.body.note || req.body.reason, updatedBy: req.user.id, at: new Date() }); await order.save(); return success(res, { data: order, message: 'Return requested' }); },
  createPayment: async (req, res) => {
    const order = await Order.findOne({ _id: req.body.orderId, user: req.user.id });
    if (!order) return res.status(404).json({ success: false, data: null, message: 'Order not found' });
    if (order.paymentStatus === 'paid') return success(res, { data: { order }, message: 'Order already paid' });
    if (order.status !== 'placed' || !['pending', 'failed'].includes(order.paymentStatus)) {
      return res.status(409).json({ success: false, data: null, message: 'This order is no longer payable. Return to your bag to place a new order.' });
    }
    await checkedCart(order.items);
    const razorpay = getRazorpay(env);
    const providerOrder = order.razorpayOrderId
      ? await razorpay.orders.fetch(order.razorpayOrderId)
      : await razorpay.orders.create({ amount: Math.round(order.total * 100), currency: 'INR', receipt: order.orderNumber, notes: { localOrderId: String(order._id) } });
    if (providerOrder.status === 'paid') {
      return res.status(409).json({ success: false, data: null, message: 'Payment was received and is awaiting confirmation. Check your order history before retrying.' });
    }
    order.razorpayOrderId = providerOrder.id;
    await order.save();
    return success(res, { data: { providerOrder, order }, message: 'Payment order created' });
  },
  verify: async (req, res) => { const signed = `${req.body.razorpayOrderId}|${req.body.razorpayPaymentId}`; const expected = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(signed).digest('hex'); if (!safeEqual(req.body.razorpaySignature, expected)) return res.status(400).json({ success: false, data: null, message: 'Invalid payment signature' }); const order = await Order.findOne({ _id: req.body.orderId, user: req.user.id, razorpayOrderId: req.body.razorpayOrderId }); if (!order) return res.status(404).json({ success: false, data: null, message: 'Order not found' }); const finalized = await finalizeOrder(order._id, req.body.razorpayPaymentId, env); return success(res, { data: finalized, message: finalized.paymentStatus === 'paid' && finalized.status !== 'cancelled' ? 'Payment verified' : 'Payment requires refund review' }); },
}; }
export function paymentWebhook(env) { return async (req, res, next) => { try { if (!env.RAZORPAY_WEBHOOK_SECRET) return res.status(503).json({ success: false, data: null, message: 'Webhook is not configured' }); const signature = req.get('X-Razorpay-Signature'); const expected = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(req.body).digest('hex'); if (!safeEqual(signature, expected)) return res.status(400).json({ success: false, data: null, message: 'Invalid webhook signature' }); const event = JSON.parse(req.body.toString('utf8')); const payment = event.payload?.payment?.entity; const refund = event.payload?.refund?.entity; const entity = payment || refund; const order = payment?.order_id ? await Order.findOne({ razorpayOrderId: payment.order_id }) : refund?.payment_id ? await Order.findOne({ razorpayPaymentId: refund.payment_id }) : null; if (event.event === 'payment.captured' && order) await finalizeOrder(order._id, payment.id, env); if (event.event === 'payment.failed' && order) await Order.updateOne({ _id: order._id, status: 'placed', paymentStatus: 'pending' }, { $set: { paymentStatus: 'failed' } }); if (event.event === 'refund.created' && order) { order.refund.status = 'processing'; order.refund.razorpayRefundId = refund.id; order.refund.amount = (refund.amount || 0) / 100; await order.save(); } if (event.event === 'refund.processed' && order) { order.paymentStatus = 'refunded'; order.refund.status = 'succeeded'; order.refund.completedAt = new Date(); order.refund.razorpayRefundId = entity.id; await order.save(); } if (event.event === 'refund.failed' && order) { order.refund.status = 'failed'; order.refund.failureReason = refund.error_description || 'Refund failed'; order.refund.razorpayRefundId = refund.id; await order.save(); } return res.status(200).json({ success: true, data: null, message: 'Webhook accepted' }); } catch (error) { return next(error); } }; }
