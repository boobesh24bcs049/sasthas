const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWith(buffer, bytes) {
  return buffer.length >= bytes.length && bytes.every((byte, index) => buffer[index] === byte);
}

export function detectFileSignature(buffer) {
  if (startsWith(buffer, JPEG)) return { kind: 'image', mimeType: 'image/jpeg' };
  if (startsWith(buffer, PNG)) return { kind: 'image', mimeType: 'image/png' };
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return { kind: 'image', mimeType: 'image/webp' };
  if (buffer.length >= 24 && buffer.toString('latin1', 0, 4) === 'glTF') {
    // Binary glTF 2.0 starts with a 12-byte header followed by the JSON chunk.
    const jsonSize = buffer.readUInt32LE(12);
    if (buffer.readUInt32LE(4) !== 2 || buffer.readUInt32LE(8) !== buffer.length
      || buffer.toString('latin1', 16, 20) !== 'JSON' || jsonSize % 4 || jsonSize > buffer.length - 20) return null;
    try {
      const data = JSON.parse(buffer.toString('utf8', 20, 20 + jsonSize));
      if (data?.asset?.version === '2.0') return { kind: 'model', mimeType: 'model/gltf-binary' };
    } catch { return null; }
  }
  return null;
}
