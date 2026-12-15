import { Router } from 'express';
import { createAuthController } from '../controllers/authController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { loginSchema, passwordSchema, registerSchema } from '../validators/auth.js';

export function authRouter(env) {
  const router = Router();
  const controller = createAuthController(env);
  router.post('/register', validate(registerSchema), asyncHandler(controller.register));
  router.post('/login', validate(loginSchema), asyncHandler(controller.login));
  router.get('/me', optionalAuth(env), asyncHandler(controller.me));
  router.post('/logout', requireAuth(env), asyncHandler(controller.logout));
  return router;
}

export function userRouter(env) {
  const router = Router();
  const controller = createAuthController(env);
  router.put('/password', requireAuth(env), validate(passwordSchema), asyncHandler(controller.password));
  return router;
}
