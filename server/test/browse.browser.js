import test from 'node:test';
import { expect } from '@playwright/test';
import { fits, launchBrowser } from './browser.js';
import { Product } from '../src/models/Product.js';

test('Storefront filters, product cards and selected variants stay in sync', async (t) => {
  const { pageAt } = await launchBrowser(t);
  const product = await Product.findOne({ slug: 'mogra-embroidered-blouse' });
  product.name = 'Mogra embroidered silk blouse with a long hand-finished floral border';
  product.variants.push(
    { sku: 'MOGRA-OCEAN-S', color: 'Ocean Blue', size: 'S', stock: 2 },
    { sku: 'MOGRA-OCEAN-M', color: 'Ocean Blue', size: 'M', stock: 3 },
    { sku: 'MOGRA-OCEAN-L', color: 'Ocean Blue', size: 'L', stock: 0 },
  );
  const photo = '/editorial/sarees.webp';
  product.images.push({ url: photo, color: 'Ocean Blue', alt: 'Ocean blue blouse' });
  await product.save();

  const page = await pageAt(360);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const main = page.getByRole('main');
  const button = (name) => main.getByRole('button', { name, exact: true });
  const dialog = page.getByRole('dialog');
  await page.goto('/category/blouses?sort=price_asc&page=99');
  await expect(page).toHaveURL(/\/category\/blouses\?sort=price_asc$/);
  const title = main.getByTitle(product.name);
  await expect(title).toHaveText(product.name);
  for (const width of [360, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    expect(await title.evaluate((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === 'ellipsis')).toBe(true);
    expect(await title.evaluate((el) => Number.parseFloat(getComputedStyle(el).maxWidth))).toBeLessThan(190);
    const tops = await button('Quick add').evaluateAll((buttons) => buttons.slice(0, 2).map((el) => el.getBoundingClientRect().top));
    expect(tops[0]).toEqual(tops[1]);
    await fits(page);
  }
  await page.setViewportSize({ width: 360, height: 840 });
  await page.goto('/shop');
  await main.getByRole('button', { name: 'Filters' }).click();
  await dialog.getByRole('combobox', { name: 'Category' }).selectOption('blouses');
  const colours = dialog.getByRole('combobox', { name: 'Colour' });
  await colours.selectOption('ocean blue');
  await expect(colours.locator('option[value="mint"]')).toHaveCount(0);
  await dialog.getByLabel('Minimum price in rupees').fill('2200');
  await dialog.getByLabel('Maximum price in rupees').fill('2199');
  await expect(button('Apply filters')).toBeDisabled();
  await dialog.getByLabel('Minimum price in rupees').fill('2199');
  await button('Apply filters').click();
  await expect(main.locator('article')).toHaveCount(1);
  await expect(main.locator('article img')).toHaveAttribute('src', photo);
  await button('Quick add').click();
  await expect(button('Ocean Blue')).toHaveAttribute('aria-pressed', 'true');
  await expect(button('L, sold out')).toBeDisabled();
  await button('M').click();
  await button('Ocean Blue').click();
  await expect(button('M')).toHaveAttribute('aria-pressed', 'true');
  await button('Add to bag').click();
  await expect(button('Added to bag')).toBeVisible();
  await title.click();
  await expect(main.getByRole('heading', { name: product.name, exact: true })).toBeVisible();
  await expect(button('Ocean Blue')).toHaveAttribute('aria-pressed', 'true');
  await button('Ivory').click();
  await expect(page).toHaveURL(/\?color=ivory$/);
  await page.reload();
  await expect(button('Ivory')).toHaveAttribute('aria-pressed', 'true');
  await fits(page);
  await page.goto('/cart');
  await expect(main.getByText('Ocean Blue · M', { exact: true })).toBeVisible();
  await main.getByRole('link', { name: product.name }).first().click();
  await expect(button('Ocean Blue')).toHaveAttribute('aria-pressed', 'true');
  await page.close();
});
