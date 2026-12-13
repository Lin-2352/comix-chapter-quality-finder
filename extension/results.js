import {compareQuality, decide} from './ranking.js';
import {describeImage} from './quality.js';

const byId = id => document.getElementById(id);
const status = byId('status');
const result = byId('result');
const runButton = byId('run');
const grantButton = byId('grant-hosts');
const params = new URLSearchParams(location.search);
const context = {titleUrl: params.get('title'), chapter: params.get('chapter'), sourceTabId: Number(params.get('source'))};
let pendingComparison = null;
byId('context').textContent = `Chapter ${context.chapter || '?'} · ${context.titleUrl || 'Comix title unavailable'}. Provider image host permission is optional and is used only to read public image bytes, without cookies.`;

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

async function waitComplete(tabId, timeoutMs = 45000) {
  const tab = await chrome.tabs.get(tabId);
  if (tab.status === 'complete') return;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {chrome.tabs.onUpdated.removeListener(listener); reject(new Error('Comix page load timed out.'));}, timeoutMs);
    function listener(updatedId, info) {
      if (updatedId === tabId && info.status === 'complete') {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }
    chrome.tabs.onUpdated.addListener(listener);
  });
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
  const first = await execute(tabId, async chapter => {
    const allGroupsSelected = [...document.querySelectorAll('button,[role="button"],[role="combobox"]')]
      .some(node => node.getClientRects().length && node.textContent.replace(/\s+/g, ' ').trim().toLowerCase() === 'all groups');
    if (!allGroupsSelected) return {error: 'Set the chapter provider filter to All groups, then retry.'};
    let input = null;
    for (let attempt = 0; attempt < 30 && !input; attempt++) {
      input = document.querySelector('input[placeholder^="Search chapter"],input[aria-label="Search chapter"]');
      if (!input) await new Promise(resolve => setTimeout(resolve, 500));
    }
    if (!input) return {error: 'Open the title page chapter list before comparing.'};
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) setter.call(input, chapter); else input.value = chapter;
    input.dispatchEvent(new Event('input', {bubbles: true}));
    input.dispatchEvent(new Event('change', {bubbles: true}));
    await new Promise(resolve => setTimeout(resolve, 1200));
    const rows = [...document.querySelectorAll('.mchap-row')]
      .filter(row => row.querySelector('.mchap-row__ch')?.textContent.trim() === 'Ch.' + chapter)
      .map(row => {
        const link = row.querySelector('.mchap-row__primary');
        const group = row.querySelector('.mchap-row__group');
        if (!link) return null;
        const match = link.pathname.match(/\/(\d+)-chapter-/);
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
  }, [context.chapter]);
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
  complete = !!total && releases.size >= total && !page?.nextEnabled;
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
  let targetTabId = onTitlePage ? source.id : null;
  let temporary = !onTitlePage;
  if (temporary) {
    const tab = await chrome.tabs.create({url: context.titleUrl, active: false});
    targetTabId = tab.id;
    temporary = true;
  }
  try {
    await waitComplete(targetTabId);
    return await filterAndCollect(targetTabId);
  } finally {
    if (temporary) await chrome.tabs.remove(targetTabId).catch(() => {});
  }
}

async function inspectRelease(release) {
  const tab = await chrome.runtime.sendMessage({type: 'open-reader', url: release.url});
  if (!tab?.tabId) throw new Error(tab?.error || 'Could not open release reader.');
  try {
    await waitComplete(tab.tabId, 60000);
    await pause(1000);
    const response = await chrome.tabs.sendMessage(tab.tabId, {type: 'inspect-reader'});
    if (response?.error) throw new Error(response.error);
    return response;
  } finally {
    await chrome.runtime.sendMessage({type: 'close-tab', tabId: tab.tabId});
  }
}

async function measureRelease(release, targets) {
  try {
    const samples = [];
    const failures = [];
    for (const page of targets.pages || []) {
      if (page.error || !page.url) { failures.push({page: page.page, reason: page.error || 'Image URL unavailable.'}); continue; }
      try {
        const fetched = await chrome.runtime.sendMessage({type: 'fetch-image', url: page.url});
        if (!fetched?.dataUrl) throw new Error(fetched?.error || 'Image fetch failed.');
        samples.push({...await describeImage(fetched.dataUrl, page.page, page.region), sourceHash: fetched.sourceHash});
      } catch (error) {
        failures.push({page: page.page, reason: error.message});
      }
    }
    return {pageCount: targets.pageCount, samples, failures};
  } catch (error) {
    return {pageCount: targets.pageCount || 0, samples: [], failures: [], error: error.message};
  }
}

