function openComparison(titleUrl, chapter, sourceTabId) {
  const query = new URLSearchParams({title: titleUrl, chapter, source: String(sourceTabId ?? '')});
  return chrome.tabs.create({url: chrome.runtime.getURL('results.html?' + query), active: true});
}

chrome.action.onClicked.addListener(tab => {
  if (!tab.url) return;
  const url = new URL(tab.url);
  if (url.origin !== 'https://comix.li') return;
  const match = url.pathname.match(/^(\/title\/[a-z0-9]+-[a-z0-9-]+)\/\d+-chapter-(\d{1,5}(?:\.\d{1,3})?)\/?$/);
  if (!match) return;
  openComparison(url.origin + match[1], match[2], tab.id).catch(error => console.error(error));
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type === 'open-comparison') {
    let title;
    if (typeof message.chapter !== 'string' || !/^\d{1,5}(?:\.\d{1,3})?$/.test(message.chapter)) {
      respond({error: 'Invalid chapter number.'});
      return false;
    }
    try {
      title = new URL(message.titleUrl);
      if (title.origin !== 'https://comix.li' || title.username || title.password ||
          !/^\/title\/[a-z0-9]+-[a-z0-9-]+$/.test(title.pathname)) throw new Error();
      title.search = '';
      title.hash = '';
    } catch {
      respond({error: 'Only a Comix title page can be compared.'});
      return false;
    }
    openComparison(title.href, message.chapter, sender.tab?.id)
      .then(tab => respond({tabId: tab.id}))
      .catch(error => respond({error: error.message}));
    return true;
  }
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
  if (message.type === 'close-tab') {
    if (Number.isInteger(message.tabId)) chrome.tabs.remove(message.tabId).catch(() => {});
    respond({ok: true});
    return false;
  }
  if (message.type === 'fetch-image') {
    fetchImage(message.url).then(result => respond(result), error => respond({error: error.message}));
    return true;
  }
});

async function fetchImage(rawUrl) {
  const url = new URL(rawUrl);
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !isPublicHostname(url.hostname)) {
    throw new Error('Image URL must use HTTPS on a public hostname.');
  }
  const origin = url.origin + '/*';
  if (!await chrome.permissions.contains({origins: [origin]})) {
    throw new Error('Grant access to provider image hosts from the comparison page first.');
  }
  const response = await fetch(url.href, {credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(12000)});
  if (!response.ok) throw new Error('Image request returned HTTP ' + response.status + '.');
  const finalUrl = new URL(response.url);
  if (finalUrl.protocol !== 'https:' || finalUrl.port || finalUrl.username || finalUrl.password || !isPublicHostname(finalUrl.hostname)) {
    throw new Error('Image redirected outside HTTPS public hosts.');
  }
  if (!await chrome.permissions.contains({origins: [finalUrl.origin + '/*']})) {
    throw new Error('Image redirected to a host without permission. Include that host in the next comparison.');
  }
  const type = response.headers.get('content-type') || '';
  if (!type.startsWith('image/')) throw new Error('Provider did not return an image.');
  const blob = await response.blob();
  if (blob.size > 20 * 1024 * 1024) throw new Error('Image exceeds the 20 MB safety limit.');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const sourceHash = Array.from(digest, value => value.toString(16).padStart(2, '0')).join('');
  let binary = '';
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return {dataUrl: 'data:' + type + ';base64,' + btoa(binary), sourceHash};
}

function isPublicHostname(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (!host.includes('.') || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return false;
  if (/^\d+(?:\.\d+){3}$/.test(host) || host.includes(':')) return false;
  return /^[a-z0-9.-]+$/.test(host) && !host.startsWith('.') && !host.endsWith('.') && !host.includes('..');
}
