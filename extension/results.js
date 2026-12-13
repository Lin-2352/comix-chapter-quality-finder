import {decide} from './ranking.js';
import {fetchImage, validateImageUrl} from './images.js';
import {describeImage} from './quality.js';

const byId = id => document.getElementById(id);
const status = byId('status');
const result = byId('result');
const runButton = byId('run');
const progress = byId('progress');
const grantButton = byId('grant-hosts');
const params = new URLSearchParams(location.search);
const context = {titleUrl: params.get('title'), chapter: params.get('chapter'), sourceTabId: Number(params.get('source'))};
let pendingComparison = null;
const popup = !params.has('title');
const chapterInput = byId('chapter');
const cloud = byId('cloud');
const lifecycle = new AbortController();
cloud.addEventListener('change', () => {
  byId('privacy').textContent = cloud.checked
    ? 'Compare sends sampled images to Vercel for processing. Uncheck to process locally.'
    : 'Sampled images are processed on this device.';
});
window.addEventListener('pagehide', () => lifecycle.abort());

async function withTemporaryTab(url, task) {
  const port = chrome.runtime.connect({name: 'comparison-tab'});
  try {
    const tabId = await new Promise((resolve, reject) => {
      port.onDisconnect.addListener(() => reject(new Error('Reader connection closed. Retry the comparison.')));
      port.onMessage.addListener(reply => {
        if (reply.error) reject(new Error(reply.error));
        else resolve(reply.tabId);
      });
      port.postMessage(url);
    });
    return await task(tabId);
  } finally {
    port.disconnect();
  }
}

async function setupPopup() {
  document.documentElement.classList.add('popup');
  runButton.disabled = true;
  const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  const url = new URL(tab?.url || 'about:blank');
  const match = url.pathname.match(/^(\/title\/[a-z0-9]+-[a-z0-9-]+)(?:\/\d+-chapter-(\d+(?:\.\d+)?))?\/?$/);
  if (url.origin !== 'https://comix.li' || !match) {
    status.textContent = 'Open a Comix title or chapter to compare releases.';
    runButton.hidden = true;
    return;
  }
  context.titleUrl = url.origin + match[1];
  context.sourceTabId = tab.id;
  chapterInput.value = match[2] || await execute(tab.id, () =>
    document.querySelector('input[placeholder^="Search chapter"],input[aria-label="Search chapter"]')?.value || '');
  byId('chapter-field').hidden = false;
  byId('context').textContent = tab.title.replace(/\s*·\s*Ch\.\s*[\d.]+.*$/i, '');
  chapterInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') runButton.click();
  });
  chapterInput.addEventListener('input', () => {
    pendingComparison = null;
    grantButton.hidden = true;
    const previous = result.querySelector('a[download]');
    if (previous) URL.revokeObjectURL(previous.href);
    result.replaceChildren();
    status.textContent = 'Ready to compare.';
    runButton.textContent = 'Compare releases';
  });
  status.textContent = 'Keep this popup open while comparing. Closing it stops the check.';
  runButton.textContent = 'Compare releases';
  runButton.disabled = false;
}

if (popup) setupPopup().catch(error => { status.textContent = error.message; });
else byId('context').textContent = 'Chapter ' + context.chapter + ' · ' + context.titleUrl;

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const add = (parent, tag, content) => {
  const node = document.createElement(tag);
  node.textContent = content;
  parent.append(node);
  return node;
};

async function execute(tabId, func, args = []) {
  const rows = await chrome.scripting.executeScript({target: {tabId}, func, args});
  return rows[0]?.result;
}

async function runQueue(items, limit, task) {
  let index = 0;
  async function worker() {
    while (index < items.length) await task(items[index++]);
  }
  await Promise.all(Array.from({length: Math.min(limit, items.length)}, worker));
}

async function waitComplete(tabId, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const tab = await chrome.tabs.get(tabId);
    if (tab.status === 'complete' && tab.url?.startsWith('https://comix.li/title/')) return;
    await pause(150);
  }
  throw new Error('Comix page load timed out.');
}

