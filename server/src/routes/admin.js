import { Router } from 'express';
import { success } from '../utils/apiResponse.js';

export function adminRouter() {
  const router = Router();
  router.get('/ping', (req, res) => success(res, { data: { role: req.user.role }, message: 'Admin access granted' }));
  return router;
}
