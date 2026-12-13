export function validateImageUrl(rawUrl) {
  const url = new URL(rawUrl);
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !isPublicHostname(url.hostname)) {
    throw new Error('Image URL must use HTTPS on a public hostname.');
  }
  return url;
}

export async function fetchImage(rawUrl, signal) {
  const url = validateImageUrl(rawUrl);
  const origin = url.origin + '/*';
  if (!await chrome.permissions.contains({origins: [origin]})) {
    throw new Error('Grant access to provider image hosts from the comparison page first.');
  }
  const response = await fetch(url.href, {credentials: 'omit', redirect: 'error', signal});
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
  return blob;
}

function isPublicHostname(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (!host.includes('.') || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return false;
  if (/^\d+(?:\.\d+){3}$/.test(host) || host.includes(':')) return false;
  return /^[a-z0-9.-]+$/.test(host) && !host.startsWith('.') && !host.endsWith('.') && !host.includes('..');
}
