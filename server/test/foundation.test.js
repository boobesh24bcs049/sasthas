import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import { getEnv } from '../src/config/env.js';
import { prepareUserIndexes } from '../src/config/db.js';
import { AUTH_COOKIE_NAME } from '../src/config/constants.js';
import { User } from '../src/models/User.js';
import { phoneMatchPattern } from '../src/utils/phone.js';
import { loginSchema, passwordSchema } from '../src/validators/auth.js';
import { profileSchema } from '../src/validators/store.js';
import { fixture, password, startVite } from './fixture.js';

test('phone matching respects the local number and password validation counts UTF-8 bytes', () => {
  assert.ok(phoneMatchPattern('9112345678').test('+91 91123-45678'));
  assert.ok(!phoneMatchPattern('12345678').test('9112345678'));
  const phone = '9112345678';
  const currentPassword = 'é'.repeat(37);
  assert.ok(loginSchema.safeParse({ phone, password: 'é'.repeat(36) }).success);
  assert.ok(!loginSchema.safeParse({ phone, password: currentPassword }).success);
  assert.ok(!passwordSchema.safeParse({ currentPassword, newPassword: password() }).success);
  assert.ok(!profileSchema.safeParse({ phone, currentPassword }).success);
});

test('failed sign-ins share a limit across phone formats without blocking other phones', async (t) => {
  const { client } = await fixture(t);
  const actor = client();
  await actor.request('/auth/me');
  const account = { name: 'Test Shopper', phone: '9000000700', password: password() };
  assert.equal((await actor.request('/auth/register', { method: 'POST', body: account })).status, 201);
  const login = (body) => actor.request('/auth/login', { method: 'POST', body });
  assert.equal((await login(account)).status, 200);
  const invalid = { phone: account.phone, password: password() };
  for (let i = 0; i < 5; i++) assert.equal((await login(invalid)).status, 401);
  const limited = await login({ ...invalid, phone: '+91 90000 00700' });
  assert.equal(limited.status, 429);
  assert.ok(limited.headers.has('retry-after'));
  assert.equal((await login({ ...invalid, phone: '9000000701' })).status, 401);

  const profile = (body) => actor.request('/users/profile', { method: 'PUT', body });
  const change = (currentPassword) => actor.request('/users/password', {
    method: 'PUT', body: { currentPassword, newPassword: password() },
  });
  assert.equal((await change(invalid.password)).status, 401);
  for (let i = 0; i < 4; i++) {
    assert.equal((await profile({ phone: '9000000701', currentPassword: invalid.password })).status, 403);
  }
  assert.equal((await change(account.password)).status, 429);
  assert.equal((await profile({ name: 'Updated Name' })).status, 200);
});

test('deployment configuration validates origins and accepts blank optional seed fields', () => {
  const config = { NODE_ENV: 'production', MONGO_URI: 'mongodb://localhost/example', JWT_SECRET: password() };
  assert.throws(() => getEnv(config), /CLIENT_URL/);
  assert.throws(() => getEnv({ ...config, CLIENT_URL: 'invalid input' }), (error) =>
    error.message.includes('CLIENT_URL') && !error.message.includes('invalid input'));
  assert.throws(() => getEnv({ ...config, CLIENT_URL: 'https://store.example/shop' }), /CLIENT_URL/);
  const env = getEnv({ ...config, CLIENT_URL: 'https://store.example/', SEED_ADMIN_EMAIL: '', SEED_ADMIN_PHONE: '', SEED_ADMIN_PASSWORD: '' });
  assert.equal(env.CLIENT_URL, 'https://store.example');
  assert.equal(env.SEED_ADMIN_EMAIL, undefined);
  assert.equal(env.SEED_ADMIN_PHONE, undefined);
});

