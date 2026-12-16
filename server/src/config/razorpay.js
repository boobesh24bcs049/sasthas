import Razorpay from 'razorpay';

const clients = new WeakMap();

export function checkoutKey(env) {
  return !env.DEMO_MODE && env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET ? env.RAZORPAY_KEY_ID : null;
}

export function getRazorpay(env) {
  if (!checkoutKey(env)) {
    throw Object.assign(new Error('Razorpay is not configured'), { statusCode: 503 });
  }
  if (!clients.has(env)) {
    clients.set(env, new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET }));
  }
  return clients.get(env);
}
