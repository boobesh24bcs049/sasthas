import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { Category } from '../src/models/Category.js';
import { launchBrowser, fits, photo, verifySignup } from './browser.js';
import { glb } from './media.js';

test('Phase 3 | mobile admin product, model and coupon management', async (t) => {
  const { pageAt, admin } = await launchBrowser(t);
  const page = await pageAt(360);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const field = (name) => page.getByLabel(name);
  const link = (name) => page.getByRole('link', { name, exact: true });
  const visit = async (label) => {
    await button('Open menu').click();
    await link(label).click();
  };
  await page.goto('/login');
  await expect(button('Use an existing email account')).toHaveCount(0);
  await expect(field('Email')).toHaveCount(0);
  await field('Phone number').fill(admin.phone);
  await field('Password').fill(admin.password);
  await fits(page);
  await button('Sign in').click();
  await expect(page.getByText('30-day sales')).toBeVisible();
  await fits(page);
  await visit('Products');
  await link('Add product').click();
  await field(/^Name/).fill('Lotus test blouse');
  await field(/^Category/).selectOption({ label: 'Blouses' });
  await field(/^Description/).fill('A blouse for a festive gathering.');
  await field(/^Price/).fill('1800');
  await field(/^Color/).fill('Teal');
  await field('SKU').fill('TEAL-1');
  await field(/^Size$/).fill('S');
  await field('Opening stock').fill('4');
  await button('Add size').click();
  await field('SKU').last().fill('TEAL-2');
  await field(/^Size$/).last().fill('M');
  await field('Opening stock').last().fill('6');
  await page.locator('input[type=file][multiple]').setInputFiles(photo);
  await page.locator('input[accept*=".glb"]').setInputFiles({ name: 'dress.glb', mimeType: 'model/gltf-binary', buffer: glb() });
  await expect(page.getByText('Model attached')).toBeVisible();
  await fits(page);
  await button('Save product').click();
  const card = page.locator('article').filter({ hasText: 'Lotus test blouse' });
  await expect(card).toContainText('10 in stock');
  await fits(page);
  await card.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByText('Model attached')).toBeVisible();
  await expect(field('SKU').last()).toHaveValue('TEAL-2');
  await field(/^Name/).fill('Updated teal blouse');
  await fits(page);
  await button('Save product').click();
  await expect(page.locator('article').filter({ hasText: 'Updated teal blouse' })).toContainText('10 in stock');
  for (const width of [768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    const row = page.getByRole('row').filter({ hasText: 'Updated teal blouse' });
    await expect(row).toBeVisible();
    for (const label of ['Restock', 'Hide', 'Delete']) {
      const button = row.getByRole('button', { name: label });
      const bounds = await button.boundingBox();
      expect(bounds.height).toBeGreaterThanOrEqual(44);
      expect(bounds.width).toBeGreaterThanOrEqual(44);
      expect(await button.evaluate((el) => el.clientWidth >= el.scrollWidth)).toBe(true);
    }
    await fits(page);
  }
  await page.setViewportSize({ width: 360, height: 840 });

  await visit('Coupons');
  await field('Code').fill('festival');
  await field('Value').fill('15');
  await field('Minimum order').fill('1299');
  await field('Usage limit').fill('12');
  await field('Expires on').fill('2099-12-31');
  await button('Create coupon').click();
  const coupon = page.locator('li').filter({ hasText: 'FESTIVAL' });
  await expect(coupon).toContainText('15% off');
  await fits(page);
  await coupon.getByText('Edit').click();
  await field('Value').fill('12');
  await field('Usage limit').fill('');
  await field('Expires on').fill('');
  await button('Save changes').click();
  await expect(coupon).toContainText('12% off');
  await coupon.getByText('Deactivate').click();
  await expect(coupon).toContainText('Disabled');
  await page.reload();
  for (const expected of ['Disabled', 'Unlimited', 'No expiry', '1,299']) await expect(coupon).toContainText(expected);
  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    await fits(page);
  }
  await page.setViewportSize({ width: 360, height: 840 });
  await visit('Shipping');
  const flatRate = page.getByRole('spinbutton', { name: /Flat shipping fee/ });
  const freeShipping = page.getByRole('spinbutton', { name: /Free shipping from/ });
  await expect(flatRate).toHaveValue('99');
  await expect(freeShipping).toHaveValue('1999');
  await flatRate.fill('149.55');
  await freeShipping.fill('2500');
  await button('Save shipping rates').click();
  await expect(page.getByText('Shipping rates saved', { exact: true })).toBeVisible();
  await fits(page);
  await page.reload();
  await expect(flatRate).toHaveValue('149.55');
  await expect(freeShipping).toHaveValue('2500');

  await visit('Collections');
  const bannerInput = page.getByLabel('Upload banner image', { exact: true });
  const collectionForm = page.locator('form').filter({ has: bannerInput });
  const dropzone = collectionForm.locator('label').filter({ has: bannerInput });
  await expect(collectionForm.getByText('More options')).toHaveCount(0);
  await collectionForm.getByLabel('Name').fill('Festival edit');
  await bannerInput.setInputFiles(photo);
  await expect(collectionForm.getByRole('img', { name: 'Festival edit banner' })).toBeVisible();
  await fits(page);
  await button('Save collection').click();
  const parent = await Category.findOne({ slug: 'blouses' });
  const collection = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Festival edit', exact: true }) });
  await expect(collection.getByRole('img')).toBeVisible();

  await Category.updateOne({ slug: 'festival-edit' }, {
    parent: parent.id, displayOrder: 9, defaultSizeTemplate: { label: 'Sizes', sizes: ['S', 'M'] },
  });
  await page.reload();
  await collection.getByRole('button', { name: 'Edit' }).click();
  await collectionForm.getByLabel('Name').fill('Updated festival edit');
  await dropzone.drop({ files: photo });
  await expect(collectionForm.getByRole('img', { name: 'Updated festival edit banner' })).toBeVisible();
  await button('Save collection').click();
  const updatedCollection = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Updated festival edit', exact: true }) });
  await expect(updatedCollection).toContainText('/festival-edit · Order 9');
  await expect(updatedCollection).toContainText('Under Blouses');
  await expect(updatedCollection).toContainText('Sizes: S, M');
  await fits(page);

  for (const label of ['Orders', 'Customers']) {
    await visit(label);
    await expect(page.locator('main h1')).toBeVisible();
    await fits(page);
  }
  await button('Open menu').click();
  await button('Sign out').click();
  await expect(page).toHaveURL((url) => url.pathname === '/login');
  await expect(field('Phone number')).toBeVisible();
  await fits(page);
  await expect(link('Switch to admin login')).toHaveCount(0);
  await expect(link('Switch to customer login')).toHaveCount(0);
  await page.goto('/admin/login');
  await expect(page).toHaveURL(/\/login$/);
  await expect(field('Phone number')).toBeVisible();
  await expect(field('Password')).toHaveValue('');
});

