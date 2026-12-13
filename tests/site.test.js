import assert from 'node:assert/strict';
import {inflateRawSync} from 'node:zlib';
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
  assert.match(html, /Vivaldi on Android 13/);
  assert.match(html, /comix-quality-finder-extension\.zip/);
  assert.match(app, /qualityModelCalibrated: false/);
});

test('Vercel and Render configurations publish the same static directory', async () => {
  const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const render = await readFile(new URL('../render.yaml', import.meta.url), 'utf8');
  assert.equal(vercel.framework, null);
  assert.equal(vercel.buildCommand, '');
  assert.equal(vercel.installCommand, 'npm ci --omit=dev');
  assert.equal(vercel.outputDirectory, 'public');
  assert.match(render, /type:\s*web/);
  assert.match(render, /runtime:\s*static/);
  assert.match(render, /staticPublishPath:\s*\.\/public/);
  assert.match(render, /key:\s*SKIP_INSTALL_DEPS[\s\S]*value:\s*"true"/);
  assert.match(render, /path:\s*\/manifest\.webmanifest[\s\S]*application\/manifest\+json/);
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

test('Android extension bundle contains the current extension source', async () => {
  const zip = await readFile(new URL('../public/comix-quality-finder-extension.zip', import.meta.url));
  const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.notEqual(eocd, -1);
  const count = zip.readUInt16LE(eocd + 10);
  let offset = zip.readUInt32LE(eocd + 16);
  const names = [];
  for (let index = 0; index < count; index++) {
    assert.equal(zip.readUInt32LE(offset), 0x02014b50);
    const method = zip.readUInt16LE(offset + 10);
    const compressedSize = zip.readUInt32LE(offset + 20);
    const uncompressedSize = zip.readUInt32LE(offset + 24);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const localOffset = zip.readUInt32LE(offset + 42);
    const name = zip.toString('utf8', offset + 46, offset + 46 + nameLength);
    names.push(name);
    const localNameLength = zip.readUInt16LE(localOffset + 26);
    const localExtraLength = zip.readUInt16LE(localOffset + 28);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = zip.subarray(dataOffset, dataOffset + compressedSize);
    const bytes = method === 0 ? compressed : inflateRawSync(compressed);
    assert.equal(bytes.length, uncompressedSize);
    const source = await readFile(new URL('../extension/' + name, import.meta.url));
    // The packager stores text as LF so the ZIP is identical whatever the checkout line endings.
    assert.deepEqual(bytes, /\.(js|json|html|css)$/.test(name) ? Buffer.from(source.toString('latin1').replace(/\r\n/g, '\n'), 'latin1') : source);
    offset += 46 + nameLength + extraLength + commentLength;
  }
  const sourceFiles = (await import('node:fs/promises')).readdir(new URL('../extension/', import.meta.url));
  assert.deepEqual(names.sort(), (await sourceFiles).sort());
  for (const name of names.filter(path => path.endsWith('.js'))) {
    const source = await readFile(new URL('../extension/' + name, import.meta.url), 'utf8');
    for (const [, specifier] of source.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      assert.ok(specifier.startsWith('./'), `${name} imports outside its extension root: ${specifier}`);
      assert.ok(names.includes(specifier.slice(2)), `${name} imports missing bundle file: ${specifier}`);
    }
  }
});

test('PWA and self-contained extension use the same canonical ranking module', async () => {
  const canonical = await readFile(new URL('../shared/ranking.js', import.meta.url));
  const pwa = await readFile(new URL('../public/ranking.js', import.meta.url));
  const extension = await readFile(new URL('../extension/ranking.js', import.meta.url));
  const results = await readFile(new URL('../extension/results.js', import.meta.url), 'utf8');
  assert.deepEqual(pwa, canonical);
  assert.deepEqual(extension, canonical);
  assert.match(results, /from '\.\/ranking\.js'/);
});

test('extension requests image access only after discovery and uses exact HTTPS host origins', async () => {
  const manifest = JSON.parse(await readFile(new URL('../extension/manifest.json', import.meta.url), 'utf8'));
  const background = await readFile(new URL('../extension/images.js', import.meta.url), 'utf8');
  const results = await readFile(new URL('../extension/results.js', import.meta.url), 'utf8');
  assert.deepEqual(manifest.optional_host_permissions, ['https://*/*']);
  assert.match(results, /grantButton\.addEventListener\('click'/);
  assert.match(results, /chrome\.permissions\.request\(\{origins\}\)/);
  assert.match(results, /const official = badgeValues/);
  assert.match(results, /\? true\s*:\s*group\?\.matches\([\s\S]*?\? false : null/);
  assert.match(background, /credentials: 'omit'/);
  assert.match(background, /isPublicHostname/);
  assert.match(background, /url\.port/);
  assert.doesNotMatch(results, /\*\.site/);
});

test('extension refuses a partial group filter and opens the title list from reader pages', async () => {
  const results = await readFile(new URL('../extension/results.js', import.meta.url), 'utf8');
  assert.equal((results.match(/Set the chapter provider filter to All groups/g) || []).length, 2);
  assert.match(results, /onTitlePage = actual\.origin === expected\.origin/);
  assert.match(results, /if \(temporary\) \{/);
  assert.match(results, /if \(page\?\.error\) throw new Error\(page\.error\)/);
});

test('Comix URL validator rejects deceptive hosts, credentials and invalid paths', () => {
  for (const url of ['http://127.0.0.1', 'https://comix.li.evil.test/title/a-b', 'https://user@comix.li/title/a-b']) {
    assert.throws(() => validateInput(url, '33'));
  }
  assert.equal(validateInput('https://comix.li/title/n7ee-the-villain-wants-to-live', '33'),
    'https://comix.li/title/n7ee-the-villain-wants-to-live');
});

test('public site has search metadata, crawl files and one canonical host', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const base = 'https://comix-chapter-quality-finder.vercel.app/';
  assert.match(html, /<meta name="description" content="[^"]{70,160}"/);
  assert.match(html, new RegExp('<link rel="canonical" href="' + base.replace(/[.]/g, '\\.') + '">'));
  assert.match(html, /<meta property="og:title"/);
  assert.match(html, /<meta property="og:description"/);
  assert.match(html, /<meta name="twitter:card"/);
  assert.match(html, /<script type="application\/ld\+json">/);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(ld['@type'], 'WebApplication');
  const robots = await readFile(new URL('../public/robots.txt', import.meta.url), 'utf8');
  assert.match(robots, /Sitemap: https:\/\/comix-chapter-quality-finder\.vercel\.app\/sitemap\.xml/);
  const sitemap = await readFile(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/comix-chapter-quality-finder\.vercel\.app\/<\/loc>/);
});

test('extension UI adapts to phone screens and touch', async () => {
  const css = await readFile(new URL('../extension/results.css', import.meta.url), 'utf8');
  assert.match(css, /html\.popup\s*{[^}]*width:\s*min\(388px,\s*100vw\)/);
  assert.match(css, /@media \(max-width:\s*480px\)/);
  assert.match(css, /env\(safe-area-inset-/);
  assert.match(css, /min-height:\s*48px/);
  assert.doesNotMatch(css, /max-height:\s*580px/);
});
