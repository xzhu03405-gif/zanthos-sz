import {observedFollowerReading, validCount} from './metric-quality.js';
import {collectionFloorMs} from './poll-interval.js';
import {isRestricted} from './state.js';
import {pendingActionOf} from './pending-action.js';
import {WEIBO_SERVER_PROFILE_SOURCE} from './weibo-target.js';

// Studio 和超粉团的可选授权单独提示。
const HUMAN_ACTIONS = new Set(['verification', 'signin', 'loginIncomplete', 'restricted']);
// 2026-12-04 用户令：单轮异常、后续已恢复的不判待处理；只豁免"登录态/扫码未完成"这类可自愈项。
// verification/restricted 属人工介入，永不豁免；连续三轮失败（recentOk 全 false）也不豁免。
const SELF_HEAL_ACTIONS = new Set(['signin', 'loginIncomplete']);
// 2026-12-02 SZ：15 分钟对 30s 节奏过激（抖音一轮 20+ 分钟属正常），下限抬到 30 分钟。
const MIN_STALE_MS = 30 * 60 * 1000;
const MAX_STALE_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DISPLAY_STALE_MS = 30 * 60_000;
const PAUSED_COLLECTION_NODES = new Set(['skip', 'none', 'paused']);

function lastRealSuccessAt(account) {
  const lastOk = account.lastOk;
  if (validCount(lastOk?.followers) && Number.isFinite(lastOk.at) && lastOk.at > 0) return lastOk.at;
  const observed=observedFollowerReading(account.latest, {retained: true})?.at;
  if(observed)return observed;
  // 2026-12-06 17:33：有粉丝读数时不能因为缓存标记把整段 freshness 判成“暂无有效读数”。
  if(account.latest&&Number.isFinite(account.latest.ts)&&(Number.isFinite(Number(account.latest.followers))||account.latest.metricQuality?.followers?.known===true))return account.latest.ts;
  return null;
}

function staleAfterMs(account, override) {
  if (override !== undefined) {
    return Number.isSafeInteger(override) && override >= 60_000 && override <= MAX_STALE_MS
      ? override : DEFAULT_DISPLAY_STALE_MS;
  }
  const cadence = Number(account.collectionCadenceMs);
  const base = Number.isFinite(cadence) && cadence > 0 ? cadence : collectionFloorMs(account.platform);
  return Math.min(MAX_STALE_MS, Math.max(MIN_STALE_MS, 3 * base));
}

export function collectionFreshness(accounts, now = Date.now(), thresholdMs) {
  const monitored = accounts.filter(account => account.enabled !== false);
  const scope = monitored.length ? monitored : accounts;
  const readings = scope.map(account => lastRealSuccessAt(account)
    ?? (account.latest?.ok === true ? observedFollowerReading(account.latest)?.at ?? null : null))
    .filter(at => at !== null && at <= now);
  const at = readings.length ? Math.min(...readings) : null;
  const cached = monitored.some(account => account.latest?.stale === true);
  const deadline = monitored.length && at !== null
    ? at + staleAfterMs(monitored[0], thresholdMs ?? DEFAULT_DISPLAY_STALE_MS) : null;
  return {at, cached, deadline};
}

export function collectionFreshnessIsStale({cached, deadline}, now = Date.now()) {
  return cached || deadline !== null && now > deadline;
}

// 2026-12-02 SZ：超时单独成维度（轻提示，不归类为待处理）。
export function accountCollectionDelayed(account, now = Date.now()) { return accountCollectionOverdue(account, now); }

export function accountCollectionOverdue(account, now = Date.now()) {
  if (!account || account.enabled === false) return false;
  const lastAt = lastRealSuccessAt(account);
  return lastAt !== null && now - lastAt > staleAfterMs(account);
}

export function weiboNeedsLocalLogin(account) {
  if (account?.platform !== 'weibo' || account.enabled === false) return false;
  const latest = account.latest;
  if (isRestricted(latest?.status) || ['verification','restricted'].includes(pendingActionOf(latest)?.key)) return false;
  return account.weiboLocalBound !== true || latest?.loginRequired === true
    || ['expired','signed-out','login-incomplete'].includes(latest?.authState?.state);
}