test('Desktop | shared sign-in routes admins to the dashboard and customers to Home', async (t) => {
  const { pageAt, admin } = await launchBrowser(t);
  const page = await pageAt(1280);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const field = (name) => page.getByLabel(name, { exact: true });
  const link = (name) => page.getByRole('link', { name, exact: true });
  const phone = '9000000004';
  const password = randomUUID();
  await page.goto('/register');
  await field('Name').fill('Customer');
  await field('Phone number').fill(phone);
  await field('Password').fill(password);
  await verifySignup(page);
  await expect(page).toHaveURL(/\/shop$/);
  await page.goto('/profile');
  await button('Sign out').click();
  await expect(page).toHaveURL((url) => url.pathname === '/login');
  await page.goto('/admin/customers');
  await expect(page).toHaveURL(/\/login$/);
  await field('Phone number').fill(admin.phone);
  await field('Password').fill(admin.password);
  await button('Sign in').click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText('30-day sales')).toBeVisible();
  await page.goto('/admin/unknown');
  await link('Back to dashboard').click();
  await expect(page.getByText('30-day sales')).toBeVisible();
  await button('Sign out').click();
  await expect(page).toHaveURL((url) => url.pathname === '/login');
  await expect(field('Phone number')).toHaveValue('');
  await field('Phone number').fill(phone);
  await field('Password').fill(password);
  await button('Sign in').click();
  await expect(page).toHaveURL((url) => url.pathname === '/');
  await expect(page.getByRole('heading', { name: 'Ready to wear', exact: true })).toBeVisible();
  await page.goto('/admin');
  await expect(page).toHaveURL((url) => url.pathname === '/');
  await expect(page.getByText('30-day sales')).toHaveCount(0);
});
