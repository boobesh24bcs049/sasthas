import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import express from 'express';
import helmet from 'helmet';

const clientBuild = fileURLToPath(new URL('../../client/dist/', import.meta.url));

export function serveClient(app, dist = clientBuild) {
  const index = join(dist, 'index.html');
  if (!existsSync(index)) throw new Error('Missing client build. Run npm run build before npm start.');
  app.locals.servesStorefront = true;
  const demo = app.locals.demoMode;
  const gateway = demo ? [] : ['https://*.razorpay.com', 'https://*.razorpay.in'];
  app.use(helmet.noSniff(), helmet.frameguard({ action: 'deny' }),
    helmet.referrerPolicy({ policy: 'strict-origin-when-cross-origin' }),
    (req, res, next) => {
      res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
      next();
    });
  app.use(helmet.contentSecurityPolicy({
    directives: {
      baseUri: ["'none'"],
      frameAncestors: ["'none'"],
      frameSrc: demo ? ["'none'"] : gateway,
      connectSrc: ["'self'", 'https://res.cloudinary.com', 'blob:', 'data:', ...gateway],
      scriptSrc: ["'self'", "'wasm-unsafe-eval'", ...(demo ? [] : ['https://checkout.razorpay.com'])],
      workerSrc: ["'self'", 'blob:'],
      imgSrc: ["'self'", 'https:', 'blob:', 'data:'],
      fontSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      upgradeInsecureRequests: null,
    },
  }));
  app.use('/assets', express.static(join(dist, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(dist, { index: false, redirect: false, maxAge: 0 }));
  app.get('/{*path}', (req, res) => {
    if (!req.accepts('html') || /^\/(assets|editorial)\//.test(req.path)) {
      return res.sendStatus(404);
    }
    res.set('Cache-Control', 'no-cache');
    return res.sendFile('index.html', { root: dist });
  });
}
