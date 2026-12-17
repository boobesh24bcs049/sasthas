import { z } from 'zod';
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
export const createOrderSchema = z.object({ addressId: objectId, couponCode: z.string().trim().max(32).optional() });
export const paymentOrderSchema = z.object({ orderId: objectId });
export const verifyPaymentSchema = z.object({ orderId: objectId, razorpayOrderId: z.string().min(1).max(255), razorpayPaymentId: z.string().min(1).max(255), razorpaySignature: z.string().regex(/^[a-f\d]{64}$/i) });
export const returnRequestSchema = z.object({ reason: z.string().trim().min(2).max(300), note: z.string().trim().max(1000).optional() });

const reference = z.string().min(1).max(255);
const transaction = z.object({ id: reference, amount: z.number().int().positive(), currency: z.string() });
export const webhookSchema = z.union([
  z.object({
    event: z.enum(['payment.captured', 'payment.failed']),
    payload: z.object({ payment: z.object({ entity: transaction.extend({
      order_id: reference, status: z.string(), method: z.unknown().optional(),
    }) }) }),
  }),
  z.object({
    event: z.enum(['refund.created', 'refund.processed', 'refund.failed']),
    payload: z.object({ refund: z.object({ entity: transaction.extend({ payment_id: reference }) }) }),
  }),
]);
