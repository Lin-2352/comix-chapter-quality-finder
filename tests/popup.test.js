import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {validateImageUrl} from '../extension/images.js';

test('only exact HTTPS image hosts reach the permissions list', () => {
  for (const raw of ['https://*.example.org/p', 'https://localhost/p', 'https://127.0.0.1/p',
    'https://name@example.org/p', 'http://example.org/p', 'https://example.org:8888/p']) {
    assert.throws(() => validateImageUrl(raw));
  }
  assert.equal(validateImageUrl('https://cdn.example.org/p').hostname, 'cdn.example.org');
});

test('closing the popup during tab creation removes the late tab', async () => {
  const code = await readFile(new URL('../extension/background.js', import.meta.url), 'utf8');
  const pending = Promise.withResolvers();
  const removed = [];
  let connect, disconnect, open;
  const getURL = path => 'chrome-extension://example/' + path;
  const runtime = {getURL, onConnect: {addListener(fn) { connect = fn; }}};
  const tabs = {create: () => pending.promise, remove: async id => removed.push(id)};
  vm.runInNewContext(code, {chrome: {runtime, tabs}, URL});
  connect({
    sender: {url: getURL('results.html')}, name: 'comparison-tab',
    onMessage: {addListener(fn) { open = fn; }, removeListener() {}},
    onDisconnect: {addListener(fn) { disconnect = fn; }},
    postMessage() { assert.fail('Popup closed'); }
  });
  const opening = open('https://comix.li/title/n7ee-the-villain-wants-to-live/9904378-chapter-33');
  disconnect();
  pending.resolve({id: 41});
  await opening;
  assert.deepEqual(removed, [41]);
});
