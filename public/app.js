import {decide} from './ranking.js';

const picker = document.querySelector('#report');
const status = document.querySelector('#status');
const result = document.querySelector('#result');

function add(parent, tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
  parent.append(node);
  return node;
}

picker.addEventListener('change', async () => {
  result.replaceChildren();
  const file = picker.files?.[0];
  if (!file) return;
  if (file.size > 25 * 1024 * 1024) {
    status.textContent = 'Report is larger than 25 MB.';
    return;
  }
  try {
    const report = JSON.parse(await file.text());
    if (report.schema !== 'comix-quality-report/v1' || typeof report.chapter !== 'string' ||
        !Array.isArray(report.releases) || !report.releases.length || report.releases.length > 100 ||
        !report.measurements || typeof report.measurements !== 'object' ||
        report.releases.some(release => !release || typeof release.id !== 'string' || typeof release.name !== 'string' ||
          ![true, false, null].includes(release.official) || typeof release.url !== 'string' ||
          !/^https:\/\/comix\.li\/title\//.test(release.url))) {
      throw new Error('This file is not a supported Comix comparison report.');
    }
    const decision = decide({complete: report.complete === true, qualityModelCalibrated: false,
      releases: report.releases}, report.measurements);
    add(result, 'h2', 'Chapter ' + report.chapter);
    add(result, 'p', report.title || report.titleUrl || 'Comix title');
    add(result, 'p', 'Report created ' + (report.createdAt || 'at an unknown time') + ' · ' + report.releases.length + ' releases');
    add(result, 'h3', decision.choices ? 'Choose any of these releases' :
      decision.winner ? (decision.status === 'selected-by-policy' ? 'Official release selected by policy' : decision.status === 'single-candidate' ? 'Only release listed' : 'Best measured eligible release') : 'No clear quality winner');
    add(result, 'p', decision.status === 'selected-by-policy'
      ? 'A sole official release is selected by the project rule; this is not a measured quality win.'
      : decision.status === 'single-candidate'
        ? 'Only one release was listed. It is shown as the only available option, not as a measured quality winner.'
      : decision.choices
        ? decision.choices.map(release => release.name).join(', ') + ' showed no meaningful detail difference in the matched samples.'
      : decision.reason === 'official-label-unknown'
        ? 'At least one provider badge could not be identified, so eligibility is uncertain and no winner is shown.'
      : decision.reason === 'release-list-incomplete'
        ? 'The provider list could not be verified as complete, so no winner is shown.'
      : decision.reason === 'quality-model-uncalibrated'
        ? 'The quality thresholds have not been calibrated on verified live matched pages, so no quality winner is shown.'
      : decision.winner
        ? 'This result is based on the comparison evidence included in the imported report.'
        : 'Available evidence is incomplete or too close to support a winner.');
    const list = add(result, 'ul', '');
    for (const release of report.releases) {
      const measurement = report.measurements[release.id];
      const badge = release.official === true ? ' · Official' : release.official === false ? ' · Unofficial' : ' · Badge unknown';
      const li = add(list, 'li', release.name + badge +
        (measurement?.error ? ' · Not measured: ' + measurement.error : ' · ' + (measurement?.samples?.length || 0) + ' sampled regions'));
      if (release.url && new URL(release.url).origin === 'https://comix.li') {
        const link = add(li, 'a', 'Open release');
        link.href = release.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
    }
    const download = add(result, 'a', 'Save a copy of this report');
    const blobUrl = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], {type: 'application/json'}));
    download.href = blobUrl;
    download.download = 'comix-chapter-' + report.chapter + '-report.json';
    status.textContent = 'Loaded locally. The report was not uploaded.';
  } catch (error) {
    status.textContent = error.message;
  }
});
