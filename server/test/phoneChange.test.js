import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTH_COOKIE_NAME } from '../src/config/constants.js';
import { User } from '../src/models/User.js';
import { fixture, password } from './fixture.js';

test('phone changes need the current password and a code bound to the new phone and account', async (t) => {
  const { client, signupCodes } = await fixture(t);
  const actor = client();
  const other = client();
  const oldSession = client();
  const guest = client();
  for (const browser of [actor, other, oldSession, guest]) await browser.request('/auth/me');

  const account = { name: 'Phone Shopper', phone: '9000000850', password: password() };
  const existingPhone = '9000000851';
  const destination = '9000000852';
  const login = (browser, phone) => browser.request('/auth/login', { method: 'POST', body: { phone, password: account.password } });
  const authorize = (currentPassword) => actor.request('/users/phone/authorize', { method: 'POST', body: { currentPassword } });
  const issue = (browser, body) => browser.request('/users/phone/code', { method: 'POST', body });
  const verify = (body) => actor.request('/users/phone', { method: 'PUT', body });

  const registered = await actor.signup(account);
  assert.equal(registered.status, 201);
  assert.equal((await other.signup({ ...account, phone: existingPhone })).status, 201);
  assert.equal((await login(oldSession, account.phone)).status, 200);
  assert.equal((await authorize(password())).status, 403);
  assert.equal((await issue(actor, { phone: destination })).status, 422);
  assert.equal((await actor.request('/users/profile', {
    method: 'PUT', body: { phone: destination, currentPassword: account.password },
  })).status, 422);

  const approved = await authorize(account.password);
  assert.equal(approved.status, 200);
  const { authorization } = approved.data;
  const payload = { authorization, phone: destination };
  assert.equal((await issue(guest, payload)).status, 401);
  assert.equal((await guest.request('/auth/me', { headers: { cookie: AUTH_COOKIE_NAME + '=' + authorization } })).status, 401);
  assert.equal((await issue(other, payload)).status, 403);
  assert.equal((await issue(actor, { ...payload, phone: existingPhone })).status, 409);
  assert.equal((await issue(actor, { ...payload, phone: account.phone })).status, 422);

  const signup = await guest.request('/auth/register/code', { method: 'POST', body: { phone: destination } });
  assert.equal(signup.status, 202);
  const signupCode = signupCodes.get(destination);

  const issued = await issue(actor, { ...payload, phone: '+91 90000 00852' });
  assert.equal(issued.status, 202);
  assert.equal(issued.data.previewCode, undefined);
  assert.equal((await issue(actor, payload)).status, 429);
  assert.equal((await actor.request('/auth/me')).data.phone, account.phone);
  assert.equal((await verify({ ...payload, challengeId: signup.data.challengeId, code: signupCode })).status, 422);
  const code = signupCodes.get(destination);
  const confirmation = { ...payload, challengeId: issued.data.challengeId, code };
  assert.equal((await verify({ ...confirmation, phone: '9000000853' })).status, 422);
  assert.equal((await verify({ ...confirmation, code: code === '000000' ? '000001' : '000000' })).status, 422);
  assert.equal((await actor.request('/auth/me')).data.phone, account.phone);

  const updated = await verify(confirmation);
  assert.equal(updated.status, 200);
  assert.equal(updated.data.id, registered.data.id);
  assert.equal((await actor.request('/auth/me')).data.phone, destination);
  assert.equal((await oldSession.request('/auth/me')).status, 401);
  assert.equal((await verify(confirmation)).status, 403);
  assert.equal((await login(guest, account.phone)).status, 401);
  assert.equal((await login(guest, destination)).data.id, registered.data.id);
  assert.ok((await User.findById(registered.data.id)).phoneVerifiedAt instanceof Date);
});
