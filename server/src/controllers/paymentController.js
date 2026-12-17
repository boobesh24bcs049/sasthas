import crypto from 'node:crypto';
import { getRazorpay } from '../config/razorpay.js';
import { Order } from '../models/Order.js';
import { finalizeOrder } from '../services/finalizeOrder.js';
import { checkedCart } from '../services/orderPricing.js';
import { failure, success } from '../utils/apiResponse.js';
import { webhookSchema } from '../validators/payment.js';

function signedBy(body, signature, secret) {
  if (!secret || !/^[a-f\d]{64}$/i.test(signature ?? '')) return false;
  const digest = crypto.createHmac('sha256', secret).update(body).digest();
  return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), digest);
}

function matchesOrder(payment, order) {
  return payment.order_id === order.razorpayOrderId && payment.currency === 'INR'
    && payment.amount === Math.round(order.total * 100);
}

export function paymentController(env) {
  return {
    create: async (req, res) => {
      const order = await Order.findOne({ _id: req.body.orderId, user: req.user.id });
      if (!order) return failure(res, { status: 404, message: 'Order not found' });
      if (order.paymentStatus === 'paid') return success(res, { data: { order }, message: 'Order already paid' });
      if (order.status !== 'placed' || !['pending', 'failed'].includes(order.paymentStatus)) {
        return failure(res, { status: 409, message: 'This order is no longer payable. Please review your bag.' });
      }
      await checkedCart(order.items);
      const gateway = getRazorpay(env);
      const amount = Math.round(order.total * 100);
      let providerOrder;
      try {
        providerOrder = order.razorpayOrderId
          ? await gateway.orders.fetch(order.razorpayOrderId)
          : await gateway.orders.create({ amount, currency: 'INR', receipt: order.orderNumber, notes: { localOrderId: order.id } });
      } catch {
        return failure(res, { status: 502, message: 'Could not prepare payment. Please try again.' });
      }
      if (providerOrder.status === 'paid' || providerOrder.amount !== amount || providerOrder.currency !== 'INR') {
        return failure(res, { status: 409, message: 'Check the order status before attempting another payment.' });
      }
      if (!order.razorpayOrderId) {
        const saved = await Order.updateOne(
          { _id: order.id, status: 'placed', razorpayOrderId: null },
          { $set: { razorpayOrderId: providerOrder.id } },
        );
        if (!saved.matchedCount) return failure(res, { status: 409, message: 'This order changed. Refresh before paying.' });
        order.razorpayOrderId = providerOrder.id;
      }
      return success(res, { data: { providerOrder, order }, message: 'Payment order created' });
    },
    verify: async (req, res) => {
      const gateway = getRazorpay(env);
      const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
      const order = await Order.findOne({ _id: orderId, user: req.user.id, razorpayOrderId });
      if (!order) return failure(res, { status: 404, message: 'Order not found' });
      const signed = order.razorpayOrderId + '|' + razorpayPaymentId;
      if (!signedBy(signed, razorpaySignature, env.RAZORPAY_KEY_SECRET)) {
        return failure(res, { status: 400, message: 'Invalid payment signature' });
      }
      if (order.razorpayPaymentId === razorpayPaymentId && ['paid', 'refunded'].includes(order.paymentStatus)) {
        return success(res, { data: order, message: 'Payment already recorded' });
      }
      let payment;
      try {
        payment = await gateway.payments.fetch(razorpayPaymentId);
      } catch {
        return failure(res, { status: 502, message: 'Could not confirm payment. Check your order status.' });
      }
      if (payment.id !== razorpayPaymentId || !matchesOrder(payment, order)) {
        return failure(res, { status: 409, message: 'Payment details do not match this order' });
      }
      if (payment.status !== 'captured') {
        return success(res, { status: 202, data: order, message: 'Awaiting payment capture' });
      }
      const finalized = await finalizeOrder(order.id, razorpayPaymentId, env, payment.method);
      return success(res, { data: finalized, message: finalized.status === 'cancelled' ? 'Payment requires refund review' : 'Payment verified' });
    },
  };
}

async function recordRefund(event, refund) {
  const order = await Order.findOne({ razorpayPaymentId: refund.payment_id, paymentStatus: 'paid' });
  if (!order || refund.amount !== Math.round(order.total * 100) || refund.currency !== 'INR') return;
  const fields = { 'refund.razorpayRefundId': refund.id, 'refund.amount': order.total };
  if (event === 'refund.processed') {
    fields.paymentStatus = 'refunded';
    fields['refund.status'] = 'succeeded';
    fields['refund.completedAt'] = new Date();
  } else if (event === 'refund.failed') {
    fields['refund.status'] = 'failed';
    fields['refund.failureReason'] = 'Payment gateway reported a failed refund';
  } else {
    fields['refund.status'] = 'processing';
  }
  await Order.updateOne({
    _id: order._id, paymentStatus: 'paid',
    $or: [{ 'refund.razorpayRefundId': null }, { 'refund.razorpayRefundId': refund.id }],
  }, { $set: fields });
}

export function paymentWebhook(env) {
  return async (req, res) => {
    if (env.DEMO_MODE || !env.RAZORPAY_WEBHOOK_SECRET) return failure(res, { status: 503, message: 'Webhook is not configured' });
    if (!Buffer.isBuffer(req.body) || !signedBy(req.body, req.get('X-Razorpay-Signature'), env.RAZORPAY_WEBHOOK_SECRET)) {
      return failure(res, { status: 400, message: 'Invalid webhook signature' });
    }
    const accepted = () => success(res, { message: 'Webhook accepted' });
    let json;
    try { json = JSON.parse(req.body.toString('utf8')); } catch { return accepted(); }
    const parsed = webhookSchema.safeParse(json);
    if (!parsed.success) return accepted();
    const { event, payload } = parsed.data;
    if (event.startsWith('refund.')) {
      await recordRefund(event, payload.refund.entity);
    } else {
      const payment = payload.payment.entity;
      const order = await Order.findOne({ razorpayOrderId: payment.order_id });
      if (!order || !matchesOrder(payment, order)) return accepted();
      if (event === 'payment.captured' && payment.status === 'captured') {
        await finalizeOrder(order.id, payment.id, env, payment.method);
      } else if (event === 'payment.failed') {
        await Order.updateOne({ _id: order.id, status: 'placed', paymentStatus: 'pending' }, { $set: { paymentStatus: 'failed' } });
      }
    }
    return accepted();
  };
}
