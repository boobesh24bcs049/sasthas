import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { Coupon } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { getRazorpay } from '../config/razorpay.js';

export async function finalizeOrder(orderId, razorpayPaymentId, env) {
  const existing = await Order.findById(orderId);
  if (!existing) throw Object.assign(new Error('Order not found'), { statusCode: 404 });
  if (existing.paymentStatus === 'paid') return existing;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);
      if (order.paymentStatus === 'paid') return;
      for (const item of order.items) {
        const product = await Product.findById(item.product).session(session);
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
    const order = await Order.findById(orderId);
    order.status = 'cancelled'; order.refund = { ...order.refund.toObject?.(), status: 'processing', amount: order.total, requestedAt: new Date() }; order.statusHistory.push({ status: 'cancelled', note: 'Out of stock after payment', at: new Date() }); await order.save();
    if (order.razorpayPaymentId) { try { const refund = await getRazorpay(env).payments.refund(order.razorpayPaymentId, { amount: Math.round(order.total * 100) }); order.refund.razorpayRefundId = refund.id; await order.save(); } catch { /* webhook/reconciliation retains processing state */ } }
    return order;
  } finally { await session.endSession(); }
}
