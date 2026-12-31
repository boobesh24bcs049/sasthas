import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createAuthController } from '../controllers/authController.js';
import { profile } from '../controllers/userController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { loginSchema, passwordSchema, phoneChangeAuthorizationSchema, phoneChangeCodeSchema, phoneChangeSchema, registerSchema, signupCodeSchema } from '../validators/auth.js';
import { profileSchema } from '../validators/store.js';

function failedPasswordLimit(keyGenerator) {
  return rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 5,
    keyGenerator,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => res.statusCode !== 401 && res.statusCode !== 403,
    skip: (req) => !req.body.password && !req.body.currentPassword,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, data: null, message: 'Too many attempts. Try again in 5 minutes.' },
  });
}

export function authRouter(env, sendSignupSms) {
  const router = Router();
  const controller = createAuthController(env, sendSignupSms);
  router.post('/register/code', validate(signupCodeSchema), asyncHandler(controller.signupCode));
  router.post('/register', validate(registerSchema), asyncHandler(controller.register));
  router.post('/login', validate(loginSchema), failedPasswordLimit((req) => req.body.phone), asyncHandler(controller.login));
  router.get('/me', optionalAuth(env), asyncHandler(controller.me));
  router.post('/logout', requireAuth(env), asyncHandler(controller.logout));
  return router;
}

export function userRouter(env, sendSignupSms) {
  const router = Router();
  const controller = createAuthController(env, sendSignupSms);
  const checkPassword = failedPasswordLimit((req) => req.user.id);
  router.put('/password', requireAuth(env), validate(passwordSchema), checkPassword, asyncHandler(controller.password));
  router.put('/profile', requireAuth(env), validate(profileSchema), asyncHandler(profile));
  router.post('/phone/authorize', requireAuth(env), validate(phoneChangeAuthorizationSchema), checkPassword, asyncHandler(controller.authorizePhoneChange));
  router.post('/phone/code', requireAuth(env), validate(phoneChangeCodeSchema), asyncHandler(controller.phoneChangeCode));
  router.put('/phone', requireAuth(env), validate(phoneChangeSchema), asyncHandler(controller.changePhone));
  return router;
}
