import { Router } from 'express';
import { createOrderController } from '../controllers/orderController.js';
import { paymentController } from '../controllers/paymentController.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { idParamSchema } from '../validators/catalog.js';
import { createOrderSchema, paymentOrderSchema, returnRequestSchema, verifyPaymentSchema } from '../validators/payment.js';

export function ordersRouter(env) {
  const router = Router();
  const controller = createOrderController(env);
  const payment = paymentController(env);
  router.get('/orders/quote', validate(createOrderSchema.pick({ couponCode: true }), 'query'), asyncHandler(controller.quote));
  router.post('/orders', validate(env.DEMO_MODE ? createOrderSchema.partial({ addressId: true }) : createOrderSchema), asyncHandler(controller.create));
  router.get('/orders', asyncHandler(controller.list));
  router.get('/orders/:id', validate(idParamSchema, 'params'), asyncHandler(controller.get));
  router.put('/orders/:id/cancel', validate(idParamSchema, 'params'), asyncHandler(controller.cancel));
  router.post('/orders/:id/return', validate(idParamSchema, 'params'), validate(returnRequestSchema), asyncHandler(controller.requestReturn));
  router.post('/payment/create-order', validate(paymentOrderSchema), asyncHandler(payment.create));
  router.post('/payment/verify', validate(verifyPaymentSchema), asyncHandler(payment.verify));
  return router;
}
