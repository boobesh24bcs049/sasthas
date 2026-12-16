import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './fixture.js';

test('production deep links, versioned assets and API separation', async (t) => {
  const { base } = await fixture(t, { built: true });
  const html = await (await fetch(base + '/admin/products')).text();
  const script = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(script);
  const asset = await fetch(base + script);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get('cache-control'), /immutable/);
  await asset.arrayBuffer();
  assert.equal((await fetch(base + '/assets/missing.js')).status, 404);
  assert.equal((await fetch(base + '/api/admin/products')).status, 401);
});
