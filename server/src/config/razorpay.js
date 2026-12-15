import Razorpay from 'razorpay';
export function getRazorpay(env) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) { const error = new Error('Razorpay is not configured'); error.statusCode = 503; throw error; }
  return new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
}
