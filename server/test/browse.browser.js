import test from 'node:test';
import { expect } from '@playwright/test';
import { fits, launchBrowser } from './browser.js';
import { Product } from '../src/models/Product.js';

test('Storefront product cards and selected variants stay in sync', async (t) => {
  const { pageAt } = await launchBrowser(t);
  const product = await Product.findOne({ slug: 'mogra-embroidered-blouse' });
  product.name = 'Mogra embroidered silk blouse with a long hand-finished floral border';
  product.variants.push(
    { sku: 'MOGRA-OCEAN-S', color: 'Ocean Blue', size: 'S', stock: 2 },
    { sku: 'MOGRA-OCEAN-M', color: 'Ocean Blue', size: 'M', stock: 3 },
    { sku: 'MOGRA-OCEAN-L', color: 'Ocean Blue', size: 'L', stock: 0 },
  );
  const photo = '/editorial/sarees.webp';
  product.images.push(
    { url: photo, color: 'Ocean Blue', alt: 'Ocean blue blouse' },
    { url: '/editorial/kids-dresses.webp', color: 'Ivory', alt: 'Second ivory photo' },
  );
  await product.save();

  const page = await pageAt(360);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const main = page.getByRole('main');
  const button = (name) => main.getByRole('button', { name, exact: true });
  const dialog = page.getByRole('dialog');
  await page.goto('/category/blouses?sort=price_asc&page=99');
  await expect(page).toHaveURL(/\/category\/blouses$/);
  await expect(main.getByRole('combobox', { name: 'Sort by' })).toHaveCount(0);
  const title = main.getByTitle(product.name);
  await expect(title).toHaveText(product.name);
  for (const width of [320, 360, 390, 430, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    expect(await title.evaluate((el) => getComputedStyle(el).webkitLineClamp)).toBe('2');
    const tops = await button('Add to bag').evaluateAll((buttons) => buttons.slice(0, 2).map((el) => el.getBoundingClientRect().top));
    expect(tops[0]).toEqual(tops[1]);
    await fits(page);
  }
  await page.setViewportSize({ width: 360, height: 840 });
  const card = main.locator('article').filter({ has: page.getByTitle(product.name) });
  await card.getByRole('button', { name: 'Add to bag', exact: true }).click();
  await expect(dialog.getByRole('heading', { name: 'Add to bag' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Select a size' })).toBeDisabled();
  await button('Ocean Blue').click();
  await expect(button('Ocean Blue')).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.locator('img')).toHaveAttribute('src', photo);
  await expect(button('L, sold out')).toBeDisabled();
  await button('M').click();
  await button('Ocean Blue').click();
  await expect(button('M')).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: 'Add to bag', exact: true }).click();
  await expect(button('Added to bag')).toBeVisible();
  await title.click();
  await expect(main.getByRole('heading', { name: product.name, exact: true })).toBeVisible();
  await button('Ocean Blue').click();
  await button('Ivory').click();
  await expect(page).toHaveURL(/\?color=ivory$/);
  await page.reload();
  await expect(button('Ivory')).toHaveAttribute('aria-pressed', 'true');
  const enlarge = button('Enlarge photo');
  await enlarge.click();
  await expect(dialog.getByText('1 of 2', { exact: true })).toBeVisible();
  const nextPhoto = dialog.getByRole('button', { name: 'Next enlarged photo' });
  await nextPhoto.click();
  await expect(dialog.getByText('2 of 2', { exact: true })).toBeVisible();
  await nextPhoto.press('ArrowLeft');
  await expect(dialog.getByText('1 of 2', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(enlarge).toBeFocused();
  await fits(page);
  await page.goto('/cart');
  await expect(main.getByText('Ocean Blue · M', { exact: true })).toBeVisible();
  await main.getByRole('link', { name: product.name }).first().click();
  await expect(button('Ocean Blue')).toHaveAttribute('aria-pressed', 'true');
  await page.close();
});