test('Phase 1 | API and client launch checks', async (t) => {
  const { client, env, base } = await fixture(t, {
    NODE_ENV: 'production', CLIENT_URL: 'https://store.example', CSRF_COOKIE_NAME: 'store_csrf',
  });
  const shopper = client();
  const account = { name: 'Test Customer', phone: '9000000400', password: password() };

  await t.test('Vite serves React routes and proxies API health to MongoDB', async (tt) => {
    const url = await startVite(tt, base);
    const home = await fetch(url + 'shop');
    assert.match(await home.text(), /id="root"/);
    const entry = await fetch(url + 'src/main.jsx');
    assert.equal(entry.status, 200);
    await entry.text();
    const css = await fetch(url + 'src/styles.css?direct');
    assert.equal(css.status, 200);
    assert.match(await css.text(), /\.bg-cream/);
    const health = await fetch(url + 'api/health');
    assert.equal(health.status, 200);
    assert.equal((await health.json()).data.database, 'connected');
    assert.equal(health.headers.get('cache-control'), 'no-store');
  });

  await t.test('session bootstrap and CSRF checks', async () => {
    const first = await shopper.request('/auth/me');
    assert.equal(first.status, 401);
    assert.equal(first.headers.get('access-control-allow-origin'), env.CLIENT_URL);
    assert.equal(first.headers.get('access-control-allow-credentials'), 'true');
    assert.ok(shopper.cookies.has(env.CSRF_COOKIE_NAME));
    const register = { method: 'POST', body: account };
    assert.equal((await client().request('/auth/register', register)).status, 403);
    assert.equal((await shopper.request('/auth/register', { ...register, headers: { 'X-CSRF-Token': 'mismatch' } })).status, 403);
    for (const origin of ['https://unrelated.example', 'null']) {
      const rejected = await shopper.request('/auth/register', { ...register, headers: { origin } });
      assert.equal(rejected.status, 403);
      assert.equal(rejected.message, 'Request origin is not allowed');
    }
    const foreignReferer = await shopper.request('/auth/register', {
      ...register,
      headers: { origin: undefined, referer: 'https://unrelated.example/login' },
    });
    assert.equal(foreignReferer.status, 403);
    const invalid = await shopper.request('/auth/register', { ...register, raw: '{' });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.message, 'Invalid JSON body');
  });

  await t.test('registration sets host-only, secure HttpOnly session and readable CSRF cookie', async () => {
    const emailOnly = await shopper.request('/auth/register', {
      method: 'POST',
      body: { name: account.name, email: 'shopper@example.com', password: account.password },
    });
    assert.equal(emailOnly.status, 422);
    const registered = await shopper.request('/auth/register', { method: 'POST', body: { ...account, role: 'admin' } });
    assert.equal(registered.status, 201);
    assert.equal(registered.data.role, 'user');
    assert.ok(!('passwordHash' in registered.data));
    const cookies = registered.headers.getSetCookie();
    const auth = cookies.find((cookie) => cookie.startsWith(AUTH_COOKIE_NAME + '='));
    assert.ok(auth?.includes('HttpOnly') && auth.includes('Secure') && auth.includes('SameSite=Lax') && !auth.includes('Domain='));
    assert.ok(cookies.some((cookie) => cookie.startsWith(env.CSRF_COOKIE_NAME + '=') && !cookie.includes('HttpOnly')));
    assert.equal((await shopper.request('/auth/me')).data.phone, account.phone);
  });

  await t.test('admin, catalog and operations routes share role enforcement', async () => {
    const admin = client();
    const email = 'admin@example.com';
    const phone = '9000000401';
    const secret = password();
    await User.create({ name: 'Admin', email, phone, phoneKey: phone, passwordHash: await bcrypt.hash(secret, 10), role: 'admin' });
    await admin.request('/auth/me');
    for (const body of [{ email, password: secret }, { phone: email, password: secret }]) {
      const denied = await admin.request('/auth/login', { method: 'POST', body });
      assert.equal(denied.status, 422);
      assert.equal(admin.cookies.has(AUTH_COOKIE_NAME), false);
    }
    const login = await admin.request('/auth/login', { method: 'POST', body: { phone, password: secret } });
    assert.equal(login.data.role, 'admin');
    for (const path of ['/admin/ping', '/admin/categories', '/admin/coupons']) {
      assert.equal((await client().request(path)).status, 401);
      assert.equal((await shopper.request(path)).status, 403);
      assert.equal((await admin.request(path)).status, 200);
    }
  });

  await t.test('upgrades the legacy email index and signs in phone-only shoppers', async () => {
    await User.collection.createIndex({ email: 1 }, { unique: true });
    await prepareUserIndexes();
    await prepareUserIndexes();
    const indexes = await User.collection.indexes();
    assert.ok(indexes.some((index) => index.name === 'email_unique_when_present' && index.unique && index.sparse));
    assert.ok(!indexes.some((index) => index.name === 'email_1'));
    assert.equal(await User.countDocuments({ email: 'admin@example.com' }), 1);

    const createShopper = async (phone) => {
      const actor = client();
      await actor.request('/auth/me');
      const credentials = { name: 'Phone Shopper', phone, password: password() };
      const result = await actor.request('/auth/register', { method: 'POST', body: credentials });
      return { actor, credentials, result };
    };
    const competing = await Promise.all([createShopper('+91 90000 10001'), createShopper('9000010001')]);
    assert.deepEqual(competing.map(({ result }) => result.status).sort(), [201, 409]);
    const { actor, credentials, result } = competing.find((entry) => entry.result.status === 201);
    assert.equal(result.data.phone, '9000010001');
    assert.ok(!('email' in result.data));
    assert.equal((await createShopper('9000010002')).result.status, 201);
    assert.equal((await createShopper('nonnumeric1234567')).result.status, 422);
    const updatePhone = (phone, currentPassword) => actor.request('/users/profile', { method: 'PUT', body: { phone, currentPassword } });
    assert.equal((await updatePhone('')).status, 422);
    assert.equal((await updatePhone('9000010001')).status, 200);
    assert.equal((await updatePhone('9000010003')).status, 422);
    assert.equal((await updatePhone('9000010003', password())).status, 403);
    assert.equal((await updatePhone('9000010002', credentials.password)).status, 409);
    assert.equal((await updatePhone('+91 90000 10003', credentials.password)).status, 200);
    await actor.request('/auth/logout', { method: 'POST' });
    const signIn = (phone) => actor.request('/auth/login', { method: 'POST', body: { phone, password: credentials.password } });
    assert.equal((await signIn('9000010001')).status, 401);
    assert.equal((await signIn('9000010003')).data.id, result.data.id);
  });

  await t.test('admin sign-in rejection preserves existing customer sessions', async () => {
    const otherBrowser = client();
    await otherBrowser.request('/auth/me');
    const login = await otherBrowser.request('/auth/login', { method: 'POST', body: account });
    assert.equal(login.status, 200);
    const rejected = await shopper.request('/auth/login', {
      method: 'POST', body: { ...account, portal: 'admin' },
    });
    assert.equal(rejected.status, 403);
    assert.deepEqual(rejected.headers.getSetCookie(), []);
    assert.equal((await shopper.request('/auth/me')).data.role, 'user');
    assert.equal((await otherBrowser.request('/auth/me')).data.role, 'user');
  });

  await t.test('password change and logout invalidate concurrent sessions', async () => {
    const second = client();
    await second.request('/auth/me');
    const login = () => second.request('/auth/login', { method: 'POST', body: account });
    assert.equal((await login()).status, 200);
    const newPassword = password();
    const change = await shopper.request('/users/password', { method: 'PUT', body: { currentPassword: account.password, newPassword } });
    assert.equal(change.status, 200);
    assert.equal((await second.request('/auth/me')).status, 401);
    account.password = newPassword;
    assert.equal((await login()).status, 200);
    assert.equal((await shopper.request('/auth/login', { method: 'POST', body: account })).status, 200);
    assert.equal((await shopper.request('/auth/logout', { method: 'POST' })).status, 200);
    assert.equal((await second.request('/auth/me')).status, 401);
    assert.ok(!shopper.cookies.has(AUTH_COOKIE_NAME));
  });
});
