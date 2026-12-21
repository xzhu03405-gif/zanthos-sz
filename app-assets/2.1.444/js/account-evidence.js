import {validCount} from './metric-quality.js';

const EXCLUDED_SAMPLES = new Set(['manual', 'webhook', 'webhook-cached', 'mock']);
const INVALID_FOLLOWER_SOURCES = new Set(['unavailable', 'error', 'xiaohongshu-public-lower-bound']);
const ROLLING_COLLECTION_WINDOW_MS = 24 * 60 * 60 * 1000;

function usableTimestamp(value, now) {
  const stamp = typeof value === 'number' ? value : Date.parse(value || '');
  return Number.isFinite(stamp) && stamp > 0 && stamp <= now ? stamp : null;
}

// Saved server metadata is availability evidence, not proof of a live grant.
export function platformCredentialEvidence({shared,now}){
  if(shared?.hasCookie===true)return {source:'server',state:'saved',checkedAt:usableTimestamp(shared.updatedAt,now)};
  return {source:'server',state:'missing',checkedAt:null};
}

export function collectionAttempt(account, now) {
  const sample = account.latest;
  if (!usableTimestamp(sample?.ts, now) || sample.mocked || sample.collectionDeferred === true
    || EXCLUDED_SAMPLES.has(sample.source)) return null;
  return sample;
}

function collectionFailureCode(sample) {
  const diagnostic = sample?.failureDiagnostic;
  return [sample?.statusDetail, sample?.errorCode, sample?.diagnosticCode, sample?.code, diagnostic?.evidence?.diagnosticCode,
    diagnostic?.diagnosticCode, diagnostic?.platformCode]
    .find(value => typeof value === 'string' && value !== 'COLLECTION_FAILED'
      && /^[A-Z][A-Z0-9_]{2,63}$/.test(value)) || null;
}

export function inspectCollectionEvidence(account, now) {
  const sample = collectionAttempt(account, now);
  const required = ['followers'];
  const missing = required.filter(metric => !validCount(sample?.[metric])
    || sample.metricQuality?.[metric]?.cached === true || sample.recoveringMetrics?.includes(metric)
    || !sample.source || INVALID_FOLLOWER_SOURCES.has(sample.source));
  const coverage = 1 - missing.length / required.length;
  const report = {ts: sample?.ts ?? null, coverage, required, missing};
  if (!sample) return {...report, state: 'no-sample', code: null};
  if (sample.ok !== true) {
    return {...report, state: 'collection-failed', code: collectionFailureCode(sample) || 'COLLECTION_FAILED'};
  }
  if (coverage < 1) return {...report, state: 'invalid-data', code: 'REQUIRED_FIELDS_MISSING'};
  if (sample.stale === true) return {...report, state: 'invalid-data', code: 'COLLECTION_DATA_STALE'};
  return {...report, state: 'normal', code: null};
}

export function summarizeCollectionWindow(history, now = Date.now()) {
  const seen = new Set();
  let successful = 0;
  for (const sample of history) {
    if (typeof sample?.ok !== 'boolean') continue;
    const outcome = inspectCollectionEvidence({latest: sample}, now);
    const stamp = usableTimestamp(outcome.ts, now);
    if (stamp === null || stamp < now - ROLLING_COLLECTION_WINDOW_MS) continue;
    const identity = sample.clientCollectionResultId || JSON.stringify([sample.ts, sample.source]);
    if (seen.has(identity)) continue;
    seen.add(identity);
    if (outcome.state === 'normal') successful++;
  }
  return {attempts: seen.size, successful};
}
