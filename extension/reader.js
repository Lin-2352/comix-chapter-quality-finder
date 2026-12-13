(() => {
  if (globalThis.panelcheckInstalled) return;
  globalThis.panelcheckInstalled = true;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  function findImageUrl(node, timeout) {
    return new Promise((resolve, reject) => {
      const observer = new MutationObserver(check);
      const timer = setTimeout(() => {
        observer.disconnect();
        node.removeEventListener('load', check, true);
        reject(new Error('Reader page did not expose an HTTPS image URL.'));
      }, timeout);
      function check() {
        const image = node.querySelector('img');
        if (!image) return;
        const url = [image.currentSrc, image.src].find(value => value?.startsWith('https://'));
        if (!url) return;
        clearTimeout(timer);
        observer.disconnect();
        node.removeEventListener('load', check, true);
        resolve(url);
      }
      node.addEventListener('load', check, true);
      observer.observe(node, {childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset']});
      check();
    });
  }

  async function inspect(document, frame) {
    const deadline = Date.now() + 12000;
    while (frame.isConnected && !document.querySelector('.rpage-page img') && Date.now() < deadline) await delay(100);
    const nodes = [...document.querySelectorAll('.rpage-page')];
    if (!nodes.length) throw new Error('Reader pages did not load. Check Comix verification.');
    const heights = nodes.map(node => Math.max(node.getBoundingClientRect().height, node.scrollHeight, 1));
    const total = heights.reduce((sum, value) => sum + value, 0);
    const pages = [];
    let offset = 0;
    heights.forEach((height, index) => {
      if (index < 10 || index >= nodes.length - 10) {
        pages.push({page: index + 1, region: (offset + height / 2) / total,
          start: offset / total, end: (offset + height) / total});
      }
      offset += height;
    });
    for (const timeout of [1200, 3000]) {
      for (const item of pages) {
        if (!frame.isConnected) throw new Error('Comparison stopped.');
        if (item.url) continue;
        const node = nodes[item.page - 1];
        const view = frame.contentWindow;
        const rect = node.getBoundingClientRect();
        view.scrollTo({top: view.scrollY + rect.top + (rect.height - view.innerHeight) / 2, behavior: 'instant'});
        try {
          item.url = await findImageUrl(node, timeout);
          delete item.error;
        } catch (error) { item.error = error.message; }
      }
    }
    return {pageCount: nodes.length, pages};
  }

  chrome.runtime.onConnect.addListener(port => {
    if (port.name !== 'panelcheck-frame' || port.sender?.url !== chrome.runtime.getURL('results.html')) return;
    let frame;
    let closed = false;
    port.onDisconnect.addListener(() => {
      closed = true;
      frame?.remove();
    });
    port.onMessage.addListener(async ({url, id}) => {
      if (closed || frame) return;
      try {
        const target = new URL(url);
        const title = location.pathname.split('/')[2];
        if (target.origin !== 'https://comix.li' || target.username || target.password ||
            target.pathname.split('/')[2] !== title ||
            !/^\/title\/[a-z0-9]+-[a-z0-9-]+(?:\/\d+-chapter-\d+(?:\.\d+)?)?\/?$/.test(target.pathname)) {
          throw new Error('Expected a reader or title for this comic.');
        }
        frame = document.createElement('iframe');
        frame.id = id;
        frame.inert = true;
        frame.style.cssText = 'position:fixed;inset:0;width:95vw;height:95vh;pointer-events:none;opacity:0;border:0;z-index:-1';
        frame.src = target.origin + target.pathname;
        document.body.append(frame);
        const deadline = Date.now() + 12000;
        while (!closed && Date.now() < deadline) {
          const doc = frame.contentDocument;
          if (doc?.location.pathname === target.pathname && doc.readyState !== 'loading') {
            const response = target.pathname.includes('-chapter-') && target.pathname.split('/')[3]
              ? await inspect(doc, frame) : {ready: true};
            if (!closed) port.postMessage(response);
            return;
          }
          await delay(100);
        }
        throw new Error('Embedded Comix page did not load. Check site access and retry.');
      } catch (error) {
        if (!closed) port.postMessage({error: error.message});
      }
    });
  });
})();
