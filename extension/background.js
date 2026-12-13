chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type === 'open-reader') {
    let url;
    try {
      url = new URL(message.url);
      if (url.origin !== 'https://comix.li' || url.username || url.password ||
          !/^\/title\/[a-z0-9]+-[a-z0-9-]+\/\d+-chapter-\d+(?:\.\d+)?$/.test(url.pathname)) throw new Error();
    } catch {
      respond({error: 'Release URL is not a supported Comix reader page.'});
      return false;
    }
    chrome.tabs.create({url: url.href, active: false})
      .then(tab => respond({tabId: tab.id}))
      .catch(error => respond({error: error.message}));
    return true;
  }
});