export function weiboUsesPublicReading(account, now=Date.now()) {
  const snapshot=account?.latest;
  const reading=observedFollowerReading(snapshot);
  return account?.platform==='weibo'&&account.enabled!==false&&account.weiboPublicFallback===true
    &&snapshot?.source===WEIBO_SERVER_PROFILE_SOURCE&&snapshot.ok===true&&!!reading&&now-reading.at<=staleAfterMs(account);
}

export function weiboCollectionGap(account, now = Date.now()) {
  if (account?.platform !== 'weibo' || account.enabled === false) return null;
  const lastAt = lastRealSuccessAt(account);
  if (lastAt === null) return '微博尚无成功采集样本';
  if (now - lastAt <= staleAfterMs(account)) return null;
  const minutes = Math.max(1, Math.floor((now - lastAt) / 60_000));
  const elapsed = minutes < 60 ? minutes + ' 分钟' : Math.floor(minutes / 60) + ' 小时';
  return '微博已 ' + elapsed + ' 无成功采集样本';
}

// 总览脉冲条与账号页共用。单次采集失败按上次有效读数的时效判断。
/** A single degraded/unknown collection with a success in the last three observations is transient. */
export function isTransientFailure(account) {
  if (!account || account.enabled === false) return false;
  const s = account.latest;
  if (!s) return false;
  if (isRestricted(s.status) || s.verificationRequired === true || s.memberStatus === 'session-rejected') return false;
  const action = pendingActionOf(s)?.key;
  if (action === 'verification' || action === 'restricted') return false;
  const recentOk = Array.isArray(account.recentOk) ? account.recentOk.slice(-3) : [];
  if (!recentOk.includes(true)) return false;
  return s.ok === false || ['degraded', 'unknown', 'unavailable'].includes(s.status);
}



export function collectionPaused(account) {
  const node = String(account?.collectNode || '').trim().toLowerCase();
  return PAUSED_COLLECTION_NODES.has(node);
}

export function collectionPauseReason(account) {
  if (!collectionPaused(account)) return '';
  const code = String(account?.latest?.errorCode || account?.latest?.code || account?.latest?.diagnosticCode || '').toUpperCase();
  const warn = String(account?.latest?.warn || account?.latest?.error || '');
  if (code === 'HTTP_404' || code === 'YOUTUBE_CHANNEL_UNRESOLVED' || /HTTP\s*404/i.test(warn) || /YOUTUBE_CHANNEL_UNRESOLVED/i.test(warn)) return '等正确频道标识/HTTP 404';
  if (code) return `等处理 ${code}`;
  return '源端已暂停派采';
}

export function accountNeedsAttention(account, now = Date.now()) {
  if (!account || account.enabled === false) return false;
  if (account.verificationWait?.state === 'needs-action') return true;
  if (weiboCollectionGap(account, now)) return true;
  const s = account.latest;
  if(weiboNeedsLocalLogin(account))return false;
  const action = pendingActionOf(s)?.key;
  const waitingForVerification = action === 'verification' && account.verificationWait?.state === 'waiting';
  const recentOk = Array.isArray(account.recentOk) ? account.recentOk.slice(-3) : [];
  const failedNow = s?.ok === false || ['degraded', 'unknown', 'unavailable'].includes(s?.status);
  const selfHealed = failedNow && recentOk.includes(true);
  if (isRestricted(s?.status)) return true;
  if (action === 'verification' && waitingForVerification) return false;
  if (HUMAN_ACTIONS.has(action)) return !(SELF_HEAL_ACTIONS.has(action) && selfHealed);
  // A skip/paused source has deliberately stopped dispatch. Generic 404/failure
  // still appears on the card as "已暂停派采", but it is not a fresh action item.
  if (collectionPaused(account)) return false;
  return failedNow && !selfHealed;
}
