import { fileURLToPath } from 'node:url';
import { build } from 'vite';

// Exercise a production bundle without inheriting any deployment URL or key.
process.env.VITE_API_URL = '/api';
process.env.VITE_CSRF_COOKIE_NAME = 'csrf';
process.env.VITE_RAZORPAY_KEY_ID = '';
await build({
  root: fileURLToPath(new URL('../../client/', import.meta.url)),
  envFile: false,
  build: { outDir: 'node_modules/.cache/browser-test' },
});
