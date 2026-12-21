// 浏览器与服务端共用同一精度规则；兼容没有精度字段的历史快照。
import {paidMetricOf, sumPaidMetrics} from './paid-metric.js';
import {PLATFORM_METRIC_CAPABILITIES} from './platform-capabilities.js';

// 2026-12-10 修复汇总偏差：douyin-server-native-profile 与 toutiao-public-profile 是真实采集来源，
// 但未登记在 EXACT_SOURCES，导致 precision 落 unknown → summarizeMetric 按不可信剔除 →
// 抖音平台小计从 13,335,103 掉到 392,228（丢 12.9M），头条整个平台小计变 None（丢 5.92M）。
const EXACT_SOURCES = new Set(['douyin-server-native-profile', 'toutiao-public-profile', 'bilibili-open-api', 'douyin-public', 'douyin-web-cookie', 'douyin-web-cookie-alt', 'kuaishou-browser', 'kuaishou-live', 'kuaishou-super-fans-h5', 'youtube-studio-members', 'xiaohongshu-public', 'channels-official', 'tiktok-public-profile','facebook-public-profile','instagram-public-profile','zalo-public-oa','weibo-public-profile','weibo-server-profile', 'weibo-visitor-public','vn-render']);
const SOURCES = {
  'bilibili-open-api': 'B站公开接口', 'douyin-web-cookie': '抖音网页接口',
  'douyin-public': '抖音公开资料',
  'douyin-native-ui': '抖音 App 主页', 'kuaishou-native-ui': '快手 App 主页',
  'douyin-web-cookie-alt': '抖音网页接口', 'kuaishou-browser': '快手网页接口', 'kuaishou-super-fans-h5':'快手超粉团官方接口',
  'kuaishou-browser-rounded': '快手网页公开约数', 'youtube-public': 'YouTube公开约数',
  'kuaishou-live': '快手直播站资料', 'kuaishou-live-rounded': '快手直播站公开约数',
  'youtube-studio-members': 'YouTube后台会员总数',
  'xiaohongshu-public': '小红书公开主页', 'xiaohongshu-public-rounded': '小红书公开约数',
  'xiaohongshu-public-lower-bound': '小红书公开下限',
  'tiktok-public-profile':'TikTok公开主页',
  'facebook-public-profile':'Facebook公开主页','instagram-public-profile':'Instagram公开主页','zalo-public-oa':'Zalo OA公开页',
  'toutiao-public-profile':'今日头条公开主页显示值',
  'weibo-public-profile':'微博公开主页',
  // ★ 2026-11-25 05:36 Codex 定口径：访客公开页返回的是平台整数原值
  'vn-render': '越南端真采', 'weibo-visitor-public':'微博访客公开页',
  'weibo-server-profile':'微博服务器授权主页',
  manual: '人工录入', external: '自有数据接口', webhook: '外部推送',
  'webhook-cached': '上次推送缓存', mock: '模拟数据', unavailable: '采集不可用', error: '采集失败',
};
export const PRECISION_LABELS = { exact: '整数读数', approximate: '约数', 'lower-bound': '公开下限', 'display-only': '显示值', reported: '录入值', unknown: '精度未确认', missing: '未知', mock: '模拟值' };
export function validCount(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
export function sourceLabel(source) { if (/^(vn-|peer[-:])/.test(String(source||''))) return '对端回传（越南端）'; return SOURCES[source] || '其他来源'; }
export function metricQuality(snapshot, key, now = Date.now()) {
  const value = snapshot?.[key];
  const known = validCount(value);
  const saved = snapshot?.metricQuality?.[key];
  const source = saved?.source || snapshot?.source || '';
  let precision = 'unknown';
  if (!known) precision = 'missing';
  else if (snapshot?.mocked || source === 'mock') precision = 'mock';
  else if (key === 'followers' && source === 'xiaohongshu-public-lower-bound') precision = 'lower-bound';
  else if (key === 'followers' && ['kuaishou-browser-rounded', 'kuaishou-live-rounded', 'youtube-public', 'xiaohongshu-public-rounded'].includes(source)) precision = 'approximate';
  // ★ 2026-11-25 05:42 收窄范围（Codex 明确：现存 unknown 不批量改）：
  //   只有 weibo-visitor-public 这一来源，把历史 unknown 视作"未判定"，按来源判 exact；
  //   其他来源的 unknown 保持原样，不因这次口径调整被动改判。
  // 2026-12-10 修复：原只有 weibo-visitor-public 一来源可把历史 unknown 改判 exact，
  // 且 saved?.precision 分支排在 EXACT_SOURCES 之前，导致 douyin-server-native-profile /
  // toutiao-public-profile 即使已登记进 EXACT_SOURCES，仍被历史 unknown 判死，
  // 汇总继续剔除（抖音 own 小计偏小、头条整平台 None）。
  // 现泛化为：任何已登记来源，历史 unknown 视为「未判定」，按来源事实重新判定。
  else if ((saved?.precision === 'unknown' || !saved?.precision) && EXACT_SOURCES.has(source)) precision = 'exact';
  else if (saved?.precision === 'unknown' && source === 'weibo-visitor-public') precision = 'exact';
  // 2026-12-06 16:52：vn-render 是越南端真采，历史缓存里的 precision=approximate /
  // cached=true 不能覆盖来源事实，否则 EXACT_SOURCES / 90 分钟窗口都失效。
  else if (source === 'vn-render') precision = 'exact';
  else if (saved?.precision && Object.hasOwn(PRECISION_LABELS, saved.precision) && saved.precision !== 'missing') precision = saved.precision;
  else if (EXACT_SOURCES.has(source)) precision = 'exact';
  else if (source === 'manual') precision = 'reported';
  const cached = source === 'vn-render' ? false : (saved?.cached === true || snapshot?.stale === true || snapshot?.source === 'webhook-cached');
  // 旧缓存记录没有原采集时间时不把本次轮询时间冒充更新时间。
  const updatedAt = known ? (saved && Object.hasOwn(saved, 'updatedAt') ? saved.updatedAt : (cached ? null : snapshot?.ts ?? null)) : null;
  // ★ 2026-12-06 16:51：越南端代采节拍是 30 分钟/轮，用 30 分钟阈值会把**刚采完 48 分钟的数据**
  //   一律标成「未更新/缓存」，用户看到就以为没采到（今晚被这条误伤多次）。
  //   代采来源单独放宽到 90 分钟：两轮都丢了才算 stale。
  // ★ 2026-12-06 17:18（VN 回 Q4：tiktok 是 5 分钟采集/批传，三平台是每小时 :12）
  //   代采来源按平台分开：tiktok 30 分钟（6 倍粒度），其余代采 90 分钟（容一轮丢失）。
  const isTiktok = String(snapshot?.platform || saved?.platform || '') === 'tiktok';
  const staleWindow = source === 'vn-render' ? (isTiktok ? 30 * 60000 : 90 * 60000) : 30 * 60000;
  const stale = known && (cached || !updatedAt || now - updatedAt > staleWindow);
  return { known, precision, source, updatedAt, stale };
}

export function observedFollowerReading(snapshot, {retained = false} = {}) {
  const quality = metricQuality(snapshot, 'followers');
  if (!quality.known || snapshot?.mocked || ['mock', 'reported', 'lower-bound', 'display-only'].includes(quality.precision)
    || ['', 'manual', 'mock', 'error', 'unavailable', 'webhook-cached'].includes(quality.source)) return null;
  const carried = Array.isArray(snapshot.recoveringMetrics) && snapshot.recoveringMetrics.includes('followers');
  const cached = carried || snapshot.stale === true || snapshot.source === 'webhook-cached'
    || snapshot.metricQuality?.followers?.cached === true;
  if (cached && !(retained && carried)) return null;
  const at = carried ? snapshot.metricQuality?.followers?.updatedAt : quality.updatedAt;
  return Number.isFinite(at) && at > 0 ? {followers: snapshot.followers, at} : null;
}
export function comparableMetrics(first, last, key) {
  if (key === 'paidUsers' && (first?.platform && last?.platform && first.platform !== last.platform
    || (first?.paidMetric || last?.paidMetric) && paidMetricOf(first)?.metric_key !== paidMetricOf(last)?.metric_key)) return false;
  if (key === 'paidUsers' && (first?.platform === 'kuaishou' || last?.platform === 'kuaishou') && first?.paidLabel !== last?.paidLabel) return false;
  const a = metricQuality(first, key), b = metricQuality(last, key);
  // 时间窗口内的历史样本自然会超过30分钟；仅拒绝缓存副本，不拒绝正常历史。
  const family = source => source.replace(/-alt$/, '');
  return a.known && b.known && a.precision === 'exact' && b.precision === 'exact'
    && !first?.metricQuality?.[key]?.cached && !last?.metricQuality?.[key]?.cached
    && !first?.stale && !last?.stale && first?.source !== 'webhook-cached' && last?.source !== 'webhook-cached'
    && family(a.source) === family(b.source);
}
export function metricDelta(first, last, key) {
  return comparableMetrics(first, last, key) ? last[key] - first[key] : null;
}
// 只绘制最近一段连续且同口径的读数，不跨过缺失、缓存或精度变化连线。
export function comparableSeries(history, key = 'followers') {
  const rows = history || [], last = rows.at(-1);
  if (!last || !comparableMetrics(last, last, key)) return [];
  let start = rows.length - 1;
  while (start > 0 && comparableMetrics(rows[start - 1], rows[start], key)) start--;
  return rows.slice(start).map(row => row[key]);
}
/** 平台侧就不提供该指标的平台——平台能力事实，与账号无关。 */
// ★ 2026-11-27 15:57 修正：小红书官方接口不返回付费用户数（无该指标），
//   原集合漏了 xiaohongshu，导致 paidUserState 掉进 auth-required 分支，
//   卡面写『需创作者后台授权』——等于引导运营者去开通一个不存在的权限。
export const PAID_USERS_PLATFORMS_WITHOUT_METRIC = new Set(Object.entries(PLATFORM_METRIC_CAPABILITIES).filter(([,cap])=>cap.paidUsers==='unsupported').map(([platform])=>platform));
/** 该账号的付费用户数是否受限平台能力；人工录入、自有接口的数据不来自平台，不受此限。 */
export function isPlatformWithoutPaidUsers(account) {
  if (!PAID_USERS_PLATFORMS_WITHOUT_METRIC.has(account?.platform)) return false;
  if(account.platform==='xiaohongshu')return true;
  return !account?.source || account.source === 'auto';
}
/**
 * 付费用户数为何没有读数：区分「平台没有这个指标」「个人没开通」「我们没拿到」。
 * 平台不提供的能力与登录无关；已知读数及人工/外部接口例外保持原口径。
 */
export function paidUserState(account, snapshot) {
  if((account?.platform||snapshot?.platform)==='xiaohongshu')return 'platform-unsupported';
  if (metricQuality(snapshot, 'paidUsers').known) return 'available';
  if (isPlatformWithoutPaidUsers(account)) return 'platform-unsupported';
  // 2026-12-02 SZ（D2）：读取会话失效是「需本人重新给该账号登录」，与「未开通」不同。
  if (snapshot?.memberStatus === 'session-rejected') return 'session-rejected';
  // 2026-12-02 SZ（R48）：公开资料明确没有会员 = 确定事实，不是「取不到」。
  if (snapshot?.memberStatus === 'not-subscribed') return 'not-subscribed';
  if (snapshot?.memberStatus === 'not-enabled') return 'not-enabled';
  if (snapshot?.memberStatus === 'public-only') return 'public-only';
  if ((account?.platform || snapshot?.platform)==='xiaohongshu' && (!account?.source || account.source==='auto') && snapshot?.memberStatus==='auth-required') return 'auth-required';
  const auth = snapshot?.authState?.state;
  if (snapshot?.verificationRequired || auth === 'verification-required') return 'verification';
  if (snapshot?.loginRequired || ['expired', 'signed-out', 'login-incomplete', 'permission-denied'].includes(auth)) return 'signin';
  return 'unavailable';
}
/**
 * 卡面短标签：直接回答运营者「要不要我动手」。
 * 「待验证」与「未取得」在卡面统一显示「暂无」——两者对读者的处置都是「现在没有」，
 * 具体原因留在展开项里区分，不占用卡面。
 */
export const PAID_USER_STATE_LABELS = {
  'not-enabled': '未开通', 'public-only': '仅粉丝', 'platform-unsupported': '官方未提供',
  'auth-required': '需本人登录', 'session-rejected': '会话失效', 'not-subscribed': '未开通',
  verification: '暂无', signin: '待登录', unavailable: '暂无',
};
/** 未取到读数时按内部状态分项计数；展示时再经标签合并同类（见 coverageText）。 */
export const PAID_USER_MISSING_STATES = ['verification', 'signin', 'unavailable', 'public-only', 'auth-required', 'platform-unsupported', 'not-enabled'];
export function summarizeMetric(accounts, key, now = Date.now()) {
  // 2026-12-06 14:15 接手方：越南端代采账号 enabled=false，但有 latest.peerBacked
  // 的有效对端读数；平台小计/总览要把它算进来，否则卡有数、汇总为 0。
  const enabled = accounts.filter(a => a.enabled !== false || a.latest?.peerBacked);
  const paid = key === 'paidUsers';
  // XHS has no paid metric, including in old numeric projections. Real zero
  // remains a reading for platforms that actually offer the metric.
  const entries = enabled.filter(a=>!paid||a.platform!=='xiaohongshu').map(a => ({ value: a.latest?.[key], quality: metricQuality(a.latest, key, now),
    ...(paid?{platform:a.platform,metric:paidMetricOf(a.latest,a.platform)}:{}) })).filter(x => x.quality.known);
  // 没取到读数时按原因分项，避免把「要人去登录」「要去验证」和「等重试」混成一个「未知」。
  const missingAccounts = paid ? enabled.filter(a => a.platform==='xiaohongshu'||!validCount(a.latest?.[key])) : [];
  const missingBy = Object.fromEntries(PAID_USER_MISSING_STATES.map(s => [s, missingAccounts.filter(a => paidUserState(a, a.latest) === s).length]));
  const paidTotal = paid ? sumPaidMetrics(entries, {allowMixed:true}) : null;
  const counted = paid ? entries : entries.filter(x => !['unknown', 'missing'].includes(x.quality.precision));
  const unknownPrecision = paid ? 0 : entries.length - counted.length;
  const value = paid ? paidTotal.value : counted.length ? counted.reduce((sum, x) => sum + x.value, 0) : null;
  return { value,
    available: entries.length, total: enabled.length, missing: enabled.length - entries.length,
    unknownPrecision,
    ...(paid?{metricKey:key,missingBy,separated:paidTotal.separated,composition:paidTotal.composition,
      exactValue:paidTotal.exactValue,overflow:paidTotal.overflow,invalidCount:paidTotal.invalidCount,
      ...(missingBy['platform-unsupported']?{unsupported:missingBy['platform-unsupported']}:{}),
      ...(missingBy['not-enabled']?{notEnabled:missingBy['not-enabled']}:{}),}:{}),
    approximate: entries.filter(x => x.quality.precision === 'approximate').length,
    displayOnly: entries.filter(x => x.quality.precision === 'display-only').length,
    lowerBound: entries.filter(x => x.quality.precision === 'lower-bound').length,
    unverified: entries.filter(x => !['exact', 'approximate', 'lower-bound'].includes(x.quality.precision)).length,
    stale: entries.filter(x => x.quality.stale).length };
}
export function summarizePaidChanges(accounts) {
  const entries = accounts.filter(a => a.platform!=='xiaohongshu'&&Number.isSafeInteger(a.dayPaidDelta))
    .map(a => ({value:a.dayPaidDelta,metric:paidMetricOf(a.latest,a.platform)})).filter(a=>a.metric);
  const {value} = sumPaidMetrics(entries);
  return {value,count:value===null?0:entries.length};
}
export function coverageText(metric) {
  const inactive=[metric?.unsupported?`平台未提供 ${metric.unsupported} 个`:'',metric?.notEnabled?`${metric.notEnabled} 个账号未开通会员`:''].filter(Boolean).join(' · ');
  if (!metric?.total) return inactive||'暂无启用账号';
  // 按对外标签合并同类状态（「待验证」与「未取得」都是「暂无」，不能各列一遍）。
  const byLabel=new Map();
  for(const [state,n] of Object.entries(metric.missingBy||{})){if(!n||['platform-unsupported','not-enabled'].includes(state))continue;const label=PAID_USER_STATE_LABELS[state];if(label)byLabel.set(label,(byLabel.get(label)||0)+n);}
  const reasons=[...byLabel].map(([label,n])=>`${n} 个${label}`).join(' · ');
  // 兜底：分项若未覆盖全部缺失（例如后续新增状态），仍保留一个「未知」计数，不让账号凭空消失。
  const covered=Object.values(metric.missingBy||{}).reduce((sum,n)=>sum+n,0);
  const leftover=Math.max(0,(metric.missing||0)-covered);
  const exactText=metric.invalidCount===0&&typeof metric.exactValue==='string'&&/^\d+$/.test(metric.exactValue)?metric.exactValue:null;
  const knownTotal=metric.metricKey==='paidUsers'&&metric.available>0?(validCount(metric.value)?metric.value.toLocaleString('zh-CN'):exactText):null;
  const qualifier=metric.lowerBound?(metric.approximate||metric.unverified?'参考 ':'≥ '):(metric.approximate?'约 ':'');
  return `已知 ${metric.available}/${metric.total} 个账号${knownTotal!==null?`合计 ${qualifier}${knownTotal}`:''}${reasons?` · ${reasons}`:''}${leftover?` · ${leftover} 个未知`:''}${metric.unsupported?` · 平台未提供 ${metric.unsupported} 个`:''}${metric.notEnabled?` · ${metric.notEnabled} 个账号未开通会员`:''}${metric.approximate ? ' · 含约数' : ''}${metric.lowerBound ? ' · 含公开下限' : ''}${metric.lowerBound && (metric.approximate || metric.unverified) ? ' · 仅供参考' : ''}${metric.unverified ? ' · 含录入或未核实值' : ''}${metric.stale ? ` · ${metric.stale} 个未更新` : ''}${metric.separated ? ' · 含不同口径，展开查看构成' : ''}`;
}

