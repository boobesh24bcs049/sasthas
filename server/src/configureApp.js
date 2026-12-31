import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { databaseHealth } from './config/db.js';
import { adminRouter } from './routes/admin.js';
import { adminCatalogRouter } from './routes/adminCatalog.js';
import { adminOperationsRouter } from './routes/adminOperations.js';
import { authRouter, userRouter } from './routes/auth.js';
import { catalogRouter } from './routes/catalog.js';
import { storeRouter } from './routes/store.js';
import { ordersRouter } from './routes/orders.js';
import { paymentWebhook } from './controllers/paymentController.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { failure, success } from './utils/apiResponse.js';
import { optionalAuth, requireAuth, requireRole } from './middleware/auth.js';
import { USER_ROLES } from './config/constants.js';

export function configureApp(app, env, { databaseMiddleware, sendSignupSms } = {}) {
  app.locals.demoMode = env.DEMO_MODE;
  app.set('trust proxy', env.NODE_ENV === 'production' ? 1 : false);
  app.disable('x-powered-by');
  app.use('/api', helmet(), (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, cors({ origin: env.CLIENT_URL, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }), cookieParser());

  if (databaseMiddleware) app.use('/api', databaseMiddleware);

  app.post('/api/payment/webhook', express.raw({ type: 'application/json' }), paymentWebhook(env));
  app.use('/api', csrfProtection(env), express.json({ limit: '100kb' }));

  const limit = (max) => rateLimit({
    windowMs: 15 * 60 * 1000, limit: max, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { success: false, data: null, message: 'Too many attempts. Try again later.' },
  });
  app.get('/api/health', (req, res) => {
    const database = databaseHealth();
    if (database !== 'connected') return failure(res, { status: 503, data: { status: 'degraded', database }, message: 'Database unavailable' });
    return success(res, { data: { status: 'ok', database }, message: 'Service health' });
  });
  app.post('/api/auth/register/code', limit(10));
  app.use(['/api/auth/login', '/api/users/password', '/api/users/phone/authorize'], limit(20));
  app.post('/api/auth/register', limit(20));
  app.post('/api/users/phone/code', limit(10));
  app.put('/api/users/phone', limit(20));
  app.use(['/api/auth/me', '/api/auth/logout'], limit(300));
  app.use('/api/auth', authRouter(env, sendSignupSms));
  app.get('/api/products/:id', optionalAuth(env));
  app.use('/api', catalogRouter);
  app.use('/api/users', userRouter(env, sendSignupSms));
  app.use('/api/admin', requireAuth(env), requireRole(USER_ROLES.ADMIN),
    adminRouter(), adminCatalogRouter(env), adminOperationsRouter(env), notFound);
  app.use(['/api/payment/create-order', '/api/payment/verify'], limit(30));
  app.use('/api', requireAuth(env), storeRouter(), ordersRouter(env));
  app.use('/api', notFound);
  app.use(errorHandler);
}
