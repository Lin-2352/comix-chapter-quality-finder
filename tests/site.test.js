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

test('Vercel and Render configurations publish the same static directory', async () => {
  const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const render = await readFile(new URL('../render.yaml', import.meta.url), 'utf8');
  assert.equal(vercel.outputDirectory, 'public');
  assert.match(render, /type:\s*web/);
  assert.match(render, /runtime:\s*static/);
  assert.match(render, /staticPublishPath:\s*\.\/public/);
});

test('Comix URL validator rejects deceptive hosts, credentials and invalid paths', () => {
  for (const url of ['http://127.0.0.1', 'https://comix.li.evil.test/title/a-b', 'https://user@comix.li/title/a-b']) {
    assert.throws(() => validateInput(url, '33'));
  }
  assert.equal(validateInput('https://comix.li/title/n7ee-the-villain-wants-to-live', '33'),
    'https://comix.li/title/n7ee-the-villain-wants-to-live');
});
