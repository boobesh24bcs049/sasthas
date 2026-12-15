import { z } from 'zod';
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
export const createOrderSchema = z.object({ addressId: objectId, couponCode: z.string().trim().max(32).optional() });
export const paymentOrderSchema = z.object({ orderId: objectId });
export const verifyPaymentSchema = z.object({ orderId: objectId, razorpayOrderId: z.string().min(1).max(255), razorpayPaymentId: z.string().min(1).max(255), razorpaySignature: z.string().regex(/^[a-f\d]{64}$/i) });
export const returnRequestSchema = z.object({ reason: z.string().trim().min(2).max(300), note: z.string().trim().max(1000).optional() });
