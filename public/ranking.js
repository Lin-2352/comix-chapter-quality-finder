const MIN_REGIONS = 3;
const MIN_MATCHED_TILES = 12;
const WIN_MARGIN = Math.log(1.12);

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function hamming(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return Infinity;
  let distance = 0;
  for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) distance++;
  return distance;
}

function tileMatches(left, right) {
  // Require reciprocal nearest neighbours so neither release gets first choice.
  const forward = [], backward = [];
  for (const [i, a] of (left || []).entries()) {
    for (const [j, b] of (right || []).entries()) {
      const distance = hamming(a.key, b.key);
      if (distance > 20) continue;
      if (!forward[i] || distance < forward[i].distance) forward[i] = {j, distance};
      if (!backward[j] || distance < backward[j].distance) backward[j] = {i, distance};
    }
  }
  const matches = [];
  forward.forEach(({j, distance}, i) => {
    if (backward[j].i === i) matches.push({a: left[i], b: right[j], distance});
  });
  return matches;
}

// Pair pages by artwork agreement, never by position alone. Region distance is only a
// sanity bound; reading order is kept by a monotone (order-preserving) alignment so
// inserted credits or unequal page counts cannot shift every later pairing.
const MAX_REGION_GAP = 0.25;
const MIN_PAIR_TILES = 3;

const MAX_SCORING_TILES = 60;

function scoringTiles(tiles) {
  if (!Array.isArray(tiles) || tiles.length <= MAX_SCORING_TILES) return tiles || [];
  return Array.from({length: MAX_SCORING_TILES}, (_, i) => tiles[Math.floor(i * tiles.length / MAX_SCORING_TILES)]);
}

// Order-preserving best alignment of a score matrix; ties always drop the row first.
function align(score) {
  const rows = score.length, cols = rows ? score[0].length : 0;
  const best = Array.from({length: rows + 1}, () => new Array(cols + 1).fill(0));
  for (let i = 1; i <= rows; i++) for (let j = 1; j <= cols; j++) {
    best[i][j] = Math.max(best[i - 1][j], best[i][j - 1], score[i - 1][j - 1] ? best[i - 1][j - 1] + score[i - 1][j - 1] : 0);
  }
  const pairs = [];
  for (let i = rows, j = cols; i > 0 && j > 0;) {
    if (best[i][j] === best[i - 1][j]) i--;
    else if (best[i][j] === best[i][j - 1]) j--;
    else { pairs.push([i - 1, j - 1]); i--; j--; }
  }
  return pairs;
}

function matchSamples(left, right) {
  const byRegion = (a, b) => a.region - b.region;
  const A = [...left].sort(byRegion), B = [...right].sort(byRegion);
  const tilesA = A.map(sample => scoringTiles(sample.tiles)), tilesB = B.map(sample => scoringTiles(sample.tiles));
  const score = A.map((a, i) => B.map((b, j) => {
    if (Math.abs(a.region - b.region) > MAX_REGION_GAP) return 0;
    const matches = tileMatches(tilesA[i], tilesB[j]);
    return matches.length < MIN_PAIR_TILES ? 0 : matches.reduce((sum, m) => sum + 21 - m.distance, 0);
  }));
  // Align from both sides and keep only pairs both agree on, so tied alignments
  // cannot make the verdict depend on which release is listed first.
  const transposed = B.map((_, j) => A.map((__, i) => score[i][j]));
  const backward = new Set(align(transposed).map(([j, i]) => i + ':' + j));
  return align(score).filter(([i, j]) => backward.has(i + ':' + j)).sort((x, y) => x[0] - y[0]).map(([i, j]) => ({a: A[i], b: B[j]}));
}

function compareMeasurements(left, right) {
  const aSamples = left?.samples || [];
  const bSamples = right?.samples || [];
  const evidence = [];
  const seenLeft = new Set();
  const seenRight = new Set();
  for (const {a, b} of matchSamples(aSamples, bSamples)) {
    if (seenLeft.has(a.region) || seenRight.has(b.region)) continue;
    const matches = tileMatches(a.tiles, b.tiles);
    if (!matches.length) continue;
    seenLeft.add(a.region);
    seenRight.add(b.region);
    const deltas = matches.map(({a: x, b: y}) => Math.log((x.detail + 0.0001) / (y.detail + 0.0001)));
    evidence.push({region: a.region, matchedTiles: matches.length, detailDelta: median(deltas),
      leftPage: a.page, rightPage: b.page,
      matchedCrops: matches.filter(({a, b}) => a.rect && b.rect).map(({a, b, distance}) => ({
        left: a.rect, right: b.rect, distance, leftDetail: a.detail, rightDetail: b.detail,
      })),
      samePixels: !!a.sourceHash && a.sourceHash === b.sourceHash});
  }

  const matchedTiles = evidence.reduce((sum, item) => sum + item.matchedTiles, 0);
  const result = {status: 'insufficient-match', matchedRegions: evidence.length, matchedTiles, evidence};
  const incompleteMeasurement = [left, right].some(measurement => measurement?.error || measurement?.failures?.length);
  if (incompleteMeasurement) return {...result, reason: 'measurement-incomplete'};
  if (evidence.length < MIN_REGIONS || matchedTiles < MIN_MATCHED_TILES) return result;

  const delta = median(evidence.map(item => item.detailDelta));
  if (!Number.isFinite(delta)) return result;
  if (Math.abs(delta) < Math.log(1.05)) {
    const allSamePixels = evidence.length === aSamples.length && evidence.length === bSamples.length && evidence.every(item => item.samePixels);
    return {...result, status: allSamePixels ? 'identical-artwork' : 'no-clear-difference', detailDelta: delta};
  }
  if (Math.abs(delta) < WIN_MARGIN) return {...result, status: 'close', detailDelta: delta};
  return {...result, status: delta > 0 ? 'left-higher-measured-detail' : 'right-higher-measured-detail', detailDelta: delta};
}

