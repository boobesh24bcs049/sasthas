import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';
import { mediaServer } from './media.js';

export const photo = fileURLToPath(new URL('../../client/public/editorial/blouses.webp', import.meta.url));

export async function launchBrowser(t, config = {}, { webgl = false } = {}) {
  await mediaServer(t);
  const { fixture, password } = await import('./fixture.js');
  const { base, env } = await fixture(t, {
    SIGNUP_OTP_PREVIEW: 'true', ...config, built: fileURLToPath(new URL('../../client/node_modules/.cache/browser-test/', import.meta.url)), CLOUDINARY_CLOUD_NAME: 'local', CLOUDINARY_API_KEY: 'local', CLOUDINARY_API_SECRET: password(),
  });
  const admin = { phone: '1234567890', password: password() };
  await promisify(execFile)(process.execPath, [fileURLToPath(new URL('../src/seeds/seed.js', import.meta.url))], {
    env: { ...process.env, ...env, SEED_ADMIN_EMAIL: '', SEED_ADMIN_PHONE: admin.phone, SEED_ADMIN_PASSWORD: admin.password },
    windowsHide: true,
  });
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true,
    args: webgl ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-webgl'],
  });
  t.after(() => browser.close());
  async function pageAt(width) {
    const context = await browser.newContext({ viewport: { width, height: 840 }, hasTouch: width < 768, baseURL: base });
    context.setDefaultTimeout(8000);
    const errors = [];
    context.on('page', (page) => page.on('pageerror', (error) => errors.push(error.message)));
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin === base) return route.continue();
      if (url.hostname === 'res.cloudinary.com') return route.fulfill({ path: photo, contentType: 'image/webp' });
      return route.abort();
    });
    t.after(() => expect(errors).toEqual([]));
    return context.newPage();
  }
  return { pageAt, admin, env };
}

export async function verifySignup(page) {
  await page.getByRole('button', { name: 'Send verification code' }).click();
  const preview = page.getByTestId('signup-preview-code');
  await expect(preview).toHaveText(/^\d{6}$/);
  await page.getByLabel('Verification code', { exact: true }).fill(await preview.textContent());
  await page.getByRole('button', { name: 'Verify and create account' }).click();
}

export async function fits(page) {
  const overflow = await page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    const outside = [...document.querySelectorAll('main button, main input, main a, main select, main textarea')]
      .filter((el) => {
        if (el.offsetWidth <= 1) return false;
        let { left, right } = el.getBoundingClientRect();
        // Horizontal carousels intentionally place links outside their viewport.
        // Check the visible part of each control after ancestor clipping.
        for (let parent = el.parentElement; parent; parent = parent.parentElement) {
          if (!['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(parent).overflowX)) continue;
          const bounds = parent.getBoundingClientRect();
          left = Math.max(left, bounds.left);
          right = Math.min(right, bounds.right);
        }
        return right > left && (right > viewport + 1 || left < -1);
      })
      .map((el) => el.textContent.trim().slice(0, 50) || el.tagName);
    return { width: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - viewport, outside };
  });
  expect(overflow, page.url()).toEqual({ width: 0, outside: [] });
}
