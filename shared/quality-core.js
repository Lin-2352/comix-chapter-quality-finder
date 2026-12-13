export function describeGray(width, height, gray) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || gray.length !== width * height) {
    throw new Error('Invalid grayscale image dimensions.');
  }
  const tiles = [];
  for (let top = 0; top + 64 <= height; top += 16) {
    const bins = new Float64Array(32);
    let secondDifference = 0;
    let gradient = 0;
    for (let y = top; y < top + 64; y += 2) {
      for (let x = 2; x < width - 2; x += 2) {
        const value = gray[y * width + x];
        bins[(Math.floor((y - top) / 16) * 8) + Math.min(7, Math.floor(x / width * 8))] += value;
        secondDifference += Math.abs(gray[y * width + x - 1] - 2 * value + gray[y * width + x + 1]);
        gradient += Math.abs(gray[y * width + x - 1] - gray[y * width + x + 1]);
      }
    }
    const mean = bins.reduce((sum, value) => sum + value, 0) / bins.length;
    const deviation = Math.sqrt(bins.reduce((sum, value) => sum + (value - mean) ** 2, 0) / bins.length);
    if (deviation < 8 || gradient < 500) continue;
    const key = Array.from(bins, value => Math.round((value - mean) / Math.max(1, deviation) * 25));
    tiles.push({key, detail: secondDifference / Math.max(1, gradient),
      rect: {x: 0, y: top, width, height: 64}});
  }
  return {tiles};
}
