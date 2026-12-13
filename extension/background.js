// Each temporary tab belongs to one popup port, even while tabs.create is pending.
chrome.runtime.onConnect.addListener(port => {
  if (port.name !== 'comparison-tab' || port.sender?.url?.split('?')[0] !== chrome.runtime.getURL('results.html')) return;
  let closed = false;
  let tabId;
  function cleanup() {
    closed = true;
    if (tabId !== undefined) {
      chrome.tabs.remove(tabId).catch(() => {});
      tabId = undefined;
    }
  }
  port.onDisconnect.addListener(cleanup);
  async function open(rawUrl) {
    port.onMessage.removeListener(open);
    try {
      const url = new URL(rawUrl);
      if (url.origin !== 'https://comix.li' || url.username || url.password ||
          !/^\/title\/[a-z0-9]+-[a-z0-9-]+(?:\/\d+-chapter-\d+(?:\.\d+)?)?\/?$/.test(url.pathname)) {
        throw new Error('Expected a Comix title or reader link.');
      }
      const tab = await chrome.tabs.create({url: url.href, active: false});
      tabId = tab.id;
      if (closed) cleanup();
      else port.postMessage({tabId});
    } catch (error) {
      if (!closed) port.postMessage({error: error.message});
    }
  }
  port.onMessage.addListener(open);
});
