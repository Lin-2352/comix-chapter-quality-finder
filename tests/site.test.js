import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {validateInput} from '../lib/comix.js';

test('static mobile site states its local-only report handling and Android limitation', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(html, /Choose a JSON report/);
  assert.match(html, /not uploaded/);
  assert.match(html, /Standalone Android extraction is not verified/);
  assert.match(app, /qualityModelCalibrated: false/);
});

test('Vercel and Render configurations publish the same static directory', async () => {
  const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const render = await readFile(new URL('../render.yaml', import.meta.url), 'utf8');
  assert.equal(vercel.outputDirectory, 'public');
  assert.match(render, /type:\s*web/);
  assert.match(render, /runtime:\s*static/);
  assert.match(render, /staticPublishPath:\s*\.\/public/);
});

test('Android installable site caches only static report-viewer assets', async () => {
  const manifest = JSON.parse(await readFile(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  const serviceWorker = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.ok(manifest.icons.some(icon => icon.sizes === '192x192' && icon.type === 'image/png'));
  assert.ok(manifest.icons.some(icon => icon.sizes === '512x512' && icon.type === 'image/png'));
  assert.equal((await sharp(fileURLToPath(new URL('../public/icon-192.png', import.meta.url))).metadata()).width, 192);
  assert.equal((await sharp(fileURLToPath(new URL('../public/icon-512.png', import.meta.url))).metadata()).width, 512);
  assert.match(serviceWorker, /url\.origin !== self\.location\.origin/);
  assert.doesNotMatch(serviceWorker, /comix\.li|https:\/\//);
});

test('Comix URL validator rejects deceptive hosts, credentials and invalid paths', () => {
  for (const url of ['http://127.0.0.1', 'https://comix.li.evil.test/title/a-b', 'https://user@comix.li/title/a-b']) {
    assert.throws(() => validateInput(url, '33'));
  }
  assert.equal(validateInput('https://comix.li/title/n7ee-the-villain-wants-to-live', '33'),
    'https://comix.li/title/n7ee-the-villain-wants-to-live');
});
