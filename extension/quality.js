import {describeGray} from './quality-core.js';

export async function describeImage(dataUrl, page, region) {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const scale = Math.min(1, 512 / image.naturalWidth, 16000 / image.naturalHeight);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', {willReadFrequently: true});
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height).data;
  const gray = new Uint8Array(width * height);
  let pixelHash = 2166136261;
  for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
    const value = Math.round(pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114);
    gray[p] = value;
    pixelHash = Math.imul(pixelHash ^ value, 16777619);
  }

  return {page, region, width, height, pixelHash: (pixelHash >>> 0).toString(16), ...describeGray(width, height, gray)};
}
