import test from 'node:test';
import { randomBytes } from 'node:crypto';
import { expect } from '@playwright/test';
import { launchBrowser, fits, verifySignup } from './browser.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { User } from '../src/models/User.js';

test('Phone change on mobile asks for the password before the new phone and code', async (t) => {
  const { pageAt } = await launchBrowser(t);
  const page = await pageAt(360);
  const password = randomBytes(16).toString('hex');
  await page.goto('/register');
  await page.getByLabel('Name', { exact: true }).fill('Phone Shopper');
  await page.getByLabel('Phone number', { exact: true }).fill('9000000855');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await verifySignup(page);
  await expect(page).toHaveURL(/\/shop$/);
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Edit account details' }).click();
  await page.getByRole('button', { name: 'Change phone number' }).click();
  const dialog = page.getByRole('dialog');
  const currentPassword = dialog.getByLabel('Current password');
  const newPhone = dialog.getByLabel('New phone number');
  await expect(newPhone).toHaveCount(0);
  await currentPassword.fill(password);
  await dialog.getByRole('button', { name: 'Verify password' }).click();
  await expect(newPhone).toBeFocused();
  await newPhone.fill('9000000856');
  await dialog.getByRole('button', { name: 'Send verification code' }).click();
  const preview = dialog.getByTestId('phone-change-preview-code');
  await expect(preview).toHaveText(/^\d{6}$/);
  await expect(dialog.getByRole('button', { name: /^Resend in/ })).toBeDisabled();
  await dialog.getByLabel('Verification code').fill(await preview.textContent());
  await dialog.getByRole('button', { name: 'Verify and update number' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Phone number updated' })).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('9000000856', { exact: true })).toBeVisible();
  await fits(page);
  await page.reload();
  await expect(page.getByText('9000000856', { exact: true })).toBeVisible();
  await page.close();
});

test('Phase 4 | guest shopping, accounts and reviews without WebGL', async (t) => {
  const { pageAt } = await launchBrowser(t);
  await t.test('A failed session check can be retried without blocking the catalog', async () => {
    const page = await pageAt(390);
    await page.route('**/api/auth/me', (route) => route.fulfill({
      status: 503, json: { success: false, message: 'Service temporarily unavailable' },
    }), { times: 1 });
    await page.goto('/shop');
    const retry = page.getByRole('alert').getByRole('button', { name: 'Try again' });
    const add = page.getByRole('button', { name: 'Add to bag' }).first();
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
  await t.test('Product grids and category navigation at phone, tablet and desktop widths', async () => {
    const page = await pageAt(360);
    await page.goto('/shop');
    const main = page.getByRole('main');
    const grid = page.locator('.product-grid-enter');
    const shopHeading = main.getByRole('heading', { name: 'Shop all', exact: true });
    await expect(grid).toBeVisible();
    await expect(shopHeading).toBeVisible();
    await expect(main.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Home', exact: true })).toHaveAttribute('href', '/');
    for (const [width, columns] of [[320, 2], [360, 2], [390, 2], [430, 2], [768, 3], [1024, 4], [1280, 4]]) {
      await page.setViewportSize({ width, height: 840 });
      await expect.poll(() => grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(columns);
      await expect(page.getByRole('button', { name: 'Filters' })).toHaveCount(0);
      await expect(page.getByRole('group', { name: 'Product filters' })).toHaveCount(0);
      await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveCount(0);
      await expect(page.getByRole('navigation', { name: 'Shop categories' })).toHaveCount(0);
      await fits(page);
    }
    await page.setViewportSize({ width: 360, height: 840 });
    const actions = page.getByRole('navigation', { name: 'Customer actions' });
    const searchToggle = actions.getByRole('button', { name: 'Search', exact: true });
    const search = page.getByRole('searchbox', { name: 'Search the store' });
    await searchToggle.click();
    await expect(search).toBeFocused();
    await search.fill('Sarees');
    await page.getByRole('button', { name: 'Clear search', exact: true }).click();
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
    await search.press('Escape');
    await expect(searchToggle).toBeFocused();
    await expect(search).toBeHidden();
    await searchToggle.click();
    await shopHeading.click();
    await expect(search).toBeHidden();
    await searchToggle.click();
    await search.fill('Mogra');
    await search.press('Enter');
    await expect(page).toHaveURL(/\/shop\?search=Mogra$/);
    await expect(page.getByRole('main')).toBeFocused();
    await expect(grid.getByTitle('Mogra Embroidered Blouse')).toBeVisible();
    await page.goto('/shop?search=Mogra&sort=price_asc');
    await expect(page).toHaveURL(/\/shop\?search=Mogra$/);
    await expect(grid.getByTitle('Mogra Embroidered Blouse')).toBeVisible();
    await page.goto('/shop?search=unmatchedcollectionname');
    await expect(page.getByRole('heading', { name: 'No matching products' })).toBeVisible();
    const navigation = page.getByRole('navigation', { name: 'Store navigation' });
    const home = navigation.getByRole('link', { name: 'Home', exact: true });
    const categoriesButton = navigation.getByRole('button', { name: 'Categories', exact: true });
    const categories = navigation.getByRole('list', { name: 'Product categories' });
    await categoriesButton.click();
    await categories.getByRole('link', { name: 'Blouses', exact: true }).click();
    await expect(page).toHaveURL(/\/category\/blouses$/);
    await expect(grid.getByTitle('Mogra Embroidered Blouse')).toBeVisible();
    await expect(categoriesButton).toHaveAttribute('aria-expanded', 'false');
    await categoriesButton.click();
    await expect(navigation.getByRole('link', { name: 'Shop all', exact: true })).toBeVisible();
    await expect(navigation.getByRole('link', { name: 'Contact', exact: true })).toBeVisible();
    await expect(navigation.getByRole('link', { name: /New arrivals/i })).toHaveCount(0);
    await home.click();
    await expect(page).toHaveURL((url) => url.pathname === '/');
    await expect(page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Home' }))
      .toHaveAttribute('aria-current', 'page');
    await expect(main.getByRole('heading', { name: 'Ready to wear', exact: true })).toBeVisible();
    const previousCategory = main.getByRole('button', { name: 'Previous category' });
    await expect(previousCategory).toBeDisabled();
    await main.getByRole('button', { name: 'Next category' }).click();
    await expect(previousCategory).toBeEnabled();
    await page.setViewportSize({ width: 430, height: 840 });
    await fits(page);
    await page.setViewportSize({ width: 360, height: 840 });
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
    await categoriesButton.press('Enter');
    await expect(categories.getByRole('link', { name: 'Sarees', exact: true })).toBeVisible();
    await categoriesButton.press('Escape');
    await expect(categories).toHaveCount(0);
    await expect(categoriesButton).toBeFocused();
    await categoriesButton.click();
    await categories.getByRole('link', { name: 'Sarees', exact: true }).click();
    await expect(page).toHaveURL(/\/category\/sarees$/);
    await expect(grid.getByTitle('Mint Temple Border Saree')).toBeVisible();
    await expect(shopAll).toHaveAttribute('aria-current', 'page');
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
    await verifySignup(signup);
    await expect(signup).toHaveURL(/\/shop$/);
    await refreshed;
    await shop.goto('/cart');
    await expect(shop.getByText('1 item', { exact: true })).toBeVisible();
    await expect(shop.getByText('Mogra Embroidered Blouse', { exact: true })).toBeVisible();
    await signup.context().close();
  });
  for (const width of [320, 430, 1280]) {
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
      await verifySignup(page);
      await expect(page).toHaveURL(/\/shop$/);
      await page.goto('/profile');
      if (width === 320) {
        for (const screenWidth of [360, 390, 768, 1280]) {
          await page.setViewportSize({ width: screenWidth, height: 640 });
          await fits(page);
          for (const control of [
            button('Sign out'), button('Edit account details'),
            main.getByRole('button', { name: /^Saved addresses/ }),
            main.getByRole('button', { name: /^Change password/ }),
            main.getByRole('link', { name: 'View your orders' }),
          ]) {
            const bounds = await control.boundingBox();
            expect(bounds.y).toBeGreaterThanOrEqual(0);
            expect(bounds.y + bounds.height).toBeLessThanOrEqual(screenWidth < 768 ? 580 : 640);
          }
        }
        await page.setViewportSize({ width, height: 840 });
      }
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
      await page.getByRole('dialog').getByRole('button', { name: 'Move to bag', exact: true }).click();
      await expect(main.getByText('Your saved collection is empty.')).toBeVisible();
      await page.goto('/cart');
      await expect(main.getByText('3 items', { exact: true })).toBeVisible();

      await page.goto('/profile');
      await button('Edit account details').click();
      await field('Name').fill('Updated customer');
      await button('Save account details').click();
      await expect(main.getByText('Profile updated')).toBeVisible();
      await expect(field('Address label')).toHaveCount(0);
      await main.getByRole('button', { name: /^Saved addresses/ }).click();
      await button('Add an address').click();
      await expect(field('Address label')).toHaveValue('');
      await field('Address label').fill('Home');
      await field('Recipient name').fill('Test recipient');
      await field('Street address').fill('23 Example Street');
      await field('City').fill('Chennai');
      await field('State or union territory').selectOption('Tamil Nadu');
      await field('PIN code').fill('60001');
      await expect.poll(() => field('PIN code').evaluate((el) => el.validity.patternMismatch)).toBe(true);
      await field('PIN code').fill('600001');
      await field('Make this my default delivery address').check();
      await button('Save address').click();
      await expect(main.getByText('Address added')).toBeVisible();
      await page.reload();
      await expect(main.getByText('Updated customer', { exact: true })).toBeVisible();
      await main.getByRole('button', { name: /^Saved addresses/ }).click();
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
      await page.keyboard.press('Escape');
      await expect(main.getByRole('button', { name: /^Saved addresses/ })).toBeFocused();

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
      await expect(main.getByText('Updated customer', { exact: true })).toBeVisible();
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
