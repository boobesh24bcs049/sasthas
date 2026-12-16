import { getEnv } from './env.js';

const env = getEnv();
if (env.DEMO_MODE) {
  console.log('Demo mode is enabled. Checkout skips Razorpay and images use MongoDB. Set DEMO_MODE=false to check provider settings.');
  process.exit(0);
}
const providers = {
  Cloudinary: ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'],
  Razorpay: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'],
};

for (const [provider, fields] of Object.entries(providers)) {
  const missing = fields.filter((field) => !env[field]?.trim());
  if (missing.length) {
    console.error(provider + ' needs ' + missing.join(', '));
    process.exitCode = 1;
  } else if (provider === 'Razorpay' && !env.RAZORPAY_KEY_ID.startsWith('rzp_test_')) {
    console.error('Use a Razorpay test key for the launch rehearsal.');
    process.exitCode = 1;
  } else {
    console.log(provider + ' settings present. Provider access still needs a real test.');
  }
}
