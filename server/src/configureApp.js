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
import { paymentWebhook } from './controllers/orderController.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { success } from './utils/apiResponse.js';

export function configureApp(app, env, { databaseMiddleware } = {}) {
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }));
  app.use(cookieParser());

  if (databaseMiddleware) app.use('/api', databaseMiddleware);

  app.post('/api/payment/webhook', express.raw({ type: 'application/json' }), paymentWebhook(env));
  app.use(express.json({ limit: '100kb' }));
  app.use(csrfProtection(env));

  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { success: false, data: null, message: 'Too many attempts. Try again later.' } });
  app.get('/api/health', (req, res) => {
    const database = databaseHealth();
    return success(res, { status: database === 'connected' ? 200 : 503, data: { status: database === 'connected' ? 'ok' : 'degraded', database }, message: 'Service health' });
  });
  app.use('/api/auth', authLimiter, authRouter(env));
  app.use('/api', catalogRouter);
  app.use('/api/users', userRouter(env));
  app.use('/api', storeRouter(env));
  app.use('/api', ordersRouter(env));
  app.use('/api/admin', adminRouter(env));
  app.use('/api/admin', adminCatalogRouter(env));
  app.use('/api/admin', adminOperationsRouter(env));
  app.use('/api', notFound);
  app.use(errorHandler);
}
