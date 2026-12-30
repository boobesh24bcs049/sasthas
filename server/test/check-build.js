import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fixture } from './fixture.js';

test('production deep links, versioned assets and API separation', async (t) => {
  const { base } = await fixture(t, { built: true });
  const page = await fetch(base + '/admin/products');
  const html = await page.text();
  const vercel = JSON.parse(await readFile(new URL('../../client/vercel.json', import.meta.url), 'utf8'));
  const headers = new Headers(vercel.headers[0].headers.map(({ key, value }) => [key, value]));
  for (const key of ['x-frame-options', 'x-content-type-options', 'permissions-policy', 'referrer-policy']) {
    assert.ok(headers.has(key));
    assert.equal(page.headers.get(key), headers.get(key));
  }
  const directives = (source) => source.get('content-security-policy').split(';').map((s) => s.trim()).sort();
  assert.deepEqual(directives(page.headers), directives(headers));
  assert.ok(directives(headers).includes("frame-ancestors 'none'"));
  assert.ok(directives(headers).includes("script-src 'self' 'wasm-unsafe-eval' https://checkout.razorpay.com"));
  const script = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(script);
  const asset = await fetch(base + script);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get('cache-control'), /immutable/);
  await asset.arrayBuffer();
  assert.equal((await fetch(base + '/assets/missing.js')).status, 404);
  assert.equal((await fetch(base + '/api/admin/products')).status, 401);
});
