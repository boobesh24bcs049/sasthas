import { once } from 'node:events';
import express from 'express';
import mongoose from 'mongoose';
import { BRAND_NAME } from './config/constants.js';
import { connectDatabase } from './config/db.js';
import { getEnv } from './config/env.js';
import { configureApp } from './configureApp.js';
import { serveClient } from './serveClient.js';
import { cleanupOrphanedProductImages } from './services/cleanupCloudinaryUploads.js';
import { startRenderHealthCheck } from './services/renderHealthCheck.js';

const env = getEnv();
const app = express();
configureApp(app, env);
if (process.argv.includes('--serve-client')) serveClient(app);

async function start() {
  await connectDatabase(env.MONGO_URI);
  const server = app.listen(env.PORT, '0.0.0.0');
  await once(server, 'listening');
  console.log(`${BRAND_NAME} listening on port ${env.PORT}`);
  const renderHealthCheck = startRenderHealthCheck(env);
  if (renderHealthCheck) console.log('Render demo health check scheduled every 10 minutes');

  const cleanup = setInterval(() => {
    cleanupOrphanedProductImages(env).catch(() => console.warn('Cloudinary orphan cleanup failed'));
  }, 6 * 60 * 60 * 1000);
  cleanup.unref();

  let stopping = false;
  function shutdown() {
    if (stopping) return;
    stopping = true;
    clearInterval(cleanup);
    if (renderHealthCheck) clearInterval(renderHealthCheck);
    // Allow in-flight requests to finish before disconnecting their database.
    setTimeout(() => process.exit(1), 30000).unref();
    server.close(async (error) => {
      if (error) process.exitCode = 1;
      await mongoose.disconnect().catch(() => { process.exitCode = 1; });
    });
  }
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

start().catch(async (error) => {
  console.error(error.code === 'EADDRINUSE' ? 'API port already in use' : 'Server startup failed. Check MongoDB connectivity and configuration.');
  process.exitCode = 1;
  await mongoose.disconnect();
});
