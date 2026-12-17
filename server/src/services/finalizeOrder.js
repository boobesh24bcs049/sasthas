import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { Coupon } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { getRazorpay } from '../config/razorpay.js';
import { storefrontProductFilter } from './catalogVisibility.js';
import { quoteOrder } from './orderPricing.js';

// Call only within the transaction that confirms the order.
async function commitOrderItems(order, session) {
  const visible = await storefrontProductFilter(undefined, session);
  for (const item of order.items) {
    const result = await Product.updateOne({
      _id: item.product, ...visible,
      variants: mongoose.trusted({
        $elemMatch: { _id: item.variantId, isActive: true, stock: { $gte: item.qty } },
      }),
    }, { $inc: { 'variants.$.stock': -item.qty, totalStock: -item.qty } }, { session });
    if (!result.matchedCount) {
      throw Object.assign(new Error('Out of stock after payment'), { statusCode: 409, code: 'OUT_OF_STOCK' });
    }
  }
  if (order.couponCode) {
    const coupon = await Coupon.updateOne({
      code: order.couponCode,
      $or: [{ usageLimit: null }, { $expr: mongoose.trusted({ $lt: ['$usedCount', '$usageLimit'] }) }],
    }, { $inc: { usedCount: 1 } }, { session });
    if (!coupon.matchedCount) {
      throw Object.assign(new Error('Coupon no longer available after payment'), { statusCode: 409, code: 'COUPON_UNAVAILABLE' });
    }
  }
  await Cart.deleteOne({ user: order.user }, { session });
}

export async function createDemoOrder(user, couponCode, orderNumber, env) {
  if (!env.DEMO_MODE) throw Object.assign(new Error('Demo checkout is disabled'), { statusCode: 409 });
  return mongoose.connection.transaction(async (session) => {
    const quote = await quoteOrder(user.id, couponCode, env, session);
    const order = new Order({
      ...quote, user: user.id, orderNumber: 'DEMO-' + orderNumber,
      paymentStatus: 'demo', status: 'confirmed',
      shippingAddress: { fullName: user.name, line1: 'Demo order. No shipment.' },
      statusHistory: [{ status: 'confirmed', note: 'Demo checkout completed. No money was charged.', updatedBy: user.id }],
    });
    await commitOrderItems(order, session);
    return order.save({ session });
  });
}

export async function finalizeOrder(orderId, razorpayPaymentId, env, method) {
  const payment = { razorpayPaymentId };
  if (typeof method === 'string' && /^[a-z_]{1,32}$/.test(method)) payment.razorpayPaymentMethod = method;
  const existing = await Order.findById(orderId);
  if (!existing) throw Object.assign(new Error('Order not found'), { statusCode: 404 });
  if (['paid', 'refunded'].includes(existing.paymentStatus) || ['requested', 'processing', 'succeeded'].includes(existing.refund?.status)) return existing;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);
      if (['paid', 'refunded'].includes(order.paymentStatus) || ['requested', 'processing', 'succeeded'].includes(order.refund?.status)) return;
      if (order.status !== 'placed') throw Object.assign(new Error('Order was cancelled before payment completed'), { code: 'OUT_OF_STOCK' });
      await commitOrderItems(order, session);
      order.set({ ...payment, paymentStatus: 'paid', status: 'confirmed' });
      order.statusHistory.push({ status: 'confirmed', note: 'Payment captured', at: new Date() });
      await order.save({ session });
    });
    return await Order.findById(orderId);
  } catch (error) {
    if (!['OUT_OF_STOCK', 'COUPON_UNAVAILABLE'].includes(error.code)) throw error;
    const now = new Date();
    const order = await Order.findOneAndUpdate(
      { _id: orderId, paymentStatus: mongoose.trusted({ $in: ['pending', 'failed'] }), 'refund.status': mongoose.trusted({ $nin: ['requested', 'processing', 'succeeded'] }) },
      {
        $set: { ...payment, status: 'cancelled', paymentStatus: 'paid', 'refund.status': 'requested', 'refund.requestedAt': now },
        $push: { statusHistory: { status: 'cancelled', note: error.message, at: now } },
      },
      { returnDocument: 'after' },
    );
    if (!order) return Order.findById(orderId);
    try {
      const refund = await getRazorpay(env).payments.refund(razorpayPaymentId, { amount: Math.round(order.total * 100) });
      await Order.updateOne({ _id: orderId, 'refund.status': 'requested' }, {
        $set: { 'refund.status': 'processing', 'refund.amount': order.total, 'refund.razorpayRefundId': refund.id },
      });
    } catch (reason) {
      if (reason.statusCode === 503 || (reason.statusCode >= 400 && reason.statusCode < 500)) {
        await Order.updateOne({ _id: orderId, 'refund.status': 'requested' }, {
          $set: { 'refund.status': 'failed', 'refund.failureReason': 'Payment gateway could not initiate the refund' },
        });
      }
    }
    return Order.findById(orderId);
  } finally { await session.endSession(); }
}
