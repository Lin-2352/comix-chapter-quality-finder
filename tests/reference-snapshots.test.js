import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {decide} from '../shared/ranking.js';

const title = 'https://comix.li/title/n7ee-the-villain-wants-to-live';
const snapshots = {
  '33': ['QI Scans', 'Vortex Scans', 'MistScans', 'Asura Scans', 'Tapas', 'Official', 'Reaper Scans'],
  '35': ['QI Scans', 'Vortex Scans', 'MistScans', 'Asura Scans', 'Tapas', 'Official'],
};

for (const [chapter, expectedNames] of Object.entries(snapshots)) {
  test(`historical Chapter ${chapter} provider snapshot is internally consistent`, async () => {
    const record = JSON.parse(await readFile(new URL(`../evidence/chapter-${chapter}.json`, import.meta.url), 'utf8'));
    assert.equal(record.title, 'The Villain Wants to Live');
    assert.equal(record.chapter, chapter);
    assert.equal(record.complete, true);
    assert.ok(Number.isFinite(Date.parse(record.recorded)));
    assert.deepEqual(record.releases.map(release => release.name), expectedNames);

    const ids = new Set();
    for (const release of record.releases) {
      assert.match(release.id, /^\d+$/);
      assert.equal(ids.has(release.id), false, `duplicate release ID ${release.id}`);
      ids.add(release.id);
      assert.equal(release.url, `${title}/${release.id}-chapter-${chapter}`);
      assert.equal(typeof release.official, 'boolean');
      assert.equal(release.official, ['Tapas', 'Official'].includes(release.name));
    }
  });
}

test('historical Chapter 33 image metrics cannot bypass the live calibration gate', async () => {
  const listing = JSON.parse(await readFile(new URL('../evidence/chapter-33.json', import.meta.url), 'utf8'));
  const measurements = {};
  for (const release of listing.releases) {
    measurements[release.id] = JSON.parse(await readFile(new URL(`../evidence/${release.id}.json`, import.meta.url), 'utf8'));
    assert.equal(measurements[release.id].samples.length, 21);
  }
  const decision = decide({...listing, qualityModelCalibrated: false}, measurements);
  assert.equal(decision.status, 'uncalibrated');
  assert.equal(decision.reason, 'quality-model-uncalibrated');
  assert.equal(decision.winner, null);
  assert.equal(decision.overall, null);
  assert.equal(decision.comparisons.length, 21);
});
