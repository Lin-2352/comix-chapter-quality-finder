import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {describeGray} from '../extension/quality-core.js';
import {compareQuality} from '../public/ranking.js';

function artwork(seed) {
  const strokes = Array.from({length: 90}, (_, index) => {
    const x = (index * 43 + seed * 7) % 380;
    const y = (index * 67 + seed * 13) % 720;
    return `<path d="M${x} ${y}q9 16 39 12" stroke="#31384b" stroke-width="${1 + index % 6}" fill="none"/>`;
  }).join('');
  return Buffer.from(`<svg width="400" height="760" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="760" fill="#e8e2dc"/>${strokes}</svg>`);
}

async function describe(bytes) {
  const {data, info} = await sharp(bytes).greyscale().raw().toBuffer({resolveWithObject: true});
  return describeGray(info.width, info.height, new Uint8Array(data));
}

test('extension pixel metric handles identical, blurred and blank images', async () => {
  const cleanBytes = await sharp(artwork(13)).png().toBuffer();
  const clean = await describe(cleanBytes);
  const identical = await describe(await sharp(cleanBytes).png().toBuffer());
  const blurred = await describe(await sharp(cleanBytes).blur(2.5).png().toBuffer());
  const blank = await describe(await sharp({create: {width: 400, height: 760, channels: 3, background: {r: 128, g: 128, b: 128}}}).png().toBuffer());
  assert.deepEqual(identical, clean);
  assert.ok(clean.tiles.length > 0);
  assert.notDeepEqual(blurred.tiles, clean.tiles);
  assert.equal(blank.tiles.length, 0);
  assert.throws(() => describeGray(400, 760, new Uint8Array(12)), /Invalid grayscale image dimensions/);
});

test('ranking consumes samples produced by the extension pixel metric', async () => {
  const cleanSamples = [];
  const blurredSamples = [];
  for (const [index, seed] of [3, 19, 41].entries()) {
    const source = artwork(seed);
    cleanSamples.push({...await describe(await sharp(source).png().toBuffer()), page: index + 1, region: [0.1, 0.5, 0.9][index]});
    blurredSamples.push({...await describe(await sharp(source).blur(2.5).png().toBuffer()), page: index + 1, region: [0.1, 0.5, 0.9][index]});
  }
  const result = compareQuality({samples: cleanSamples}, {samples: blurredSamples});
  assert.equal(result.matchedRegions, 3, JSON.stringify(result));
  assert.ok(Number.isFinite(result.detailDelta));
});

test('extension pixel metric does not reward common compression or upscale artifacts', async () => {
  const source = await sharp(artwork(57)).png().toBuffer();
  const tiny = await sharp(source).resize(100).png().toBuffer();
  const variants = [
    await sharp(source).jpeg({quality: 7}).toBuffer(),
    await sharp(tiny).resize(800).png().toBuffer(),
    await sharp(tiny).resize(800).sharpen({sigma: 2, m1: 2, m2: 4}).png().toBuffer()
  ];
  const asMeasurement = async bytes => {
    const descriptor = await describe(bytes);
    return {pageCount: 3, samples: [0.1, 0.5, 0.9].map((region, index) => ({...descriptor, page: index + 1, region}))};
  };
  const clean = await asMeasurement(source);
  for (const variant of variants) {
    const comparison = compareQuality(clean, await asMeasurement(variant));
    assert.notEqual(comparison.status, 'right-higher-measured-detail', JSON.stringify(comparison));
  }
});

test('one long file supplies disjoint strips for ten shorter pages', async () => {
  const {splitLongPage} = await import('../extension/sampling.js');
  const pages = Array.from({length:10}, (_,i)=>({start:i/10,end:(i+1)/10,region:(i+0.5)/10}));
  const sample = {page:1,width:512,height:10000,tiles:Array.from({length:620},(_,i)=>({rect:{y:i*16,height:64}}))};
  const windows = splitLongPage(sample,pages);
  assert.equal(windows.length,10);
  const tiles = windows.flatMap(w=>w.tiles);
  assert.equal(new Set(tiles).size,tiles.length);
  assert.ok(windows.every(w=>w.tiles.every(t=>t.rect.y>=w.top && t.rect.y+64<=w.bottom)));
  assert.equal(splitLongPage({...sample,height:600},pages).length,1);
});
