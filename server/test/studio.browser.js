import test from 'node:test';
import { expect } from '@playwright/test';
import { fits, launchBrowser } from './browser.js';
import { glb } from './media.js';

const productPath = '/product/mogra-embroidered-blouse';
const productName = 'Mogra Embroidered Blouse';
const sceneAssets = /\/assets\/(?:LandingStudio|ProductViewer3D|CanvasContextLoss|draco_)/;
const modelRequest = /\/api\/models\/[0-9a-f]{64}$/;

function trackRequests(page) {
  const paths = [];
  page.on('request', (request) => paths.push(new URL(request.url()).pathname));
  return paths;
}

test('3D storefront | demo model upload, on-demand viewer, empty landing arch and motion preferences', async (t) => {
  const { admin, pageAt } = await launchBrowser(t, { DEMO_MODE: 'true' }, { webgl: true });
  const manager = await pageAt(1280);
  const adminRequests = trackRequests(manager);
  await manager.goto('/login');
  await manager.getByLabel('Phone number', { exact: true }).fill(admin.phone);
  await manager.getByLabel('Password').fill(admin.password);
  await manager.getByRole('button', { name: 'Sign in' }).click();
  await expect(manager.getByText('30-day sales')).toBeVisible();
  await manager.goto('/admin/products');
  await manager.getByRole('row').filter({ hasText: productName }).getByRole('link', { name: 'Edit' }).click();
  await manager.locator('input[accept*=".glb"]').setInputFiles({
    name: 'triangle.glb', mimeType: 'model/gltf-binary', buffer: glb(),
  });
  await expect(manager.getByText('Model attached')).toBeVisible();
  await manager.getByRole('button', { name: 'Save product' }).click();
  await expect(manager).toHaveURL(/\/admin\/products$/);
  expect(adminRequests.filter((path) => sceneAssets.test(path))).toEqual([]);
  await manager.close();

  const phone = await pageAt(360);
  const requests = trackRequests(phone);
  await phone.goto('/shop');
  await expect(phone.locator('main article').first()).toBeVisible();
  await phone.goto('/cart');
  await expect(phone.getByRole('main').getByRole('heading').first()).toBeVisible();
  await phone.goto(productPath);
  const preview = phone.getByRole('button', { name: 'View in 3D' });
  await expect(preview).toBeVisible();
  expect(requests.filter((path) => sceneAssets.test(path) || modelRequest.test(path))).toEqual([]);

  // A transient storage failure leaves the photo available and a retry can fetch the same model.
  await phone.route(modelRequest, (route) => route.fulfill({ status: 503, body: '' }), { times: 1 });
  await preview.click();
  const dialog = phone.getByRole('dialog');
  await expect(dialog.getByText('The 3D model could not be displayed.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Try again' }).click();
  const model = dialog.getByRole('group', { name: 'Interactive 3D model' });
  await expect(model.locator('canvas')).toBeVisible({ timeout: 20000 });
  expect(requests.some((path) => path.endsWith('.wasm'))).toBe(true);
  await model.press('ArrowRight');
  await fits(phone);
  await phone.keyboard.press('Escape');
  await expect(preview).toBeFocused();
  await expect(phone.locator('canvas')).toHaveCount(0);
  await preview.click();
  const canvas = model.locator('canvas');
  await expect(canvas).toBeVisible();
  await canvas.evaluate((element) => element.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await expect(dialog.getByText('The 3D model could not be displayed.')).toBeVisible();
  await expect(canvas).toHaveCount(0);
  await phone.close();

  const home = await pageAt(1280);
  const homeRequests = trackRequests(home);
  await home.goto('/');
  const arch = home.locator('.hero-arch');
  await expect(arch).toBeVisible();
  await expect(arch).toBeEmpty();
  await expect(home.locator('html')).toHaveClass(/lenis/);
  const categories = home.getByRole('navigation', { name: 'Shop by category' });
  await expect(categories.getByRole('link').first()).toBeVisible();
  const measureStability = async (rail) => {
    const start = rail.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.98;
    const widths = [];
    let verticalOverflow = 0;
    for (const offset of [0, 40, 80, 120, 160, 200, 160, 80, 0]) {
      window.scrollTo(0, Math.max(0, start + offset));
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
      widths.push(rail.firstElementChild.getBoundingClientRect().width);
      verticalOverflow = Math.max(verticalOverflow, rail.scrollHeight - rail.clientHeight);
    }
    return { widthChange: Math.max(...widths) - Math.min(...widths), verticalOverflow };
  };
  for (const width of [360, 390, 768, 1280]) {
    await home.setViewportSize({ width, height: 840 });
    const stability = await categories.evaluate(measureStability);
    expect(stability.verticalOverflow).toBe(0);
    expect(stability.widthChange).toBeLessThan(0.5);
    await fits(home);
  }
  await categories.hover();
  const beforeWheel = await home.evaluate(() => window.scrollY);
  await home.mouse.wheel(0, -160);
  await expect.poll(() => home.evaluate(() => window.scrollY)).toBeLessThan(beforeWheel - 50);
  await expect(home.locator('canvas')).toHaveCount(0);
  expect(homeRequests.filter((path) => sceneAssets.test(path) || modelRequest.test(path))).toEqual([]);
  await home.getByRole('main').getByRole('link', { name: 'Shop all', exact: true }).click();
  await expect(home).toHaveURL(/\/shop$/);
  await expect(home.locator('html')).not.toHaveClass(/lenis/);
  await home.close();

  const reduced = await pageAt(390);
  const reducedRequests = trackRequests(reduced);
  await reduced.emulateMedia({ reducedMotion: 'reduce' });
  await reduced.goto('/');
  await expect(reduced.locator('.hero-arch')).toBeEmpty();
  await expect(reduced.locator('html')).not.toHaveClass(/lenis/);
  await reduced.goto(productPath);
  await reduced.getByRole('button', { name: 'View in 3D' }).click();
  await expect(reduced.getByText('3D view is off while reduced motion is enabled.')).toBeVisible();
  expect(reducedRequests.filter((path) => sceneAssets.test(path) || modelRequest.test(path))).toEqual([]);
  await reduced.close();

  for (const device of ['low memory', 'WebGL disabled']) {
    const fallback = await pageAt(360);
    const fallbackRequests = trackRequests(fallback);
    await fallback.addInitScript((mode) => {
      if (mode === 'low memory') {
        Object.defineProperty(navigator, 'deviceMemory', { value: 2 });
      } else {
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
          return kind.startsWith('webgl') ? null : getContext.call(this, kind, ...options);
        };
      }
    }, device);
    await fallback.goto('/');
    await expect(fallback.locator('.hero-arch')).toBeEmpty();
    await fallback.goto(productPath);
    await fallback.getByRole('button', { name: 'View in 3D' }).click();
    await expect(fallback.getByText('3D view is unavailable on this device.')).toBeVisible();
    await fits(fallback);
    expect(fallbackRequests.filter((path) => sceneAssets.test(path) || modelRequest.test(path))).toEqual([]);
    await fallback.close();
  }
});
