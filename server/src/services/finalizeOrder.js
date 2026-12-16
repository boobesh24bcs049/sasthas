import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { Coupon } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { getRazorpay } from '../config/razorpay.js';
import { storefrontProductFilter } from './catalogVisibility.js';

export async function finalizeOrder(orderId, razorpayPaymentId, env) {
  const existing = await Order.findById(orderId);
  if (!existing) throw Object.assign(new Error('Order not found'), { statusCode: 404 });
  if (['paid', 'refunded'].includes(existing.paymentStatus) || ['requested', 'processing', 'succeeded'].includes(existing.refund?.status)) return existing;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);
      if (['paid', 'refunded'].includes(order.paymentStatus) || ['requested', 'processing', 'succeeded'].includes(order.refund?.status)) return;
      if (order.status !== 'placed') throw Object.assign(new Error('Order was cancelled before payment completed'), { code: 'OUT_OF_STOCK' });
      const visible = await storefrontProductFilter(undefined, session);
      for (const item of order.items) {
        const product = await Product.findOne({ _id: item.product, ...visible }).session(session);
        const variant = product?.variants.id(item.variantId);
        if (!variant || !variant.isActive || variant.stock < item.qty) throw Object.assign(new Error('Out of stock after payment'), { code: 'OUT_OF_STOCK' });
        variant.stock -= item.qty;
        product.totalStock = product.variants.filter((entry) => entry.isActive).reduce((sum, entry) => sum + entry.stock, 0);
        await product.save({ session });
      }
      order.paymentStatus = 'paid'; order.status = 'confirmed'; order.razorpayPaymentId = razorpayPaymentId;
      order.statusHistory.push({ status: 'confirmed', note: 'Payment captured', at: new Date() });
      await order.save({ session });
      if (order.couponCode) await Coupon.updateOne({ code: order.couponCode }, { $inc: { usedCount: 1 } }, { session });
      await Cart.deleteOne({ user: order.user }, { session });
    });
    return await Order.findById(orderId);
  } catch (error) {
    if (error.code !== 'OUT_OF_STOCK') throw error;
    const now = new Date();
    const order = await Order.findOneAndUpdate(
      { _id: orderId, paymentStatus: mongoose.trusted({ $in: ['pending', 'failed'] }), 'refund.status': mongoose.trusted({ $nin: ['requested', 'processing', 'succeeded'] }) },
      {
        $set: { status: 'cancelled', paymentStatus: 'paid', razorpayPaymentId, 'refund.status': 'requested', 'refund.requestedAt': now },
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