function pairwise(releases, measurements) {
  const comparisons = [];
  for (let i = 0; i < releases.length; i++) {
    for (let j = i + 1; j < releases.length; j++) {
      comparisons.push({left: releases[i].id, right: releases[j].id,
        ...compareMeasurements(measurements?.[releases[i].id], measurements?.[releases[j].id])});
    }
  }
  return comparisons;
}

function winnerFrom(releases, comparisons) {
  if (releases.length === 1) return releases[0];
  const winners = releases.filter(candidate => releases.every(other => {
    if (candidate.id === other.id) return true;
    const pair = comparisons.find(item => item.left === candidate.id && item.right === other.id) ||
      comparisons.find(item => item.left === other.id && item.right === candidate.id);
    if (!pair) return false;
    if (pair.status === 'identical-artwork') return String(candidate.id) < String(other.id);
    if (pair.status === 'left-higher-measured-detail') return pair.left === candidate.id;
    if (pair.status === 'right-higher-measured-detail') return pair.right === candidate.id;
    return false;
  }));
  return winners.length === 1 ? winners[0] : null;
}

/**
 * Applies official-provider policy after measuring every release. Missing/unknown
 * badge status blocks a quality recommendation because candidate eligibility is
 * then not established. A sole official release remains selectable by policy.
 */
export function decide(data, measurements = {}) {
  const releases = data?.releases || [];
  const comparisons = pairwise(releases, measurements);
  if (!releases.length) return {status: 'incomplete', reason: 'no-releases', winner: null, overall: null, comparisons};
  if (!data?.complete) return {status: 'incomplete', reason: 'release-list-incomplete', winner: null, overall: null, comparisons};
  if (releases.some(release => typeof release.official !== 'boolean')) return {status: 'incomplete', reason: 'official-label-unknown', winner: null, overall: null, comparisons};
  const officials = releases.filter(release => release.official);
  const eligible = officials.length ? officials : releases;
  const overall = data.qualityModelCalibrated === true ? winnerFrom(releases, comparisons) : null;

  if (officials.length === 1) return {status: 'selected-by-policy', winner: officials[0], overall, comparisons};
  if (eligible.length === 1) return {status: 'single-candidate', winner: eligible[0], overall, comparisons};
  const eligibleIds = new Set(eligible.map(release => release.id));
  const eligiblePairs = comparisons.filter(pair => eligibleIds.has(pair.left) && eligibleIds.has(pair.right));
  const comparableTie = eligiblePairs.every(pair => pair.status === 'identical-artwork' ||
    (pair.status === 'no-clear-difference' &&
      pair.evidence.every(region => Math.abs(region.detailDelta) < Math.log(1.05)) &&
      pair.evidence.filter(region => region.matchedCrops.filter(crop => crop.distance <= 5).length >= 4).length >= MIN_REGIONS));
  if (comparableTie) {
    return {status: 'similar-sampled-quality', choices: eligible, winner: null, overall: null, comparisons};
  }
  if (data.qualityModelCalibrated !== true) {
    return {status: 'uncalibrated', reason: 'quality-model-uncalibrated', winner: null, overall: null, comparisons};
  }
  const winner = winnerFrom(eligible, comparisons);
  return {status: winner ? 'measured-winner' : 'no-clear-winner', winner, overall, comparisons};
}

export function compareQuality(left, right) {
  return compareMeasurements(left, right);
}

export function recommendation(releases, comparisons) {
  if (!Array.isArray(releases) || !releases.length || releases.some(release => typeof release.official !== 'boolean')) {
    return {status: 'incomplete', release: null};
  }
  const officials = releases.filter(release => release.official);
  const eligible = officials.length ? officials : releases;
  if (officials.length === 1) return {status: 'selected-by-policy', release: officials[0]};
  if (eligible.length === 1) return {status: 'single-candidate', release: eligible[0]};
  const release = winnerFrom(eligible, comparisons || []);
  return {status: release ? 'recommended' : 'no-clear-winner', release};
}
