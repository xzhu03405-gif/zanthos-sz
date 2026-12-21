// Paid counts retain their source field. Overview totals may combine known
// readings while preserving composition; changes retain comparison rules by default.
const fields = Object.freeze({
  'douyin-member-panel': {
    platform: 'douyin', path: 'data.author_header_info.member_record_num', period: 'unknown',
  },
  'bilibili-guard-top-list': {
    platform: 'bilibili', path: 'data.info.num', period: 'unknown',
  },
  'bilibili-guard-rank': {
    platform: 'bilibili', path: 'data.info.num', period: 'unknown',
  },
  // 2026-12-04 DSH：快手超粉团此前没有 route，paidUsers 永远落 legacy.*.unknown。
  // 响应路径来自 kuaishou-super-fans.js: body.data.achievementInfo.superFansCount。
  'kuaishou-super-fans': {
    platform: 'kuaishou', path: 'data.achievementInfo.superFansCount', period: 'unknown',
  },
});

const count = value => Number.isSafeInteger(value) && value >= 0;
const token = value => typeof value === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(value) ? value : 'unknown';

export function paidFieldReading(route, value) {
  if (!Object.hasOwn(fields, route) || !count(value)) return null;
  const {platform, path, period} = fields[route];
  return {
    metric_key: `${platform}.${route}.${path}.${period}`,
    period,
    unit: 'people',
    price_source: 'not-applicable',
    route,
    response_fragment: {path, value},
  };
}

export function verifiedPaidField(platform, value, reading) {
  if (!reading || !Object.hasOwn(fields, reading.route) || fields[reading.route].platform !== platform) return null;
  const expected = paidFieldReading(reading.route, value);
  return expected && reading.response_fragment?.path === expected.response_fragment.path
    && reading.response_fragment?.value === value ? expected : null;
}

export function paidMetricOf(snapshot, platform = snapshot?.platform) {
  if (!count(snapshot?.paidUsers)) return null;
  const source = snapshot.metricQuality?.paidUsers?.source || snapshot.source;
  return verifiedPaidField(platform, snapshot.paidUsers, snapshot.paidMetric) || {
    metric_key: `legacy.${token(platform)}.${token(source)}.unknown`,
    period: 'unknown',
    unit: 'people',
    price_source: 'not-applicable',
  };
}

// Callers supply observed counts or signed deltas; missing readings must be
// filtered upstream rather than replaced with zero. Mixed overview totals opt in.
export function sumPaidMetrics(entries, {allowMixed = false} = {}) {
  const empty = {value:null, exactValue:null, separated:false, composition:[], invalidCount:0, overflow:false};
  if (!Array.isArray(entries)) return {...empty, invalidCount:1};
  if (!entries.length) return empty;
  const first = entries[0]?.metric;
  const separated = entries.length > 1 && (!first || first.period === 'unknown'
    || entries.some(entry => entry?.metric?.metric_key !== first.metric_key
      || entry?.metric?.period !== first.period || entry?.metric?.unit !== first.unit));
  const dimension = value => typeof value === 'string' && value.length ? value : 'unknown';
  const limit = BigInt(Number.MAX_SAFE_INTEGER);
  const withinRange = value => value >= -limit && value <= limit;
  const groups = new Map();
  let total = 0n, invalidCount = 0;
  for (const entry of entries) {
    // Negative safe integers are valid daily changes, never unknown counts.
    if (!Number.isSafeInteger(entry?.value)) { invalidCount++; continue; }
    const metric = entry.metric;
    const metric_key = dimension(metric?.metric_key);
    const legacyPlatform = /^legacy\.([a-z][a-z0-9-]{0,63})\./.exec(metric_key)?.[1];
    const platform = token(entry.platform ?? metric?.platform ?? fields[metric?.route]?.platform ?? legacyPlatform);
    const period = dimension(metric?.period), unit = dimension(metric?.unit);
    const key = JSON.stringify([platform, metric_key, period, unit]);
    let group = groups.get(key);
    if (!group) {
      group = {platform, metric_key, period, unit, count:0, total:0n};
      groups.set(key, group);
    }
    group.count++;
    group.total += BigInt(entry.value);
    total += BigInt(entry.value);
  }
  const overflow = !withinRange(total);
  const composition = [...groups.values()].map(({total:groupTotal, ...group}) => ({
    ...group, value:withinRange(groupTotal) ? Number(groupTotal) : null,
    exactValue:groupTotal.toString(), overflow:!withinRange(groupTotal),
  }));
  const blocked = invalidCount > 0 || separated && !allowMixed;
  return {
    value:blocked || overflow ? null : Number(total),
    exactValue:blocked ? null : total.toString(),
    separated, composition, invalidCount, overflow,
  };
}
