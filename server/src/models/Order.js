import mongoose from 'mongoose';
import { ORDER_STATUSES } from '../config/constants.js';

const refundSchema = new mongoose.Schema({
  status: { type: String, enum: ['none', 'requested', 'processing', 'succeeded', 'failed'], default: 'none' },
  razorpayRefundId: String,
  amount: { type: Number, min: 0 },
  requestedAt: Date,
  completedAt: Date,
  failureReason: String,
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    sku: String, name: String, price: Number, image: String, size: String, color: String,
    qty: { type: Number, required: true, min: 1 },
  }],
  shippingAddress: mongoose.Schema.Types.Mixed,
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, required: true, min: 0, default: 0 },
  couponCode: String,
  shipping: { type: Number, required: true, min: 0, default: 0 },
  total: { type: Number, required: true, min: 0 },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded', 'demo'], default: 'pending' },
  refund: { type: refundSchema, default: () => ({}) },
  shipment: { carrier: String, trackingNumber: String, shippedAt: Date, outForDeliveryAt: Date, deliveryFailedAt: Date, deliveredAt: Date },
  razorpayOrderId: { type: String, index: true },
  razorpayPaymentId: { type: String, index: true },
  razorpayPaymentMethod: String,
  status: { type: String, enum: ORDER_STATUSES, default: 'placed' },
  returnReason: String,
  returnRequestedAt: Date,
  statusHistory: [{ status: String, note: String, updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, at: { type: Date, default: Date.now } }],
}, { timestamps: true });

orderSchema.index({ user: 1, createdAt: -1, _id: -1 });
export const Order = mongoose.model('Order', orderSchema);

export function findDeliveredPurchase(user, product) {
  return Order.exists({ user, 'items.product': product, status: 'delivered', paymentStatus: mongoose.trusted({ $ne: 'demo' }) });
}
