import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import express from 'express';
import helmet from 'helmet';

const clientBuild = fileURLToPath(new URL('../../client/dist/', import.meta.url));

export function serveClient(app, dist = clientBuild) {
  const index = join(dist, 'index.html');
  if (!existsSync(index)) throw new Error('Missing client build. Run npm run build before npm start.');
  app.use(helmet.noSniff(), helmet.frameguard({ action: 'deny' }), helmet.referrerPolicy());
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
