import assert from 'node:assert/strict';
import test from 'node:test';
import { getEnv } from '../src/config/env.js';
import { SignupChallenge } from '../src/models/SignupChallenge.js';
import { User } from '../src/models/User.js';
import { createSignupSmsSender } from '../src/services/signupSms.js';
import { fixture, password } from './fixture.js';

test('customer signup requires a current, unused code for the same phone', async (t) => {
  const { client, signupCodes } = await fixture(t);
  const actor = client();
  const other = client();
  await Promise.all([actor.request('/auth/me'), other.request('/auth/me')]);
  const phone = '9000000810';
  const account = { name: 'New Customer', phone, password: password() };
  const issue = (browser, phone) => browser.request('/auth/register/code', { method: 'POST', body: { phone } });
  const register = (browser, fields) => browser.request('/auth/register', { method: 'POST', body: { ...account, ...fields } });
  assert.equal((await register(actor)).status, 422);
  assert.equal(await User.countDocuments(), 0);

  const requests = await Promise.all([issue(actor, phone), issue(other, '+91 90000 00810')]);
  assert.deepEqual(requests.map(({ status }) => status).sort(), [202, 429]);
  const first = requests.find(({ status }) => status === 202).data;
  const code = signupCodes.get(phone);
  assert.match(code, /^\d{6}$/);
  assert.equal(first.previewCode, undefined);
  const stored = await SignupChallenge.findById(phone).select('+codeDigest');
  assert.match(stored.codeDigest, /^[a-f0-9]{64}$/);
  assert.ok((await SignupChallenge.collection.indexes()).some((index) => index.key.expiresAt === 1 && index.expireAfterSeconds === 0));
  const fields = { challengeId: first.challengeId, code };
  assert.equal((await register(other, { ...fields, phone: '9000000811' })).status, 422);
  const wrong = code === '000000' ? '000001' : '000000';
  for (let i = 0; i < 5; i++) assert.equal((await register(actor, { ...fields, code: wrong })).status, 422);
  assert.equal((await register(actor, fields)).status, 422);
  assert.equal(await User.countDocuments(), 0);
  assert.equal((await SignupChallenge.findById(phone)).attemptsLeft, 0);

  await SignupChallenge.updateOne({ _id: phone }, { $set: { resendAt: new Date(0) } });
  const second = (await issue(actor, phone)).data;
  assert.notEqual(second.challengeId, first.challengeId);
  assert.equal((await register(actor, fields)).status, 422);
  // Expiration must reject even if MongoDB has yet to delete the challenge.
  await SignupChallenge.updateOne({ _id: phone }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  const secondFields = { challengeId: second.challengeId, code: signupCodes.get(phone) };
  assert.equal((await register(actor, secondFields)).status, 422);

  await SignupChallenge.updateOne({ _id: phone }, { $set: { resendAt: new Date(0) } });
  const third = (await issue(actor, phone)).data;
  const finalFields = { challengeId: third.challengeId, code: signupCodes.get(phone) };
  const results = await Promise.all([register(actor, finalFields), register(other, finalFields)]);
  assert.equal(results.filter(({ status }) => status === 201).length, 1);
  assert.ok(results.every(({ status }) => [201, 409, 422].includes(status)));
  assert.equal(await SignupChallenge.countDocuments({ _id: phone }), 0);
  const user = await User.findOne({ phone });
  assert.ok(user.phoneVerifiedAt instanceof Date);
  assert.equal(await User.countDocuments({ phone }), 1);
  assert.equal((await register(actor, finalFields)).status, 409);
});

test('real SMS requires configuration and preview is disabled in production', async (t) => {
  assert.throws(() => getEnv({
    NODE_ENV: 'production', CLIENT_URL: 'https://store.example', MONGO_URI: 'mongodb://localhost/test',
    JWT_SECRET: password(), SIGNUP_OTP_PREVIEW: 'true',
  }), /SIGNUP_OTP_PREVIEW/);
  const { client } = await fixture(t, { sendSignupSms: null });
  const actor = client();
  await actor.request('/auth/me');
  const response = await actor.request('/auth/register/code', { method: 'POST', body: { phone: '9000000812' } });
  assert.equal(response.status, 503);
  assert.match(response.message, /Signup text messages/);
  assert.equal(await SignupChallenge.countDocuments(), 0);
});

test('a failed text cannot verify signup and keeps the resend cooldown', async (t) => {
  let attemptedCode;
  const { client } = await fixture(t, { sendSignupSms: async (_phone, code) => {
    attemptedCode = code;
    throw new Error('Provider unavailable');
  } });
  const actor = client();
  await actor.request('/auth/me');
  const phone = '9000000814';
  const request = { method: 'POST', body: { phone } };
  const failed = await actor.request('/auth/register/code', request);
  assert.equal(failed.status, 502);
  assert.match(failed.message, /couldn’t send a text/);
  assert.equal(failed.data, null);
  const challenge = await SignupChallenge.findById(phone);
  const result = await actor.request('/auth/register', { method: 'POST', body: {
    phone, name: 'Test Customer', password: password(), challengeId: challenge.challengeId, code: attemptedCode,
  } });
  assert.equal(result.status, 422);
  assert.equal((await actor.request('/auth/register/code', request)).status, 429);
  assert.equal(await User.countDocuments(), 0);
});

test('MSG91 sends the code through the SMS template and reports rejected requests', async () => {
  const env = { MSG91_AUTH_KEY: password(), MSG91_SIGNUP_TEMPLATE_ID: 'test-template' };
  const send = createSignupSmsSender(env, async (url, options) => {
    assert.equal(url, 'https://control.msg91.com/api/v5/flow');
    assert.equal(options.headers.authkey, env.MSG91_AUTH_KEY);
    assert.deepEqual(JSON.parse(options.body), {
      template_id: env.MSG91_SIGNUP_TEMPLATE_ID,
      recipients: [{ mobiles: '919000000813', OTP: '012345' }],
    });
    return Response.json({ type: 'success', message: 'test-id' });
  });
  await send('9000000813', '012345');
  const reject = createSignupSmsSender(env, async () => Response.json({ type: 'error' }));
  await assert.rejects(reject('9000000813', '012345'), /SMS provider rejected/);
});
