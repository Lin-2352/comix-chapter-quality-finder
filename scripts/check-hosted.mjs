import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const origins = process.argv.slice(2);
assert.ok(origins.length, 'Pass the public deployment URLs to verify.');

const assets = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/app.js': ['app.js', 'javascript'],
  '/ranking.js': ['ranking.js', 'javascript'],
  '/robots.txt': ['robots.txt', 'text/plain'],
  '/sitemap.xml': ['sitemap.xml', 'xml'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'json'],
  '/sw.js': ['sw.js', 'javascript'],
  '/icon-192.png': ['icon-192.png', 'image/png'],
  '/icon-512.png': ['icon-512.png', 'image/png'],
  '/comix-quality-finder-extension.zip': ['comix-quality-finder-extension.zip', 'zip'],
};

for (const input of origins) {
  const base = new URL(input);
  const local = base.hostname === 'localhost' || base.hostname === '127.0.0.1';
  assert.ok(base.protocol === 'https:' || (local && base.protocol === 'http:'), 'Expected HTTPS.');
  for (const [route, [file, contentType]] of Object.entries(assets)) {
    const url = new URL(route, base);
    const response = await fetch(url, {redirect: 'error', signal: AbortSignal.timeout(10000)});
    assert.equal(response.status, 200, url.href);
    const type = response.headers.get('content-type') || '';
    assert.ok(type.includes(contentType) || (contentType === 'zip' && type.includes('application/octet-stream')),
      url.href + ' content type');
    const actual = Buffer.from(await response.arrayBuffer());
    const expected = await readFile(new URL('../public/' + file, import.meta.url));
    // Git on Windows may check text files out with CRLF; the deployed copy is the LF blob.
    const text = /\.(png|zip)$/.test(file) ? null : s => Buffer.from(s.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
    assert.ok(text ? text(actual).equals(text(expected)) : actual.equals(expected), url.href + ' differs from public/' + file);
    console.log('Verified', url.href, actual.length, 'bytes');
  }
}