function collectVisible(chapter) {
  const allGroupsSelected = [...document.querySelectorAll('button,[role="button"],[role="combobox"]')]
    .some(node => node.getClientRects().length && node.textContent.replace(/\s+/g, ' ').trim().toLowerCase() === 'all groups');
  if (!allGroupsSelected) return {error: 'Set the chapter provider filter to All groups, then retry.'};
  const rows = [...document.querySelectorAll('.mchap-row')]
    .filter(row => row.querySelector('.mchap-row__ch')?.textContent.trim() === 'Ch.' + chapter)
    .map(row => {
      const link = row.querySelector('.mchap-row__primary');
      const group = row.querySelector('.mchap-row__group');
      if (!link) return null;
      const match = link.pathname.match(/\/(\d+)-chapter-/);
      if (!match || link.origin !== location.origin ||
          link.pathname !== location.pathname.replace(/\/$/, '') + '/' + match[1] + '-chapter-' + chapter) return null;
      const badgeValues = group ? [group, ...group.querySelectorAll('[aria-label],[title],[data-official],[data-verified]')]
        .flatMap(node => ['aria-label', 'title', 'data-official', 'data-verified'].map(name => node.getAttribute(name)).filter(Boolean)) : [];
      const official = badgeValues.some(value => /unofficial|not[-\s]?official|^(false|0|no)$/i.test(value.trim())) ? false
        : badgeValues.some(value => /^(official|verified)$/i.test(value.trim())) ? true
        : group?.matches('a.mchap-row__group:not(.is-official)[href^="/groups/"]') &&
          group.querySelector(':scope > svg > path[d^="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4"]') ? false : null;
      return {id: match?.[1] || '', url: link.href, name: group?.textContent.trim() || 'Unknown group',
        official};
    }).filter(Boolean);
  const footer = document.querySelector('.mchap-foot__hint')?.textContent.trim() || '';
  const next = document.querySelector('.mchap-foot button[aria-label="Next page"]');
  return {rows, footer, nextEnabled: !!next && !next.disabled && next.getAttribute('aria-disabled') !== 'true',
    signature: rows.map(row => row.id).join(',')};
}

async function filterAndCollect(tabId) {
  const filterError = await execute(tabId, async chapter => {
    const selector = 'input[placeholder^="Search chapter"],input[aria-label="Search chapter"]';
    if (!document.querySelector(selector)) {
      await new Promise(resolve => {
        const observer = new MutationObserver(() => {
          if (document.querySelector(selector)) finish();
        });
        const timeout = setTimeout(finish, 6000);
        function finish() {
          observer.disconnect();
          clearTimeout(timeout);
          resolve();
        }
        observer.observe(document.documentElement, {childList: true, subtree: true});
      });
    }
    const input = document.querySelector(selector);
    if (!input) {
      const verification = /just a moment|verify you are human/i.test(document.title);
      return {error: verification
        ? 'Complete the Comix verification on the title page, then retry.'
        : 'The chapter search field did not load. Open the title page and retry.'};
    }
    const allGroupsSelected = [...document.querySelectorAll('button,[role="button"],[role="combobox"]')]
      .some(node => node.getClientRects().length && node.textContent.replace(/\s+/g, ' ').trim().toLowerCase() === 'all groups');
    if (!allGroupsSelected) return {error: 'Set the chapter provider filter to All groups, then retry.'};
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) setter.call(input, chapter); else input.value = chapter;
    input.dispatchEvent(new Event('input', {bubbles: true}));
    input.dispatchEvent(new Event('change', {bubbles: true}));
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const rows = [...document.querySelectorAll('.mchap-row__ch')];
      if (rows.length && rows.every(row => row.textContent.trim() === 'Ch.' + chapter)) return;
      await new Promise(resolve => setTimeout(resolve, 150));
    }
  }, [context.chapter]);
  if (filterError?.error) throw new Error(filterError.error);
  const first = await execute(tabId, collectVisible, [context.chapter]);
  if (first?.error) throw new Error(first.error);
  const releases = new Map(first?.rows?.map(release => [release.id, release]) || []);
  let page = first;
  let complete = false;
  for (let index = 0; index < 50 && page?.nextEnabled; index++) {
    const previousSignature = page.signature;
    await execute(tabId, () => document.querySelector('.mchap-foot button[aria-label="Next page"]')?.click());
    await pause(900);
    page = await execute(tabId, collectVisible, [context.chapter]);
    if (page?.error) throw new Error(page.error);
    if (!page || page.signature === previousSignature) break;
    for (const release of page?.rows || []) releases.set(release.id, release);
  }
  const totalMatch = page?.footer?.match(/of\s+(\d+)\s+items?/i) || first?.footer?.match(/of\s+(\d+)\s+items?/i);
  const total = totalMatch ? Number(totalMatch[1]) : null;
  complete = !!total && releases.size === total && !page?.nextEnabled;
  return {releases: [...releases.values()], complete, footer: page?.footer || first?.footer || ''};
}

