import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import express from 'express';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDatabase } from '../src/config/db.js';
import { getEnv } from '../src/config/env.js';
import { configureApp } from '../src/configureApp.js';
import { serveClient } from '../src/serveClient.js';
import { normalizePhone } from '../src/utils/phone.js';

export const password = () => randomBytes(20).toString('hex');

export async function fixture(t, { built = false, sendSignupSms, ...config } = {}) {
  const replica = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    instanceOpts: [{ launchTimeout: 45000 }],
  });
  let server;
  t.after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await replica.stop();
  });
  // Deliberately independent of .env and the machine's database and provider credentials.
  const env = getEnv({
    NODE_ENV: 'test', JWT_SECRET: password(), ...config,
    MONGO_URI: replica.getUri('launch'),
  });
  await connectDatabase(env.MONGO_URI);
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const app = express();
  const signupCodes = new Map();
  const captureSms = async (phone, code) => { signupCodes.set(phone, code); };
  configureApp(app, env, { sendSignupSms: sendSignupSms === null ? undefined : sendSignupSms ?? captureSms });
  if (built) serveClient(app, typeof built === 'string' ? built : undefined);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;

  function client() {
    const cookies = new Map();
    async function request(path, { method = 'GET', body, headers, raw } = {}) {
      const requestHeaders = new Headers({
        origin: env.CLIENT_URL,
        cookie: [...cookies].map(([key, value]) => key + '=' + value).join('; '),
        ...(body && { 'content-type': 'application/json' }),
        ...(method !== 'GET' && { 'X-CSRF-Token': cookies.get(env.CSRF_COOKIE_NAME) || '' }),
      });
      for (const [key, value] of Object.entries(headers || {})) {
        if (value === undefined) requestHeaders.delete(key);
        else requestHeaders.set(key, value);
      }
      const response = await fetch(base + '/api' + path, {
        method,
        headers: requestHeaders,
        body: raw ?? JSON.stringify(body),
      });
      for (const cookie of response.headers.getSetCookie()) {
        const [name, value] = cookie.split(';')[0].split('=');
        if (value) cookies.set(name, value);
        else cookies.delete(name);
      }
      return { status: response.status, headers: response.headers, ...await response.json() };
    }
    const signup = async (body) => {
      const response = await request('/auth/register/code', { method: 'POST', body: { phone: body.phone } });
      if (response.status !== 202) return response;
      return request('/auth/register', {
        method: 'POST',
        body: { ...body, challengeId: response.data.challengeId, code: signupCodes.get(normalizePhone(body.phone)) },
      });
    };
    return { cookies, request, signup };
  }
  return { base, env, client, signupCodes };
}

export async function startVite(t, base) {
  const { createServer } = await import('vite');
  const vite = await createServer({
    root: fileURLToPath(new URL('../../client/', import.meta.url)),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: {
      host: '127.0.0.1', port: 0, proxy: { '/api': base },
      watch: null, hmr: false, preTransformRequests: false,
    },
  });
  t.after(() => vite.close());
  await vite.listen();
  return vite.resolvedUrls.local[0];
}
