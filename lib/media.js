import crypto from 'node:crypto';

export const MAX_EMBEDDED_IMAGES = 12;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const MIME_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

export function sniffImageMime(data) {
  const b = Buffer.isBuffer(data) ? data : Buffer.from(data || []);
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 6 && /^GIF8[79]a$/.test(b.subarray(0, 6).toString('ascii'))) return 'image/gif';
  if (b.length >= 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

function dataUrlBuffer(raw) {
  const match = String(raw).match(/^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i);
  if (!match) return null;
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(match[1].toLowerCase())) return null;
  try { return Buffer.from(match[2].replace(/\s+/g, ''), 'base64'); } catch { return null; }
}

async function downloadOne(candidate, options = {}) {
  if (candidate.data) return Buffer.isBuffer(candidate.data) ? candidate.data : Buffer.from(candidate.data);
  const src = String(candidate.url || candidate.src || '');
  if (!src) return null;
  if (/^data:/i.test(src)) return dataUrlBuffer(src);
  let url;
  try { url = new URL(src); } catch { return null; }
  if (!/^https?:$/.test(url.protocol)) return null;
  const response = await (options.fetchImpl || fetch)(url.href, {
    redirect: 'follow',
    signal: AbortSignal.timeout(options.timeoutMs || 15000),
    headers: {
      'user-agent': UA, accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8,*/*;q=0.1',
      ...(options.referer ? { referer: options.referer } : {}),
    },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const declared = Number(response.headers.get('content-length') || 0);
  if (declared > MAX_IMAGE_BYTES) throw new Error('图片过大');
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length > MAX_IMAGE_BYTES) throw new Error('图片过大');
  return data;
}

/**
 * Download embedded raster images, validate their magic bytes and replace the
 * extraction-time tokens with stable local asset ids. Network failures are
 * isolated: the surrounding article is always preserved.
 */
export async function materializeImages(blocks, pendingImages = [], options = {}) {
  const pending = (Array.isArray(pendingImages) ? pendingImages : []).slice(0, MAX_EMBEDDED_IMAGES);
  if (!pending.length) return { blocks, assets: [], imagesOk: 0, imagesSkipped: 0 };
  const cache = new Map();
  const results = new Map();
  let next = 0;
  async function worker() {
    while (next < pending.length) {
      const item = pending[next++];
      const key = item.key;
      try {
        let promise = cache.get(item.url) || cache.get(item.data ? `buf:${key}` : '');
        if (!promise) {
          promise = downloadOne(item, { ...options, referer: item.referer || options.referer });
          if (item.url) cache.set(item.url, promise);
        }
        const data = await promise;
        if (!data || data.length < 16) { results.set(key, null); continue; }
        const mime = sniffImageMime(data);
        if (!mime) { results.set(key, null); continue; }
        const assetId = crypto.randomUUID();
        results.set(key, { assetId, mime, data });
      } catch { results.set(key, null); }
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, pending.length) }, () => worker()));
  const assets = [];
  const mapping = new Map();
  for (const item of pending) {
    const got = results.get(item.key);
    if (!got) continue;
    mapping.set(item.key, got.assetId);
    assets.push({
      id: got.assetId, file: `${got.assetId}.${MIME_EXT[got.mime]}`, mime: got.mime, size: got.data.length,
      alt: item.alt || '', data: got.data,
    });
  }
  const output = [];
  for (const block of blocks) {
    if (block?.type === 'image' && block.token) {
      const assetId = mapping.get(block.token);
      if (assetId) output.push({ type: 'image', assetId, alt: block.alt || '' });
      continue;
    }
    output.push(block);
  }
  return { blocks: output, assets, imagesOk: assets.length, imagesSkipped: pending.length - assets.length };
}