async function discover() {
  let source = Number.isInteger(context.sourceTabId) ? await chrome.tabs.get(context.sourceTabId).catch(() => null) : null;
  let onTitlePage = false;
  try {
    const expected = new URL(context.titleUrl);
    const actual = new URL(source?.url || '');
    onTitlePage = actual.origin === expected.origin && actual.pathname.replace(/\/$/, '') === expected.pathname.replace(/\/$/, '');
  } catch {}
  const temporary = !onTitlePage;
  if (temporary) {
    return withTemporaryTab(context.titleUrl, async tabId => {
      await waitComplete(tabId);
      return filterAndCollect(tabId);
    });
  }
  return filterAndCollect(source.id);
}

async function inspectRelease(release) {
  return withTemporaryTab(release.url, async tabId => {
    await waitComplete(tabId);
    const tab = await chrome.tabs.get(tabId);
    if (new URL(tab.url).pathname !== new URL(release.url).pathname) throw new Error('Reader redirected to a different chapter.');
    const response = await chrome.tabs.sendMessage(tabId, {type: 'inspect-reader'});
    if (!response?.pages?.length) throw new Error(response?.error || 'No reader samples were available.');
    return response;
  });
}

async function measureSample(page) {
  const signal = AbortSignal.any([lifecycle.signal, AbortSignal.timeout(14000)]);
  const blob = await fetchImage(page.url, signal);
  if (cloud.checked) {
    if (blob.size > 4 * 1024 * 1024) throw new Error('Image exceeds 4 MB. Retry in local mode.');
    const response = await fetch('https://comix-chapter-quality-finder.vercel.app/api/sample', {
      method: 'POST', body: blob, headers: {'Content-Type': 'application/octet-stream'},
      credentials: 'omit', redirect: 'error', signal
    });
    if (!response.ok) throw new Error('Vercel returned HTTP ' + response.status + '. Retry in local mode.');
    const sample = await response.json();
    if (!Array.isArray(sample.tiles) || !sample.sourceHash) throw new Error('Invalid sample response.');
    return {...sample, page: page.page, region: page.region};
  }
  const url = URL.createObjectURL(blob);
  try {
    const sample = await describeImage(url, page.page, page.region);
    const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    const sourceHash = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
    return {...sample, sourceHash};
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function measureAll(listing, targets) {
  const measurements = {};
  const jobs = [];
  for (const {id} of listing.releases) {
    const target = targets[id];
    const record = {pageCount: target.pageCount, samples: [], failures: [], error: target.error};
    measurements[id] = record;
    for (const page of target.pages) {
      if (page.error || !page.url) {
        record.failures.push({page: page.page, reason: page.error || 'Image URL unavailable.'});
      } else {
        jobs.push({record, page});
      }
    }
  }

  let done = 0;
  progress.max = jobs.length || 1;
  progress.value = 0;
  status.textContent = `Measuring 0 of ${jobs.length} images…`;
  await runQueue(jobs, 5, async ({record, page}) => {
    try {
      record.samples.push(await measureSample(page));
    } catch (error) {
      record.failures.push({page: page.page, reason: error.message});
    }
    progress.value = done + 1;
    status.textContent = `Measured ${++done} of ${jobs.length} images…`;
  });
  for (const record of Object.values(measurements)) {
    record.samples.sort((a, b) => a.region - b.region);
    record.failures.sort((a, b) => a.page - b.page);
  }
  return measurements;
}

async function finishComparison() {
  if (!pendingComparison) return;
  grantButton.disabled = true;
  runButton.disabled = true;
  try {
    const {listing, targets} = pendingComparison;
    chapterInput.disabled = true;
    progress.hidden = false;
    cloud.disabled = true;
    const measurements = await measureAll(listing, targets);
    const decision = decide({complete: listing.complete, qualityModelCalibrated: false, releases: listing.releases}, measurements);
    status.textContent = `Chapter ${context.chapter} · ${listing.releases.length} providers · ${listing.complete ? 'provider list complete' : 'provider list completeness unverified'}`;
    render(listing.releases, measurements, listing.complete, decision.comparisons, decision);
    pendingComparison = null;
    grantButton.hidden = true;
    runButton.hidden = false;
    runButton.disabled = false;
    chapterInput.disabled = false;
    runButton.textContent = 'Compare again';
  } finally {
    cloud.disabled = false;
    progress.hidden = true;
    chapterInput.disabled = false;
    grantButton.disabled = false;
    runButton.disabled = false;
  }
}

grantButton.addEventListener('click', async () => {
  if (!pendingComparison) return;
  if (grantButton.disabled) return;
  grantButton.disabled = true;
  runButton.disabled = true;
  chapterInput.disabled = true;
  const {origins} = pendingComparison;
  try {
    if (!await chrome.permissions.request({origins})) {
      status.textContent = 'Image access declined. Allow the listed hosts to retry or start a new comparison.';
      return;
    }
    await finishComparison();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    cloud.disabled = false;
    progress.hidden = true;
    chapterInput.disabled = false;
    grantButton.disabled = false;
    runButton.disabled = false;
  }
});

function makeReport(releases, measurements, complete, comparisons, decision) {
  return {schema: 'comix-quality-report/v1', processing: cloud.checked ? 'vercel' : 'local', createdAt: new Date().toISOString(), titleUrl: context.titleUrl,
    title: context.titleUrl, chapter: context.chapter, complete, qualityModelCalibrated: false, releases, measurements,
    comparisons, decision: {status: decision.status, winnerId: decision.winner?.id || null,
      choiceIds: (decision.choices || []).map(release => release.id),
      overallId: decision.overall?.id || null}};
}

function render(releases, measurements, complete, comparisons, decision) {
  result.replaceChildren();
  add(result, 'h2', decision.winner
    ? (decision.status === 'selected-by-policy' ? 'Sole official release selected by policy' : decision.status === 'single-candidate' ? 'Only release listed' : 'Recommended eligible release')
    : decision.choices ? 'Choose any of these releases' : 'No clear quality winner');
  if (decision.choices) {
    const list = add(result, 'ul', '');
    for (const release of decision.choices) {
      const link = add(add(list, 'li', ''), 'a', release.name + ' · Open chapter');
      link.href = release.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  }
  if (decision.winner) {
    const link = add(result, 'a', decision.winner.name + ' · Open chapter');
    link.href = decision.winner.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  if (decision.status === 'selected-by-policy') {
    add(result, 'p', 'This is the only verified official release. It is selected by policy; the result is not a measured quality win.');
  } else if (decision.status === 'single-candidate') {
    add(result, 'p', 'Only one release was listed. It is shown as the only available option, not as a measured quality winner.');
  } else if (decision.choices) {
    add(result, 'p', 'The matching artwork showed similar detail in these releases.');
  } else if (releases.some(({id}) => measurements[id]?.error || measurements[id]?.failures?.length)) {
    add(result, 'p', 'Some samples failed. Check the measurements for missing pages and try again.');
  } else if (decision.winner) {
    add(result, 'p', 'The eligible releases have enough matched image evidence for this measured recommendation.');
  } else {
    add(result, 'p', decision.reason === 'official-label-unknown'
      ? 'At least one provider badge could not be identified, so eligibility is uncertain and no winner is shown.'
      : decision.reason === 'release-list-incomplete'
        ? 'The provider list could not be verified as complete, so no winner is shown.'
      : decision.reason === 'quality-model-uncalibrated'
        ? 'The quality thresholds have not been calibrated on verified live matched pages, so no quality winner is shown. Pair measurements are diagnostic only.'
        : 'The sampled evidence does not support a reliable winner.');
  }
  if (decision.winner && decision.overall && decision.overall.id !== decision.winner.id) {
    add(result, 'p', 'The best measured result across all releases was ' + decision.overall.name + '. Official-provider policy keeps the recommendation among verified official releases.');
  }
  const details = add(result, 'details', '');
  add(details, 'summary', 'View measurements');
  for (const release of releases) {
    const data = measurements[release.id];
    const row = add(details, 'div', release.name + (release.official ? ' · Official' : release.official === false ? ' · Unofficial' : ' · Badge unknown') +
      (data ? ` · ${data.samples.length} of ${data.pageCount} pages sampled` : ' · Not measured'));
    row.className = 'provider';
    for (const failure of data?.failures || []) add(row, 'p', `Page ${failure.page}: ${failure.reason}`);
    if (data?.error) add(row, 'p', data.error);
  }
  for (const pair of comparisons) {
    const a = releases.find(item => item.id === pair.left), b = releases.find(item => item.id === pair.right);
    add(details, 'p', `${a?.name || pair.left} / ${b?.name || pair.right}: ${pair.status}, ${pair.matchedRegions} matched regions, ${pair.matchedTiles} matched tiles.`);
  }
  const report = makeReport(releases, measurements, complete, comparisons, decision);
  const blob = new Blob([JSON.stringify(report, null, 2)], {type: 'application/json'});
  const link = add(result, 'a', 'Download report · JSON');
  link.href = URL.createObjectURL(blob);
  link.download = `comix-chapter-${context.chapter}-report.json`;
}

runButton.addEventListener('click', async () => {
  runButton.disabled = true;
  if (popup) {
    context.chapter = chapterInput.value.trim();
    if (!/^\d{1,5}(?:\.\d{1,3})?$/.test(context.chapter)) {
      status.textContent = 'Enter a chapter number, for example 33 or 33.5.';
      runButton.disabled = false;
      return;
    }
    chapterInput.disabled = true;
  }
  pendingComparison = null;
  grantButton.hidden = true;
  status.classList.remove('status-error');
  const previous = result.querySelector('a[download]');
  if (previous) URL.revokeObjectURL(previous.href);
  result.replaceChildren();
  try {
    progress.hidden = false;
    progress.removeAttribute('value');
    status.textContent = 'Filtering the exact chapter and collecting provider pages…';
    const listing = await discover();
    if (!listing.releases.length) throw new Error('No matching provider rows were found. Confirm the chapter list is visible on the title page.');
    const targets = {};
    let completed = 0;
    progress.max = listing.releases.length;
    progress.value = 0;
    status.textContent = `Checking ${listing.releases.length} readers…`;
    await runQueue(listing.releases, 3, async release => {
      try { targets[release.id] = await inspectRelease(release); }
      catch (error) { targets[release.id] = {pageCount: 0, pages: [], error: error.message}; }
      progress.value = completed + 1;
      status.textContent = `Checked ${++completed} of ${listing.releases.length} readers…`;
    });
    const hostSet = new Set();
    for (const target of Object.values(targets)) {
      for (const page of target.pages) {
        if (!page.url) continue;
        try {
          hostSet.add(validateImageUrl(page.url).hostname);
        } catch {
          page.error = 'The sample URL is not a supported HTTPS image host.';
          delete page.url;
        }
      }
    }
    const hosts = [...hostSet];
    status.textContent = hosts.length
      ? `Found ${listing.releases.length} providers and ${hosts.length} HTTPS image hosts. Review the host list and allow access to compare.`
      : `Found ${listing.releases.length} providers, but their reader samples yielded no usable HTTPS image hosts.`;
    add(result, 'h2', `Chapter ${context.chapter}: image hosts`);
    if (hosts.length) {
      const hostDetails = add(result, 'details', '');
      add(hostDetails, 'summary', 'Review image hosts');
      add(hostDetails, 'div', hosts.sort().join('\n')).className = 'hosts';
    }
    if (!hosts.length) {
      const failures = add(result, 'ul', '');
      for (const release of listing.releases) {
        const target = targets[release.id];
        const reasons = [...new Set((target.pages || []).map(page => page.error || 'No usable HTTPS image URL.'))];
        add(failures, 'li', release.name + ' — ' + (target.error || reasons.join(' · ') || 'No reader pages were sampled.'));
      }
      return;
    }
    const origins = hosts.map(host => 'https://' + host + '/*');
    const authorized = await chrome.permissions.contains({origins});
    pendingComparison = {listing, targets, origins};
    if (authorized) {
      await finishComparison();
      return;
    }
    if (Object.values(targets).some(item => item.error)) add(result, 'p', 'Some provider readers could not be inspected. Their failures will remain visible in the evidence report.');
    chapterInput.disabled = false;
    runButton.textContent = 'Compare again';
    runButton.disabled = false;
    grantButton.hidden = false;
  } catch (error) {
    status.textContent = error.message;
    status.classList.add('status-error');
    if (context.titleUrl && /^https:\/\/comix\.li\/title\/[a-z0-9-]+$/.test(context.titleUrl)) {
      const link = add(result, 'a', 'Open the Comix title page');
      link.href = context.titleUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  } finally {
    cloud.disabled = false;
    progress.hidden = true;
    if (!pendingComparison) {
      runButton.disabled = false;
      chapterInput.disabled = false;
    }
  }
});
