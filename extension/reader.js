(() => {
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  function findImageUrl(node) {
    return new Promise((resolve, reject) => {
      const observer = new MutationObserver(check);
      const timer = setTimeout(() => {
        observer.disconnect();
        node.removeEventListener('load', check, true);
        reject(new Error('Reader page did not expose an HTTPS image URL.'));
      }, 3000);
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

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message.type !== 'inspect-reader') return;
    (async () => {
      const start = Date.now();
      while (!document.querySelector('.rpage-page img') && Date.now() - start < 8000) await delay(200);
      const pageNodes = [...document.querySelectorAll('.rpage-page')];
      if (!pageNodes.length) throw new Error('Reader pages did not load; Comix verification may be required.');
      const heights = pageNodes.map(node => Math.max(node.getBoundingClientRect().height, node.scrollHeight, 1));
      const total = heights.reduce((sum, value) => sum + value, 0);
      const fractions = [0.04, 0.25, 0.5, 0.75, 0.96];
      const used = new Set();
      const pages = [];
      for (const region of fractions) {
        let covered = 0;
        const index = heights.findIndex(height => (covered += height) >= total * region);
        if (index < 0 || used.has(index)) continue;
        used.add(index);
        const node = pageNodes[index];
        node.scrollIntoView({block: 'center', behavior: 'instant'});
        try {
          pages.push({page: index + 1, region, url: await findImageUrl(node)});
        } catch (error) {
          pages.push({page: index + 1, region, error: error.message});
        }
      }
      respond({pageCount: pageNodes.length, pages});
    })().catch(error => respond({error: error.message}));
    return true;
  });
})();
