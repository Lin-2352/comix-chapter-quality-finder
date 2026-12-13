(() => {
  if (/\/\d+-chapter-\d+(?:\.\d+)?\/?$/.test(location.pathname)) return;

  async function start(input, button) {
    const chapter = input.value.trim();
    if (!chapter || !/^\d+(?:\.\d+)?$/.test(chapter)) {
      alert('Filter the chapter list to one chapter number first.');
      return;
    }
    const path = location.pathname.split('/').slice(0, 3).join('/');
    const titleUrl = location.origin + path;
    button.disabled = true;
    button.textContent = 'Opening comparison…';
    try {
      const response = await chrome.runtime.sendMessage({type: 'open-comparison', titleUrl, chapter});
      if (response?.error) throw new Error(response.error);
    } catch (error) {
      alert('Could not open comparison: ' + error.message);
    } finally {
      button.disabled = false;
      button.textContent = 'Compare releases';
    }
  }

  function attach() {
    for (const input of document.querySelectorAll('input[placeholder^="Search chapter"],input[aria-label="Search chapter"]')) {
      if (input.nextElementSibling?.matches('[data-comix-quality-button]')) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Compare releases';
      button.dataset.comixQualityButton = '';
      button.style.cssText = 'margin-left:8px;padding:8px 10px;background:#82e3d5;color:#102723;border:0;border-radius:6px;cursor:pointer';
      button.addEventListener('click', () => start(input, button));
      input.insertAdjacentElement('afterend', button);
    }
  }

  new MutationObserver(attach).observe(document.documentElement, {childList: true, subtree: true});
  attach();
})();
