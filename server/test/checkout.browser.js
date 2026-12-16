import test from 'node:test';
import { createHmac, randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { launchBrowser, fits } from './browser.js';
import { getRazorpay } from '../src/config/razorpay.js';

test('Phase 5 | 360px checkout with a local payment window', async (t) => {
  const { env, pageAt } = await launchBrowser(t, {
    RAZORPAY_KEY_ID: 'rzp_test_local', RAZORPAY_KEY_SECRET: randomUUID(), RAZORPAY_WEBHOOK_SECRET: randomUUID(),
  });
  const gateway = getRazorpay(env);
  const id = 'order_' + randomUUID();
  const payment = 'pay_' + randomUUID();
  const signature = createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(id + '|' + payment).digest('hex');
  let gatewayOrder;
  t.mock.method(gateway.orders, 'create', async (fields) => {
    gatewayOrder = { ...fields, id, status: 'created' };
    return gatewayOrder;
  });
  t.mock.method(gateway.orders, 'fetch', async () => gatewayOrder);
  t.mock.method(gateway.payments, 'fetch', async () => ({
    id: payment, order_id: id, amount: gatewayOrder.amount, currency: 'INR', status: 'captured',
  }));
  const page = await pageAt(360);
  // No provider traffic. Exercise dismissal on the first open and success on retry.
  await page.route('https://checkout.razorpay.com/v1/checkout.js', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `let dismissed = false;
      window.Razorpay = class {
        constructor(options) { this.options = options; }
        on() {}
        open() {
          if (!dismissed) { dismissed = true; return this.options.modal.ondismiss(); }
          this.options.handler({
            razorpay_order_id: this.options.order_id, razorpay_payment_id: '${payment}', razorpay_signature: '${signature}'
          });
        }
      };`,
  }));
  const field = (name) => page.getByLabel(name, { exact: true });
  const button = (name) => page.getByRole('button', { name, exact: true });
  await page.goto('/register');
  await field('Name').fill('Checkout shopper');
  await field('Email').fill('checkout@example.com');
  await field('Password').fill(randomUUID());
  await button('Create account').click();
  await expect(page).toHaveURL(/\/shop$/);
  await page.goto('/product/mint-temple-border-saree');
  await button('Add to bag').click();
  await page.getByText('View bag').click();
  await field('Promo code').fill('welcome10');
  await button('Apply').click();
  await expect(page.getByText('WELCOME10 applied')).toBeVisible();
  await button('Continue to checkout').click();
  await expect(page.getByText('WELCOME10 applied')).toBeVisible();
  await page.route('**/api/orders/quote', (route) => route.fulfill({
    status: 503, json: { success: false, message: 'Could not calculate shipping.' },
  }), { times: 1 });
  await button('Remove').click();
  await expect(page.getByText(/Could not calculate shipping/)).toBeVisible();
  await button('Try again').click();
  await expect(page.getByText('Free', { exact: true })).toBeVisible();
  await expect(field('Promo code')).toHaveValue('');
  await field('Promo code').fill('welcome10');
  await button('Apply').click();
  await expect(page.getByText('WELCOME10 applied')).toBeVisible();
  await field('Recipient name').fill('Checkout shopper');
  await field('Delivery phone (optional)').fill('9000000000');
  await field('Street address').fill('20 Example Street');
  await field('City').fill('Chennai');
  await field('State').fill('Tamil Nadu');
  await field('PIN code').fill('600001');
  await button('Save address').click();
  await expect(page.getByText('Free', { exact: true })).toBeVisible();
  await expect(page.getByText(/₹3,999/).first()).toBeVisible();
  await fits(page);
  await button('Continue to payment').click();
  const pay = page.getByRole('button', { name: /Pay ₹3,999/ });
  await pay.click();
  await expect(page.getByText(/Payment window closed/)).toBeVisible();
  await fits(page);
  await pay.click();
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();
  await expect(page.getByText('Mint Temple Border Saree')).toBeVisible();
  await fits(page);
  await page.getByRole('link', { name: 'View order' }).click();
  await expect(page.getByText('Payment captured')).toBeVisible();
  // An old payment link must lead to order status once payment is complete.
  const orderPath = new URL(page.url()).pathname;
  await page.goto(orderPath.replace('/orders/', '/payment/'));
  await expect(page).toHaveURL((url) => url.pathname === orderPath);
  await expect(page.getByText('Payment captured')).toBeVisible();
  await fits(page);
});