async function finishComparison() {
  if (!pendingComparison) return;
  grantButton.disabled = true;
  runButton.disabled = true;
  try {
    const {listing, targets} = pendingComparison;
    const measurements = {};
    for (const release of listing.releases) {
      status.textContent = `Measuring ${release.name} (${Object.keys(measurements).length + 1}/${listing.releases.length})…`;
      measurements[release.id] = await measureRelease(release, targets[release.id] || {pageCount: 0, pages: []});
    }
    const comparisons = [];
    for (let i = 0; i < listing.releases.length; i++) {
      for (let j = i + 1; j < listing.releases.length; j++) {
        comparisons.push({left: listing.releases[i].id, right: listing.releases[j].id,
          ...compareQuality(measurements[listing.releases[i].id], measurements[listing.releases[j].id])});
      }
    }
    const decision = decide({complete: listing.complete, qualityModelCalibrated: false, releases: listing.releases}, measurements);
    status.textContent = `Chapter ${context.chapter} · ${listing.releases.length} providers · ${listing.complete ? 'provider list complete' : 'provider list completeness unverified'}`;
    render(listing.releases, measurements, listing.complete, comparisons, decision);
    pendingComparison = null;
    grantButton.hidden = true;
    runButton.hidden = false;
    runButton.disabled = false;
    runButton.textContent = 'Start a new comparison';
  } finally {
    grantButton.disabled = false;
    runButton.disabled = false;
  }
}

grantButton.addEventListener('click', async () => {
  if (!pendingComparison) return;
  const origins = [...new Set(Object.values(pendingComparison.targets).flatMap(item => item.pages || [])
    .filter(page => page.url).map(page => { try { const url = new URL(page.url); return url.protocol === 'https:' ? url.origin + '/*' : ''; } catch { return ''; } })
    .filter(Boolean))];
  let granted = origins.length === 0;
  if (origins.length) {
    try { granted = await chrome.permissions.request({origins}); }
    catch (error) { status.textContent = 'Could not request image-host access: ' + error.message; }
  }
  if (!granted) status.textContent = 'Some image hosts were not allowed; inaccessible pages will be recorded as failures.';
  await finishComparison();
});

function makeReport(releases, measurements, complete, comparisons, decision) {
  return {schema: 'comix-quality-report/v1', createdAt: new Date().toISOString(), titleUrl: context.titleUrl,
    title: context.titleUrl, chapter: context.chapter, complete, qualityModelCalibrated: false, releases, measurements,
    comparisons, decision: {status: decision.status, winnerId: decision.winner?.id || null,
      overallId: decision.overall?.id || null}};
}

function render(releases, measurements, complete, comparisons, decision) {
  result.replaceChildren();
  add(result, 'h2', decision.winner
    ? (decision.status === 'selected-by-policy' ? 'Sole official release selected by policy' : decision.status === 'single-candidate' ? 'Only release listed' : 'Recommended eligible release')
    : 'No clear quality winner');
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
  add(details, 'summary', 'Provider measurements and pair comparisons');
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
  const link = add(result, 'a', 'Download evidence report (JSON)');
  link.href = URL.createObjectURL(blob);
  link.download = `comix-chapter-${context.chapter}-report.json`;
}

runButton.addEventListener('click', async () => {
  runButton.disabled = true;
  result.replaceChildren();
  try {
    status.textContent = 'Filtering the exact chapter and collecting provider pages…';
    const listing = await discover();
    if (!listing.releases.length) throw new Error('No matching provider rows were found. Confirm the chapter list is visible on the title page.');
    const targets = {};
    for (const release of listing.releases) {
      status.textContent = `Finding image hosts for ${release.name} (${Object.keys(targets).length + 1}/${listing.releases.length})…`;
      try { targets[release.id] = await inspectRelease(release); }
      catch (error) { targets[release.id] = {pageCount: 0, pages: [], error: error.message}; }
    }
    pendingComparison = {listing, targets};
    const hosts = [...new Set(Object.values(targets).flatMap(item => item.pages || []).filter(page => page.url)
      .map(page => { try { const url = new URL(page.url); return url.protocol === 'https:' ? url.host : 'Unsupported URL: ' + url.protocol; } catch { return 'Invalid image URL'; } }))];
    status.textContent = `Found ${listing.releases.length} providers and ${hosts.length} HTTPS image hosts. Review the host list and allow access to compare.`;
    add(result, 'h2', `Chapter ${context.chapter}: image hosts`);
    add(result, 'p', hosts.join(' · ') || 'No usable HTTPS image hosts were found.');
    if (Object.values(targets).some(item => item.error)) add(result, 'p', 'Some provider readers could not be inspected. Their failures will remain visible in the evidence report.');
    runButton.hidden = true;
    grantButton.hidden = false;
  } catch (error) {
    status.textContent = error.message;
    status.classList.add('status-error');
  } finally {
    if (!pendingComparison) runButton.disabled = false;
  }
});
