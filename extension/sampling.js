// Map a single continuous strip to the physical page intervals of a split release.
// Keep coordinates relative to the original strip for audit and omit boundary tiles.
export function splitLongPage(sample, reference) {
  if (sample.height < 2 * sample.width) return [sample];
  const windows = [];
  let previous = 0;
  for (const {start, end, region} of reference) {
    if (!(start >= previous && end > start && end <= 1 && region >= start && region <= end)) {
      throw new Error('Invalid reader page intervals.');
    }
    previous = end;
    const top = Math.round(start * sample.height);
    const bottom = Math.round(end * sample.height);
    const tiles = sample.tiles.filter(({rect}) => rect.y >= top && rect.y + rect.height <= bottom);
    if (tiles.length) windows.push({...sample, region, tiles, top, bottom});
  }
  if (!windows.length) throw new Error('No usable artwork in the long page intervals.');
  return windows;
}
