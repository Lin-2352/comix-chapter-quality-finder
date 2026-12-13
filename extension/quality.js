export async function describeImage(dataUrl, page, region) {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const scale = Math.min(1, 512 / image.naturalWidth, 2400 / image.naturalHeight);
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

  const tiles = [];
  for (let top = 0; top + 64 <= height; top += 16) {
    const bins = new Float64Array(32);
    let secondDifference = 0;
    let gradient = 0;
    let count = 0;
    for (let y = top; y < top + 64; y += 2) {
      for (let x = 2; x < width - 2; x += 2) {
        const value = gray[y * width + x];
        bins[(Math.floor((y - top) / 16) * 8) + Math.min(7, Math.floor(x / Math.max(1, width) * 8))] += value;
        secondDifference += Math.abs(gray[y * width + x - 1] - 2 * value + gray[y * width + x + 1]);
        gradient += Math.abs(gray[y * width + x - 1] - gray[y * width + x + 1]);
        count++;
      }
    }
    const mean = bins.reduce((sum, value) => sum + value, 0) / bins.length;
    const deviation = Math.sqrt(bins.reduce((sum, value) => sum + (value - mean) ** 2, 0) / bins.length);
    if (deviation < 8 || gradient < 500) continue;
    const key = Array.from(bins, value => Math.round((value - mean) / Math.max(1, deviation) * 25));
    tiles.push({key, detail: secondDifference / Math.max(1, gradient)});
  }
  return {page, region, width, height, pixelHash: (pixelHash >>> 0).toString(16), tiles};
}
