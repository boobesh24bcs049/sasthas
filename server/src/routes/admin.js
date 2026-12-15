import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { USER_ROLES } from '../config/constants.js';
import { success } from '../utils/apiResponse.js';

export function adminRouter(env) {
  const router = Router();
  router.use(requireAuth(env), requireRole(USER_ROLES.ADMIN));
  router.get('/ping', (req, res) => success(res, { data: { role: req.user.role }, message: 'Admin access granted' }));
  return router;
}
