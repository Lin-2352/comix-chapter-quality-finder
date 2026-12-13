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

test('comparison uses only embedded readers and removes them on popup close', async () => {
  const code = await readFile(new URL('../extension/reader.js', import.meta.url), 'utf8');
  const popup = await readFile(new URL('../extension/results.js', import.meta.url), 'utf8');
  assert.doesNotMatch(code + popup, /tabs\.create|window\.open/);
  let connect, disconnect, open, removed = 0;
  const getURL = path => 'chrome-extension://example/' + path;
  const runtime = {getURL, onConnect: {addListener(fn) { connect = fn; }}};
  const location = new URL('https://comix.li/title/n7ee-the-villain-wants-to-live');
  const frame = {style: {}, contentDocument: {location, readyState: 'complete'}, remove() { removed++; }};
  const document = {createElement(tag) { assert.equal(tag,'iframe'); return frame; }, body: {append() {}}};
  vm.runInNewContext(code, {chrome: {runtime}, URL, document, location});
  connect({
    sender: {url: getURL('results.html')}, name: 'panelcheck-frame',
    onMessage: {addListener(fn) { open = fn; }},
    onDisconnect: {addListener(fn) { disconnect = fn; }},
    postMessage(reply) { assert.equal(reply.ready, true); }
  });
  await open({url: location.href, id: 'panelcheck-test'});
  assert.equal(frame.src, location.href);
  assert.equal(frame.inert, true);
  disconnect();
  assert.equal(removed, 1);
});

test('reader takes the first and last ten pages without overlap or extra tabs', async () => {
  const code = await readFile(new URL('../extension/reader.js', import.meta.url), 'utf8');
  for (const count of [1, 10, 19, 20, 130, 150]) {
    const nodes = Array.from({length:count},(_,i)=>({
      getBoundingClientRect:()=>({height:800,top:i*800}),scrollHeight:800,
      addEventListener(){},removeEventListener(){},querySelector:()=>({src:'https://images.example.org/'+i})
    }));
    const location = new URL('https://comix.li/title/a-b/123-chapter-33');
    const doc = {location,readyState:'complete',querySelector:()=>true,querySelectorAll:()=>nodes};
    const frame = {style:{},contentDocument:doc,isConnected:true,contentWindow:{scrollTo(){},scrollY:0,innerHeight:800}};
    const document = {createElement:()=>frame,body:{append(){}}};
    const getURL = name=>'chrome-extension://example/'+name;
    let connect, open, response;
    const runtime = {getURL,onConnect:{addListener(fn){connect=fn;}}};
    class MutationObserver {observe(){} disconnect(){}}
    vm.runInNewContext(code,{chrome:{runtime},document,location,URL,MutationObserver,setTimeout,clearTimeout});
    connect({name:'panelcheck-frame',sender:{url:getURL('results.html')},onDisconnect:{addListener(){}},
      onMessage:{addListener(fn){open=fn;}},postMessage(value){response=value;}});
    await open({url:location.href,id:'test'});
    assert.deepEqual(Array.from(response.pages,item=>item.page),
      nodes.map((_,i)=>i+1).filter(n=>n<=10 || n>count-10));
  }
});
