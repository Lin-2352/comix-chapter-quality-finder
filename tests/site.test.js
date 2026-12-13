import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {validateInput} from '../lib/comix.js';

test('static mobile site states its local-only report handling and Android limitation', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(html, /Choose a JSON report/);
  assert.match(html, /not uploaded/);
  assert.match(html, /Standalone Android extraction is not verified/);
  assert.match(app, /qualityModelCalibrated: false/);
});

test('Comix URL validator rejects deceptive hosts, credentials and invalid paths', () => {
  for (const url of ['http://127.0.0.1', 'https://comix.li.evil.test/title/a-b', 'https://user@comix.li/title/a-b']) {
    assert.throws(() => validateInput(url, '33'));
  }
  assert.equal(validateInput('https://comix.li/title/n7ee-the-villain-wants-to-live', '33'),
    'https://comix.li/title/n7ee-the-villain-wants-to-live');
});
