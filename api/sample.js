import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {describeGray} from '../shared/quality-core.js';

const limit = 4 * 1024 * 1024;
sharp.cache(false);

export default async function sample(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (!/^chrome-extension:\/\/[a-p]{32}$/.test(req.headers.origin || '')) return res.status(403).end();
  if (req.headers['content-type'] !== 'application/octet-stream') return res.status(415).end();
  const bytes = req.body;
  if (!Buffer.isBuffer(bytes) || !bytes.length) return res.status(400).end();
  if (bytes.length > limit) return res.status(413).end();
  try {
    const image = sharp(bytes, {limitInputPixels: 24000000, failOn: 'error'});
    const meta = await image.metadata();
    if (!['jpeg', 'png', 'webp', 'avif', 'heif'].includes(meta.format) || meta.pages > 1) {
      return res.status(415).end();
    }
    if (req.aborted || res.destroyed) return;
    const {data, info} = await image.rotate().resize(512, 16000, {
      fit: 'inside', withoutEnlargement: true
    }).removeAlpha().greyscale().raw().toBuffer({resolveWithObject: true});
    if (req.aborted || res.destroyed) return;
    const sourceHash = createHash('sha256').update(bytes).digest('hex');
    const {width, height} = info;
    return res.status(200).json({width, height, sourceHash, ...describeGray(width, height, data)});
  } catch {
    return res.status(422).end();
  }
}
