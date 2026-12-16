import { createServer } from 'node:http';
import { once } from 'node:events';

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
  const data = Buffer.from('{"asset":{"version":"2.0"}} ');
  const header = Buffer.alloc(20);
  header.write('glTF');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + data.length, 8);
  header.writeUInt32LE(data.length, 12);
  header.write('JSON', 16);
  return Buffer.concat([header, data]);
}
