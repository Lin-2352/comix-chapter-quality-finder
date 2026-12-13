(() => {
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function decodePage(node) {
    let timer;
    const deadline = Date.now() + 15000;
    try {
      return await Promise.race([
        (async () => {
          while (Date.now() < deadline) {
            const image = node.querySelector('img');
            if (image?.loading === 'lazy') image.loading = 'eager';
            if (image?.currentSrc || image?.getAttribute('src')) {
              await image.decode();
              if (!image.naturalWidth || !image.naturalHeight) throw new Error('Decoded image has no dimensions.');
              return {url: image.currentSrc || image.src, width: image.naturalWidth, height: image.naturalHeight};
            }
            await delay(150);
          }
          throw new Error('Reader image did not load.');
        })(),
        new Promise((resolve, reject) => {
          timer = setTimeout(() => reject(new Error('Reader image load or decode timed out.')), 15000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message.type !== 'inspect-reader') return;
    (async () => {
      const start = Date.now();
      while (!document.querySelector('.rpage-page img') && Date.now() - start < 30000) await delay(500);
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
          pages.push({page: index + 1, region, ...await decodePage(node)});
        } catch (error) {
          pages.push({page: index + 1, region, error: error.message});
        }
      }
      respond({pageCount: pageNodes.length, pages});
    })().catch(error => respond({error: error.message}));
    return true;
  });
})();
