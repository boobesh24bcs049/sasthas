import mongoose from 'mongoose';
import { Coupon } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { success } from '../utils/apiResponse.js';
import { ADMIN_CANCELLABLE_ORDER_STATUSES, LOW_STOCK_THRESHOLD, UNDISPATCHED_ORDER_STATUSES } from '../config/constants.js';
import { getRazorpay } from '../config/razorpay.js';
import { cancelOrder, resolveReturn } from '../services/orderStock.js';

const money = (value) => Number(value || 0);
const blockedRefunds = ['requested', 'processing', 'succeeded'];
const orderTransitions = {
  placed: ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery'],
  out_for_delivery: ['delivered', 'delivery_failed'],
  delivery_failed: ['out_for_delivery', 'cancelled'],
};
const storeTimeZone = 'Asia/Kolkata';
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function stats(req, res) {
  // The dashboard shows Indian calendar days, including orders after midnight IST.
  const dateLabel = new Intl.DateTimeFormat('sv-SE', { timeZone: storeTimeZone });
  const today = new Date(dateLabel.format(new Date()) + 'T00:00:00+05:30');
  const since = new Date(today); since.setUTCDate(since.getUTCDate() - 29);
  const [counts, lowStock, recentOrders, salesTrend] = await Promise.all([
    Order.aggregate([{ $group: {
      _id: '$status', count: { $sum: 1 },
      revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
      pending: { $sum: { $cond: [{ $and: [
        { $in: ['$status', UNDISPATCHED_ORDER_STATUSES] },
        { $in: ['$paymentStatus', ['pending', 'paid']] },
        { $not: [{ $in: ['$refund.status', blockedRefunds] }] },
      ] }, 1, 0] } },
    } }]),
    Product.aggregate([{ $match: { isActive: true } }, { $unwind: '$variants' }, { $match: { 'variants.isActive': true, 'variants.stock': { $lte: LOW_STOCK_THRESHOLD } } }, { $project: { _id: 1, name: 1, slug: 1, variant: '$variants' } }, { $sort: { 'variant.stock': 1 } }, { $limit: 10 }]),
    Order.find().select('orderNumber user total status paymentStatus createdAt').sort({ createdAt: -1, _id: -1 }).limit(8).populate('user', 'name').lean(),
    Order.aggregate([{ $match: { createdAt: { $gte: since }, paymentStatus: 'paid' } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: storeTimeZone } }, revenue: { $sum: '$total' }, orders: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
  ]);
  const ordersByStatus = Object.fromEntries(counts.map(({ _id, count }) => [_id, count]));
  const orderCount = counts.reduce((sum, row) => sum + row.count, 0);
  const revenue = counts.reduce((sum, row) => sum + money(row.revenue), 0);
  const pendingOrders = counts.reduce((sum, row) => sum + row.pending, 0);
  const salesByDay = new Map(salesTrend.map((item) => [item._id, item]));
  const completeSalesTrend = Array.from({ length: 30 }, (_, index) => {
    const day = new Date(since); day.setUTCDate(since.getUTCDate() + index);
    const date = dateLabel.format(day); const item = salesByDay.get(date);
    return { date, revenue: money(item?.revenue), orders: item?.orders || 0 };
  });
  return success(res, { data: { revenue, orderCount, ordersByStatus, pendingOrders, lowStock, lowStockThreshold: LOW_STOCK_THRESHOLD, recentOrders, salesTrend: completeSalesTrend }, message: 'Admin dashboard retrieved' });
}

export async function listCoupons(req, res) { return success(res, { data: await Coupon.find().sort({ createdAt: -1 }).lean(), message: 'Coupons retrieved' }); }
export async function createCoupon(req, res) { const coupon = await Coupon.create({ ...req.body, ...(req.body.expiresAt ? { expiresAt: new Date(req.body.expiresAt) } : {}) }); return success(res, { status: 201, data: coupon, message: 'Coupon created' }); }
export async function updateCoupon(req, res) {
  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) return res.status(404).json({ success: false, data: null, message: 'Coupon not found' });
  if (req.body.code && req.body.code !== coupon.code && coupon.usedCount > 0) {
    return res.status(409).json({ success: false, data: null, message: 'A used coupon code cannot be changed' });
  }
  coupon.set(req.body);
  if (coupon.type === 'percent' && (coupon.value < 1 || coupon.value > 90)) {
    return res.status(422).json({ success: false, data: null, message: 'Percent must be between 1 and 90.' });
  }
  for (const key of ['expiresAt', 'usageLimit', 'maxDiscount']) {
    if (req.body[key] === null) coupon[key] = undefined;
  }
  if (coupon.type === 'flat') coupon.maxDiscount = undefined;
  await coupon.save();
  return success(res, { data: coupon, message: 'Coupon updated' });
}
export async function deleteCoupon(req, res) { const coupon = await Coupon.findById(req.params.id); if (!coupon) return res.status(404).json({ success: false, data: null, message: 'Coupon not found' }); if (coupon.usedCount > 0) return res.status(409).json({ success: false, data: null, message: 'This coupon has been used. Deactivate it instead.' }); await coupon.deleteOne(); return success(res, { message: 'Coupon deleted' }); }

