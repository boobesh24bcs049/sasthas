import express from 'express';
import { connectDatabase, databaseHealth } from './config/db.js';
import { getEnv } from './config/env.js';
import { configureApp } from './configureApp.js';
import { failure } from './utils/apiResponse.js';

const env = getEnv();
let pendingConnection;
let indexesReady = false;

async function waitForDatabase(req, res, next) {
  if (!indexesReady || databaseHealth() !== 'connected') {
    pendingConnection ??= connectDatabase(env.MONGO_URI)
      .then(() => { indexesReady = true; })
      .catch(() => {
        indexesReady = false;
        console.error('Could not connect to MongoDB');
      })
      .finally(() => {
        pendingConnection = undefined;
      });
    await pendingConnection;
    if (!indexesReady || databaseHealth() !== 'connected') {
      return failure(res, { status: 503, message: 'Database unavailable' });
    }
  }
  next();
}

const app = express();
configureApp(app, env, { databaseMiddleware: waitForDatabase });

export default app;
