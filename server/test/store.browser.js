import test from 'node:test';
import { randomBytes } from 'node:crypto';
import { expect } from '@playwright/test';
import { launchBrowser, fits } from './browser.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { User } from '../src/models/User.js';

test('Phase 4 | guest shopping, accounts and reviews without WebGL', async (t) => {
  const { pageAt } = await launchBrowser(t);
  await t.test('A failed session check can be retried without blocking the catalog', async () => {
    const page = await pageAt(390);
    await page.route('**/api/auth/me', (route) => route.fulfill({
      status: 503, json: { success: false, message: 'Service temporarily unavailable' },
    }), { times: 1 });
    await page.goto('/shop');
    const retry = page.getByRole('alert').getByRole('button', { name: 'Try again' });
    const add = page.getByRole('button', { name: 'Ready to add' }).first();
    await expect(add).toBeVisible();
    await expect(add).toBeDisabled();
    await retry.click();
    await expect(add).toBeEnabled();
    await page.goto('/missing-page');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to the boutique' }).click();
    await expect(page).toHaveURL(/\/shop$/);
    await page.close();
  });
  await t.test('Product grids and Home navigation at phone, tablet and desktop widths', async () => {
    const page = await pageAt(360);
    await page.goto('/shop');
    const grid = page.locator('.product-grid-enter');
    await expect(grid).toBeVisible();
    for (const [width, columns] of [[360, 2], [390, 2], [768, 3], [1024, 4], [1280, 4]]) {
      await page.setViewportSize({ width, height: 840 });
      await expect.poll(() => grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(columns);
      await expect(page.getByRole('button', { name: 'Filters' })).toHaveCount(0);
      await expect(page.getByRole('group', { name: 'Product filters' })).toHaveCount(0);
      await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveCount(0);
      await fits(page);
    }
    await page.setViewportSize({ width: 360, height: 840 });
    await page.goto('/shop?search=Mogra&sort=price_asc');
    await expect(page).toHaveURL(/\/shop\?search=Mogra$/);
    await expect(grid.getByTitle('Mogra Embroidered Blouse')).toBeVisible();
    const navigation = page.getByRole('navigation', { name: 'Store navigation' });
    const home = navigation.getByRole('link', { name: 'Home', exact: true });
    await navigation.getByRole('button', { name: 'Categories', exact: true }).click();
    await expect(navigation.getByRole('link', { name: 'Shop all', exact: true })).toBeVisible();
    await expect(navigation.getByRole('link', { name: 'Contact', exact: true })).toBeVisible();
    await expect(navigation.getByRole('link', { name: /New arrivals/i })).toHaveCount(0);
    await home.click();
    await expect(page).toHaveURL((url) => url.pathname === '/');
    await expect(page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Home' }))
      .toHaveAttribute('aria-current', 'page');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: 'Ready to wear', exact: true })).toBeVisible();
    await expect(page.getByRole('contentinfo').getByRole('navigation', { name: 'Customer care' })).toBeVisible();
    await main.getByRole('link', { name: 'New arrivals', exact: true }).click();
    await expect(page).toHaveURL(/\/#new-arrivals$/);
    const arrivals = main.getByRole('region', { name: 'New arrivals' });
    await expect(arrivals.getByRole('heading', { level: 2, name: 'New arrivals' })).toBeInViewport();
    await expect(arrivals.locator('article')).toHaveCount(4);

    await page.setViewportSize({ width: 1280, height: 840 });
    await expect(navigation.getByRole('link')).toHaveText(['Home', 'Shop all', 'Contact']);
    const shopAll = navigation.getByRole('link', { name: 'Shop all', exact: true });
    await shopAll.hover();
    await expect(shopAll).toHaveCSS('color', 'rgb(107, 31, 42)');
    await shopAll.click();
    await expect(page).toHaveURL(/\/shop$/);
    await expect(shopAll).toHaveAttribute('aria-current', 'page');
    await expect(home).toBeVisible();
    await expect(home).not.toHaveAttribute('aria-current', 'page');
    await home.click();
    await expect(home).toHaveAttribute('aria-current', 'page');
    await page.close();
  });
  await t.test('Signing in from another tab merges the latest guest bag once', async () => {
    const signup = await pageAt(390);
    await signup.goto('/register');
    await signup.getByLabel('Name', { exact: true }).fill('Two tabs');
    const shop = await signup.context().newPage();
    await shop.goto('/product/mogra-embroidered-blouse');
    await shop.getByRole('button', { name: 'S', exact: true }).click();
    await shop.getByRole('button', { name: 'Add to bag', exact: true }).click();
    await expect(shop.getByText('View bag')).toBeVisible();
    await signup.getByLabel('Phone number', { exact: true }).fill('9000000001');
    await signup.getByLabel('Password', { exact: true }).fill(randomBytes(16).toString('hex'));
    const refreshed = shop.waitForEvent('load');
    await signup.getByRole('button', { name: 'Create account' }).click();
    await expect(signup).toHaveURL(/\/shop$/);
    await refreshed;
    await shop.goto('/cart');
    await expect(shop.getByText('1 item', { exact: true })).toBeVisible();
    await expect(shop.getByText('Mogra Embroidered Blouse', { exact: true })).toBeVisible();
    await signup.context().close();
  });
  for (const width of [360, 1280]) {
    await t.test('Full customer journey at ' + width + 'px', async () => {
      const page = await pageAt(width);
      const phone = String(9000000000 + width);
      const password = randomBytes(16).toString('hex');
      const button = (name) => page.getByRole('button', { name, exact: true });
      const field = (name) => page.getByLabel(name, { exact: true });
      const main = page.getByRole('main');
      const productName = 'Mogra Embroidered Blouse';
      await page.goto('/register');
      await field('Name').fill('New customer');
      await expect(field('Email')).toHaveCount(0);
      await field('Phone number').fill(phone);
      await field('Password').fill(password);
      await button('Create account').click();
      await expect(page).toHaveURL(/\/shop$/);
      await page.goto('/profile');
      await button('Sign out').click();
      await expect(page).toHaveURL(/\/login$/);

      await page.goto('/');
      await expect(main.getByRole('heading', { level: 1 })).toBeVisible();
      await fits(page);
      await main.getByRole('link', { name: 'Shop all', exact: true }).click();
      await expect(main.getByRole('heading', { name: 'Shop all', exact: true })).toBeVisible();
      await expect(main.locator('article').first()).toBeVisible();
      await fits(page);
      if (width < 768) await button('Search').click();
      await field('Search the store').fill('Mogra');
      await field('Search the store').press('Enter');
      await expect(main.getByText('Search results', { exact: true })).toBeVisible();
      await main.getByRole('link', { name: productName }).first().click();
      await button('S').click();
      await button('Add to bag').click();
      await main.getByText('View bag').click();
      await button('Increase quantity').click();
      await expect(main.getByText('2 items', { exact: true })).toBeVisible();
      await page.reload();
      await expect(main.getByText('2 items', { exact: true })).toBeVisible();
      await fits(page);
      await field('Promo code').fill('welcome10');
      await button('Apply').click();
      await field('Phone number').fill(phone);
      await field('Password').fill(password);
      await button('Sign in').click();
      await expect(page).toHaveURL((url) => url.pathname === '/');
      const shortcuts = page.getByRole('navigation', { name: width < 768 ? 'Mobile navigation' : 'Customer actions' });
      await shortcuts.getByRole('link', { name: /^Bag/ }).click();
      await expect(page).toHaveURL(/\/cart$/);
      await expect(main.getByText('2 items', { exact: true })).toBeVisible();
      await expect(main.getByText('WELCOME10 applied')).toBeVisible();
      await expect(main.getByText(/₹300/).first()).toBeVisible();
      await page.reload();
      await expect(main.getByText('2 items', { exact: true })).toBeVisible();

      await page.goto('/category/sarees');
      const save = main.getByRole('button', { name: /Save to wishlist .*Mint Temple Border Saree/ });
      await save.click();
      await expect(main.getByRole('button', { name: /Remove from wishlist .*Mint Temple Border Saree/ })).toBeVisible();
      await page.goto('/wishlist');
      await button('Move to bag').click();
      await expect(main.getByText('Your saved collection is empty.')).toBeVisible();
      await page.goto('/cart');
      await expect(main.getByText('3 items', { exact: true })).toBeVisible();

      await page.goto('/profile');
      await field('Name').fill('Updated customer');
      await button('Save account details').click();
      await expect(main.getByText('Profile updated')).toBeVisible();
      await field('Recipient name').fill('Test recipient');
      await field('Street address').fill('23 Example Street');
      await field('City').fill('Chennai');
      await field('State').fill('Tamil Nadu');
      await field('PIN code').fill('600001');
      await field('Make this my default delivery address').check();
      await button('Save address').click();
      await expect(main.getByText('Address added')).toBeVisible();
      await page.reload();
      await expect(field('Name')).toHaveValue('Updated customer');
      await button('Edit').click();
      await field('Street address').fill('24 Example Street');
      await button('Update address').click();
      await expect(main.getByText('Address updated')).toBeVisible();
      await fits(page);
      await button('Remove').click();
      await button('Keep address').click();
      await expect(main.getByText('24 Example Street')).toBeVisible();
      await button('Remove').click();
      await button('Remove address').click();
      await expect(main.getByText('Address removed')).toBeVisible();

      // A delivered fixture exercises review eligibility without creating a payment.
      const user = await User.findOne({ phone });
      const product = await Product.findOne({ name: productName });
      await Order.create({
        orderNumber: 'REVIEW-' + width, user: user._id, status: 'delivered',
        items: [{ product: product._id, variantId: product.variants[0]._id, qty: 1 }],
        subtotal: 2199, total: 2199,
      });
      await page.goto('/product/' + product.slug);
      await main.getByText('Write a review').click();
      await page.getByRole('combobox', { name: 'Rating' }).selectOption('5');
      await field('Your review').fill('The fit was just right.');
      await button('Save review').click();
      await expect(main.getByText('Your review was saved.')).toBeVisible();
      await page.reload();
      await expect(main.locator('li').getByText('The fit was just right.').first()).toBeVisible();
      await fits(page);
      await page.goto('/profile');
      await main.getByText('Change password').click();
      await field('Current password').fill(password);
      const updated = randomBytes(16).toString('hex');
      await field('New password').fill(updated);
      await field('Confirm new password').fill(updated);
      await button('Update password').click();
      await expect(main.getByText('Password changed. Please sign in again.')).toBeVisible();
      await field('Phone number').fill(phone);
      await field('Password').fill(updated);
      await button('Sign in').click();
      await expect(page).toHaveURL((url) => url.pathname === '/');
      await page.goto('/profile');
      await expect(field('Name')).toHaveValue('Updated customer');
      await User.updateOne({ phone }, { $inc: { tokenVersion: 1 } });
      await main.getByRole('link', { name: 'View your orders' }).click();
      await expect(page).toHaveURL(/\/login$/);
      await expect(main.getByText(/Your session expired/)).toBeVisible();
      await field('Phone number').fill(phone);
      await field('Password').fill(updated);
      await button('Sign in').click();
      await expect(page).toHaveURL((url) => url.pathname === '/');
      await page.goto('/orders');
      await expect(main.getByText('REVIEW-' + width)).toBeVisible();
      await page.close();
    });
  }
});