export async function listOrders(req, res) {
  const { page, limit, search, status } = req.validatedQuery || req.query;
  const filter = { ...(status ? { status } : {}) };
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    const users = await User.find({ $or: [{ name: pattern }, { phone: pattern }, { email: pattern }] }).select('_id');
    filter.$or = [{ orderNumber: pattern }, { user: mongoose.trusted({ $in: users.map((user) => user._id) }) }];
  }
  const [total, orders] = await Promise.all([
    Order.countDocuments(filter),
    Order.find(filter).select('orderNumber createdAt user total status paymentStatus refund.status')
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
      .populate('user', 'name phone email').lean(),
  ]);
  return success(res, { data: orders, message: 'Orders retrieved', meta: { page, limit, total, totalPages: Math.ceil(total / limit), demoMode: req.app.locals.demoMode } });
}
export async function getOrder(req, res) {
  const order = await Order.findById(req.params.id).populate('user', 'name email phone').lean();
  if (!order) return res.status(404).json({ success: false, data: null, message: 'Order not found' });
  return success(res, { data: { ...order, demoMode: req.app.locals.demoMode }, message: 'Order retrieved' });
}
export async function updateOrderStatus(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, data: null, message: 'Order not found' });
  if (!orderTransitions[order.status]?.includes(req.body.status)) return res.status(409).json({ success: false, data: null, message: `Cannot change an order from ${order.status} to ${req.body.status}` });
  const now = new Date();
  const { status, carrier, trackingNumber, note } = req.body;
  if (status === 'cancelled') {
    const defaultNote = order.status === 'delivery_failed' ? 'Parcel returned to store' : 'Cancelled by admin';
    const cancelled = await cancelOrder({ _id: order._id, status: order.status }, req.user.id, note || defaultNote, ADMIN_CANCELLABLE_ORDER_STATUSES);
    if (!cancelled) return res.status(409).json({ success: false, data: null, message: 'This order can no longer be cancelled' });
    return success(res, { data: cancelled, message: 'Order cancelled' });
  }
  // Stop fulfillment before dispatch if a refund starts. Continue tracking parcels already with the courier.
  const paymentFilter = ['confirmed', 'packed', 'shipped'].includes(status)
    ? { paymentStatus: mongoose.trusted({ $in: ['paid', 'demo'] }), 'refund.status': mongoose.trusted({ $nin: blockedRefunds }) }
    : { paymentStatus: mongoose.trusted({ $in: ['paid', 'refunded', 'demo'] }) };
  const fields = { status };
  if (status === 'shipped') fields.shipment = { carrier, trackingNumber, shippedAt: now };
  if (status === 'out_for_delivery') fields['shipment.outForDeliveryAt'] = now;
  if (status === 'delivery_failed') fields['shipment.deliveryFailedAt'] = now;
  if (status === 'delivered') fields['shipment.deliveredAt'] = now;
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status, ...paymentFilter },
    {
      $set: fields,
      $push: { statusHistory: { status, note: note || (status === 'shipped' ? `${carrier}: ${trackingNumber}` : 'Updated by admin'), updatedBy: req.user.id, at: now } },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) return res.status(409).json({ success: false, data: null, message: 'This order changed. Refresh it and try again.' });
  return success(res, { data: updated, message: 'Order status updated' });
}
export async function decideReturn(req, res) {
  const approved = req.body.decision === 'approve';
  const order = await resolveReturn(req.params.id, req.user.id, req.body);
  if (!order) {
    if (!await Order.exists({ _id: req.params.id })) return res.status(404).json({ success: false, data: null, message: 'Order not found' });
    return res.status(409).json({ success: false, data: null, message: 'This order has no pending return request' });
  }
  return success(res, { data: order, message: approved ? 'Return approved' : 'Return rejected' });
}
export function refundOrder(env) {
  return async (req, res) => {
    if (env.DEMO_MODE) return res.status(409).json({ success: false, data: null, message: 'Gateway refunds are disabled in demo mode' });
    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, paymentStatus: 'paid', razorpayPaymentId: mongoose.trusted({ $type: 'string', $ne: '' }), 'refund.status': mongoose.trusted({ $nin: ['requested', 'processing', 'succeeded'] }) },
      { $set: { 'refund.status': 'requested', 'refund.requestedAt': new Date() }, $unset: { 'refund.amount': 1, 'refund.failureReason': 1, 'refund.razorpayRefundId': 1 } },
      { returnDocument: 'after' },
    );
    if (!order) {
      const existing = await Order.findById(req.params.id).select('paymentStatus razorpayPaymentId refund.status');
      if (!existing) return res.status(404).json({ success: false, data: null, message: 'Order not found' });
      if (existing.paymentStatus !== 'paid') return res.status(409).json({ success: false, data: null, message: 'Only paid orders can be refunded' });
      if (!existing.razorpayPaymentId) return res.status(409).json({ success: false, data: null, message: 'This paid order has no payment reference for a gateway refund' });
      return res.status(409).json({ success: false, data: null, message: 'A refund is already requested, processing, or completed' });
    }
    const amount = Math.round(order.total * 100);
    try {
      const refund = await getRazorpay(env).payments.refund(order.razorpayPaymentId, { amount, notes: { orderNumber: order.orderNumber } });
      await Order.updateOne({ _id: order._id, 'refund.status': 'requested' }, { $set: { 'refund.status': 'processing', 'refund.amount': order.total, 'refund.razorpayRefundId': refund.id }, $unset: { 'refund.failureReason': 1 } });
      const latest = await Order.findById(order._id).select('refund');
      return success(res, { status: 202, data: { orderId: String(order._id), refund: latest?.refund || order.refund }, message: 'Refund request submitted' });
    } catch (error) {
      const definitiveFailure = error.statusCode === 503 || (error.statusCode >= 400 && error.statusCode < 500);
      if (!definitiveFailure) return success(res, { status: 202, data: { orderId: String(order._id), refund: { status: 'requested', amount: order.total } }, message: 'Refund request is pending gateway confirmation. Check the order before retrying.' });
      await Order.updateOne({ _id: order._id, 'refund.status': 'requested' }, { $set: { 'refund.status': 'failed', 'refund.failureReason': 'Payment gateway could not initiate the refund' } });
      const status = error.statusCode === 503 ? 503 : 502;
      return res.status(status).json({ success: false, data: null, message: error.statusCode === 503 ? 'Razorpay is not configured.' : 'Payment gateway rejected the refund request.' });
    }
  };
}

