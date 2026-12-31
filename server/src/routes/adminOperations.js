import { Router } from 'express';
import { createCoupon, decideReturn, deleteCoupon, getCustomer, getOrder, listCoupons, listCustomers, listOrders, refundOrder, stats, updateCoupon, updateOrderStatus } from '../controllers/adminController.js';
import { validate } from '../middleware/validate.js';
import { adminListQuerySchema, couponSchema, orderStatusSchema, returnDecisionSchema, shippingSettingsSchema, updateCouponSchema } from '../validators/admin.js';
import { idParamSchema } from '../validators/catalog.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { success } from '../utils/apiResponse.js';
import { getShippingSettings, updateShippingSettings } from '../services/shippingSettings.js';

export function adminOperationsRouter(env) {
  const router = Router();
  router.get('/stats', asyncHandler(stats));
  router.get('/coupons', asyncHandler(listCoupons));
  router.post('/coupons', validate(couponSchema), asyncHandler(createCoupon));
  router.put('/coupons/:id', validate(idParamSchema, 'params'), validate(updateCouponSchema), asyncHandler(updateCoupon));
  router.delete('/coupons/:id', validate(idParamSchema, 'params'), asyncHandler(deleteCoupon));
  router.get('/shipping', asyncHandler(async (_req, res) => {
    return success(res, { data: await getShippingSettings(env), message: 'Shipping rates retrieved' });
  }));
  router.put('/shipping', validate(shippingSettingsSchema), asyncHandler(async (req, res) => {
    return success(res, { data: await updateShippingSettings(req.body), message: 'Shipping rates saved' });
  }));
  router.get('/orders', validate(adminListQuerySchema, 'query'), asyncHandler(listOrders));
  router.get('/orders/:id', validate(idParamSchema, 'params'), asyncHandler(getOrder));
  router.put('/orders/:id/status', validate(idParamSchema, 'params'), validate(orderStatusSchema), asyncHandler(updateOrderStatus));
  router.put('/orders/:id/return', validate(idParamSchema, 'params'), validate(returnDecisionSchema), asyncHandler(decideReturn));
  router.post('/orders/:id/refund', validate(idParamSchema, 'params'), asyncHandler(refundOrder(env)));
  router.get('/customers', validate(adminListQuerySchema, 'query'), asyncHandler(listCustomers));
  router.get('/customers/:id', validate(idParamSchema, 'params'), asyncHandler(getCustomer));
  return router;
}
