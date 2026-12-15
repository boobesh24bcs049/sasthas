import { Router } from 'express';
import { createOrderController } from '../controllers/orderController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { idParamSchema } from '../validators/catalog.js';
import { createOrderSchema, paymentOrderSchema, returnRequestSchema, verifyPaymentSchema } from '../validators/payment.js';
export function ordersRouter(env) { const router = Router(); const controller = createOrderController(env); router.use(requireAuth(env)); router.post('/orders', validate(createOrderSchema), asyncHandler(controller.create)); router.get('/orders', asyncHandler(controller.list)); router.get('/orders/:id', validate(idParamSchema, 'params'), asyncHandler(controller.get)); router.put('/orders/:id/cancel', validate(idParamSchema, 'params'), asyncHandler(controller.cancel)); router.post('/orders/:id/return', validate(idParamSchema, 'params'), validate(returnRequestSchema), asyncHandler(controller.requestReturn)); router.post('/payment/create-order', validate(paymentOrderSchema), asyncHandler(controller.createPayment)); router.post('/payment/verify', validate(verifyPaymentSchema), asyncHandler(controller.verify)); return router; }
