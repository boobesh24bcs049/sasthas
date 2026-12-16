import express from 'express';
import { connectDatabase } from './config/db.js';
import { getEnv } from './config/env.js';
import { configureApp } from './configureApp.js';
import { cleanupOrphanedProductImages } from './services/cleanupCloudinaryUploads.js';

const env = getEnv();
await connectDatabase(env.MONGO_URI);
const app = express();
configureApp(app, env);
const server = app.listen(env.PORT, '0.0.0.0', () => console.log(`Sasthas API listening on port ${env.PORT}`));
const cloudinaryCleanup = setInterval(() => cleanupOrphanedProductImages(env).catch(() => console.warn('Cloudinary orphan cleanup failed')), 6 * 60 * 60 * 1000);
cloudinaryCleanup.unref();

async function shutdown(signal) {
  console.log(`${signal} received; closing server`);
  clearInterval(cloudinaryCleanup);
  server.close(() => process.exit(0));
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