export async function listCustomers(req, res) {
  const { page, limit, search } = req.validatedQuery || req.query;
  const pattern = search ? new RegExp(escapeRegex(search), 'i') : undefined;
  const filter = { role: 'user', ...(pattern ? { $or: [{ name: pattern }, { phone: pattern }, { email: pattern }] } : {}) };
  const [total, users] = await Promise.all([User.countDocuments(filter), User.find(filter).select('name email phone createdAt').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean()]);
  const ids = users.map((user) => user._id);
  const totals = await Order.aggregate([
    { $match: { user: { $in: ids } } },
    { $group: { _id: '$user', orderCount: { $sum: 1 }, totalSpend: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } } } },
  ]);
  const byUser = new Map(totals.map((item) => [String(item._id), item]));
  return success(res, { data: users.map((user) => ({ ...user, stats: byUser.get(String(user._id)) || { orderCount: 0, totalSpend: 0 } })), message: 'Customers retrieved', meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}
export async function getCustomer(req, res) { const customer = await User.findOne({ _id: req.params.id, role: 'user' }).select('name email phone addresses createdAt').lean(); if (!customer) return res.status(404).json({ success: false, data: null, message: 'Customer not found' }); const orders = await Order.find({ user: customer._id }).sort({ createdAt: -1 }).lean(); return success(res, { data: { customer, orders }, message: 'Customer retrieved' }); }

