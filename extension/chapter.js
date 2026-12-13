(() => {
  const onReader = /\/\d+-chapter-\d+(?:\.\d+)?$/.test(location.pathname);

  async function start(input) {
    const chapter = input?.value?.trim() || location.pathname.match(/-chapter-(\d+(?:\.\d+)?)$/)?.[1];
    if (!chapter || !/^\d+(?:\.\d+)?$/.test(chapter)) {
      alert('Filter the chapter list to one chapter number first.');
      return;
    }
    const path = location.pathname.split('/').slice(0, 3).join('/');
    const titleUrl = location.origin + path;
    const button = (input?.nextElementSibling?.matches('[data-comix-quality-button]') ? input.nextElementSibling : null) ||
      document.querySelector('[data-comix-reader-compare]');
    if (button) { button.disabled = true; button.textContent = 'Opening comparison…'; }
    try {
      const response = await chrome.runtime.sendMessage({type: 'open-comparison', titleUrl, chapter});
      if (response?.error) throw new Error(response.error);
    } catch (error) {
      if (button) { button.disabled = false; button.textContent = onReader ? 'Compare this chapter' : 'Compare releases'; }
      alert('Could not open comparison: ' + error.message);
    }
  }

  function attach() {
    if (onReader) {
      if (!document.querySelector('[data-comix-reader-compare]')) {
        const button = document.createElement('button');
        button.textContent = 'Compare this chapter';
        button.dataset.comixReaderCompare = '';
        button.style.cssText = 'position:fixed;right:72px;bottom:24px;z-index:99999;padding:10px 14px;background:#82e3d5;color:#102723;border:0;border-radius:7px;font:600 14px sans-serif;cursor:pointer';
        button.addEventListener('click', () => start(null));
        document.body.append(button);
      }
      return;
    }
    for (const input of document.querySelectorAll('input[placeholder^="Search chapter"],input[aria-label="Search chapter"]')) {
      if (input.nextElementSibling?.matches('[data-comix-quality-button]')) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Compare releases';
      button.dataset.comixQualityButton = '';
      button.style.cssText = 'margin-left:8px;padding:8px 10px;background:#82e3d5;color:#102723;border:0;border-radius:6px;cursor:pointer';
      button.addEventListener('click', () => start(input));
      input.insertAdjacentElement('afterend', button);
    }
  }

  new MutationObserver(attach).observe(document.documentElement, {childList: true, subtree: true});
  attach();
})();
