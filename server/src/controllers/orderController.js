import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { checkoutKey } from '../config/razorpay.js';
import { Order } from '../models/Order.js';
import { quoteOrder } from '../services/orderPricing.js';
import { createDemoOrder } from '../services/finalizeOrder.js';
import { failure, success } from '../utils/apiResponse.js';

const notFound = (res) => failure(res, { status: 404, message: 'Order not found' });
const ownedOrder = (req) => ({ _id: req.params.id, user: req.user.id });

function returnDeadline(order, env) {
  const delivered = order.shipment?.deliveredAt ?? order.statusHistory?.find((item) => item.status === 'delivered')?.at;
  if (!delivered || order.status !== 'delivered') return null;
  return new Date(new Date(delivered).getTime() + env.RETURN_WINDOW_DAYS * 86400000);
}

export function createOrderController(env) {
  return {
    quote: async (req, res) => {
      const { subtotal, discount, shipping, total } = await quoteOrder(req.user.id, req.validatedQuery.couponCode, env);
      return success(res, { data: { subtotal, discount, shipping, total, demoMode: env.DEMO_MODE, checkoutKey: checkoutKey(env) }, message: 'Order totals' });
    },
    create: async (req, res) => {
      const orderNumber = `SAS-${new Date().getFullYear()}-${randomBytes(6).toString('hex').toUpperCase()}`;
      if (env.DEMO_MODE) {
        const order = await createDemoOrder(req.user, req.body.couponCode, orderNumber, env);
        return success(res, { status: 201, data: order, message: 'Demo checkout completed' });
      }
      if (!checkoutKey(env)) return failure(res, { status: 503, message: 'Online payment is currently unavailable.' });
      const address = req.user.addresses.id(req.body.addressId);
      if (!address) return failure(res, { status: 422, message: 'Choose a saved shipping address' });
      const quote = await quoteOrder(req.user.id, req.body.couponCode, env);
      const order = await Order.create({
        orderNumber,
        user: req.user.id, shippingAddress: address.toObject(), ...quote,
        statusHistory: [{ status: 'placed', note: 'Order created', updatedBy: req.user.id, at: new Date() }],
      });
      return success(res, { status: 201, data: order, message: 'Order created' });
    },
    list: async (req, res) => {
      const orders = await Order.find({ user: req.user.id }).sort({ createdAt: -1 }).lean();
      return success(res, { data: orders, message: 'Orders retrieved' });
    },
    get: async (req, res) => {
      const order = await Order.findOne(ownedOrder(req)).lean();
      if (!order) return notFound(res);
      const returnUntil = returnDeadline(order, env);
      return success(res, {
        data: { ...order, checkoutKey: checkoutKey(env), returnUntil, canReturn: Boolean(returnUntil && Date.now() <= returnUntil.getTime()) },
        message: 'Order retrieved',
      });
    },
    cancel: async (req, res) => {
      const order = await Order.findOneAndUpdate(
        { ...ownedOrder(req), status: mongoose.trusted({ $in: ['placed', 'confirmed'] }) },
        {
          $set: { status: 'cancelled' },
          $push: { statusHistory: { status: 'cancelled', note: 'Cancelled by customer', updatedBy: req.user.id, at: new Date() } },
        },
        { returnDocument: 'after' },
      );
      if (!order) {
        if (!await Order.exists(ownedOrder(req))) return notFound(res);
        return failure(res, { status: 409, message: 'This order can no longer be cancelled' });
      }
      return success(res, { data: order, message: 'Order cancelled' });
    },
    requestReturn: async (req, res) => {
      const order = await Order.findOne(ownedOrder(req)).lean();
      if (!order) return notFound(res);
      const deadline = returnDeadline(order, env);
      const now = new Date();
      if (!deadline || now > deadline) return failure(res, { status: 422, message: 'This order is outside the return window' });
      const updated = await Order.findOneAndUpdate(
        { ...ownedOrder(req), status: 'delivered' },
        {
          $set: { status: 'return_requested', returnReason: req.body.reason, returnRequestedAt: now },
          $push: { statusHistory: { status: 'return_requested', note: req.body.note || req.body.reason, updatedBy: req.user.id, at: now } },
        },
        { returnDocument: 'after' },
      );
      if (!updated) return failure(res, { status: 409, message: 'Order status changed. Refresh the order.' });
      return success(res, { data: updated, message: 'Return requested' });
    },
  };
}
