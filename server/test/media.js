import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';

// Use the real SDK and multipart transport. Only the provider endpoint is local.
export async function mediaServer(t) {
  const uploads = [];
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const data = Buffer.concat(chunks);
    uploads.push({ path: req.url, data });
    const type = req.url.includes('/raw/') ? 'raw' : 'image';
    const publicId = 'sasthas/products/' + (type === 'raw' ? 'test.glb' : 'test');
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({
      public_id: publicId, version: 123,
      secure_url: 'https://res.cloudinary.com/local/' + type + '/upload/v123/' + publicId,
    }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const endpoint = 'http://127.0.0.1:' + server.address().port;
  process.env.CLOUDINARY_URL = 'cloudinary://local?upload_prefix=' + encodeURIComponent(endpoint);
  return uploads;
}

export function glb() {
  // A single Draco-compressed triangle exercises both the upload path and the local decoder.
  return readFileSync(new URL('./fixtures/triangle.glb', import.meta.url));
}
