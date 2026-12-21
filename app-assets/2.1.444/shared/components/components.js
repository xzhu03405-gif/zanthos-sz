/**
 * 展示组件 —— 状态徽章、状态详情文本、迷你趋势图（纯渲染，返回 HTML 字符串）。
 */

import { esc, fmtNum } from '../../js/util.js';
import { statusOf, remainDays } from '../../js/state.js';
import { metricQuality, sourceLabel, PRECISION_LABELS, paidUserState, PAID_USER_STATE_LABELS, isPlatformWithoutPaidUsers } from '../../js/metric-quality.js';
import { stalledText } from '../../js/pending-action.js';

export function paidUnavailable(accounts) {
  // 整个范围都不提供该指标时整格替换；措辞与账号级标签保持一致。
  return accounts.length > 0 && accounts.every(a => isPlatformWithoutPaidUsers(a)) ? '平台未提供此指标' : '';
}

/** Public queue notices intentionally omit collector credentials and raw platform errors. */
export function publicCollectionNotice(snapshot) {
  if (snapshot?.ok !== false) return '';
  return {
    'server-awaiting-admin': '服务器采集需要管理员处理，客户数据端无需重新登录。',
    'server-rate-limited': '服务器采集暂时限流，将按计划重试。',
    'server-collection-retry': '服务器暂未取得该账号公开数据，将按计划重试。',
  }[snapshot.publicNoticeCode] || '';
}

export function metricNumber(snapshot, key, account = null) {
  const q = metricQuality(snapshot, key);
  // 付费用户数没有读数时给出原因标签，而不是笼统的「未知」——
  // 「平台没有这个字段」与「要你去重新登录」需要完全不同的处置。
  if (!q.known && key === 'paidUsers') {
    const label = PAID_USER_STATE_LABELS[paidUserState(account, snapshot)];
    if (label) return label;
  }
  if (!q.known) return '未知';
  // 下限不能四舍五入向上，否则会把未达到的数展示成保证下限。
  if (q.precision === 'lower-bound') return `≥ ${snapshot[key].toLocaleString('zh-CN')}`;
  return `${q.precision === 'approximate' ? '约 ' : ''}${fmtNum(snapshot[key])}`;
}
export function aggregateNumber(metric) {
  if (!metric?.total && metric?.notEnabled) return metric.unsupported?'不适用':'未开通';
  if (!metric?.total && metric?.unsupported) return '官方未提供';
  if (metric?.value == null) return '未知';
  if (metric.lowerBound) return metric.approximate || metric.unverified
    ? `参考 ${fmtNum(metric.value)}` : `≥ ${metric.value.toLocaleString('zh-CN')}`;
  return `${metric.approximate ? '约 ' : ''}${fmtNum(metric.value)}`;
}
export function metricDetails(snapshot, key, account = null) {
  // account 可传账号对象（要读 platform/source 判断平台能力），也可传 id 字符串（兼容旧调用）。
  const accountId = typeof account === 'string' ? account : (account?.id || snapshot?.accountId || '');
  const body = metricDetailContent(snapshot, key, typeof account === 'string' ? null : account);
  if (!body) return '';
  // 把原先仅悬停可见的来源说明变为键盘、触摸均可展开的内容。
  const title = body.match(/title="([^"]*)"/)?.[1] || '';
  const summary = body.replace(/^<div[^>]*>/, '').replace(/<\/div>$/, '');
  return `<details class="metric-quality metric-disclosure" data-ui-key="metric:${esc(accountId)}:${key}"><summary>${summary}</summary><p>${title}</p></details>`;
}
function metricDetailContent(snapshot, key, account = null) {
  const q = metricQuality(snapshot, key);
  // 频道会员只在本人账号登录中接入创作者授权后才有读数；未接入时会员列只显示「仅粉丝」，不提供可展开说明。
  if(key==='paidUsers' && snapshot?.memberStatus==='public-only') return '';
  if (!q.known && key==='paidUsers' && snapshot?.memberStatus==='not-enabled') {
    if(snapshot.platform==='bilibili')return '<div class="metric-quality" title="官网确认该账号尚未开通直播间，舰长数不适用">官网确认未开通直播间</div>';
    return '<div class="metric-quality" title="抖音官方返回：创作者未开启会员功能；未将会员人数记为零">官方确认未开通会员</div>';
  }
  // 没有读数时把原因写清楚：是平台不提供，还是要人去登录/验证，还是等下一轮自动重试。
  if (!q.known && key === 'paidUsers') {
    const note = {
      'platform-unsupported': ['平台未提供此指标', `${sourceLabel(snapshot?.source)} 不返回付费用户数，非采集故障`],
      verification: ['待完成安全验证', snapshot?.warn || '官网要求安全验证，请在本人登录中完成验证'],
      signin: account?.platform==='weibo'||snapshot?.platform==='weibo'
        ? ['服务器公开采集需管理员处理', '官网限制公开访问']
        : ['待重新登录', snapshot?.warn || '登录态已失效，请重新登录'],
      unavailable: ['本轮未取得', snapshot?.warn || '本次数据请求未取得所需指标，将自动重试'],
    }[paidUserState(account, snapshot)];
    if (note) return `<div class="metric-quality" title="${esc(note[1])}">${esc(note[0])}</div>`;
  }
  const at = q.updatedAt ? new Date(q.updatedAt).toLocaleString('zh-CN', { hour12: false }) : '无有效更新时间';
  if (q.known && snapshot?.recoveringMetrics?.includes(key)) {
    const needsLogin=snapshot.loginRequired||key==='paidUsers'&&(snapshot.youtubeStudioLoginRequired||snapshot.superFansLoginRequired);
    const recovery=snapshot.authRecovery;
    const pending=recovery?.state==='retry';
    const next=Number.isFinite(recovery?.nextRetryAt)?new Date(recovery.nextRetryAt).toLocaleTimeString('zh-CN',{hour12:false}):null;
    const state=needsLogin?(account?.platform==='weibo'||snapshot?.platform==='weibo'?'服务器公开采集需管理员处理':'待重新登录'):pending?'重检已完成，等待重试':'正在恢复';
    return `<div class="metric-quality recovering" title="${esc(snapshot.warn || '正在自动重新获取此指标')}">上次有效数据 · ${state}<br>成功于 ${esc(at)}${!needsLogin&&pending&&next?'<br>下次重检 '+esc(next):''}</div>`;
  }
  const text = q.known ? `${PRECISION_LABELS[q.precision]} · ${q.stale ? '未更新 / 缓存' : '已更新'}` : '暂无可靠数据';
  const detail = q.known ? `${sourceLabel(q.source)} · ${at} · ${q.precision === 'lower-bound' ? '至少 ' : '读数 '}${snapshot[key].toLocaleString('zh-CN')}${q.precision === 'approximate' ? '（约数）' : q.precision === 'lower-bound' ? '（公开档位，非精确总数）' : ''}` : `${sourceLabel(snapshot?.source)} · ${snapshot?.warn || snapshot?.statusDetail || '此指标尚未取得'}`;
  return `<div class="metric-quality" title="${esc(detail)}">${esc(text)}</div>`;
}

export function statusBadge(key, opts = {}) {
  const s = statusOf(key);
  const label = key === 'health' && opts.snapshot?.healthScope === 'basic' ? '基础正常' : opts.short ? s.short : s.label;
  return `<span class="badge status" style="--sc:${s.color}" title="${esc(opts.snapshot?.statusDetail || s.desc || '')}">${label}</span>`;
}

/**
 * 账号当前状态详情文本。
 * 「需要本人处理」的状态不会自己好，所以额外把「已卡多久」摆出来——否则刚发生和
 * 卡了三天在界面上长得一模一样（实测有过 64.5 小时无人处理）。
 */
export function statusLine(a) {
  const l = a.latest;
  if (!l) return '正在进行首次采集';
  const base = statusLineBase(l, a.platform || l.platform);
  if (l.pendingAction?.since) {
    const held = stalledText(Date.now() - l.pendingAction.since);
    if (held) return `${base} · 已卡 ${held}`;
  }
  return base;
}

function statusLineBase(l, platform) {
  if(platform==='weibo'&&l.status==='unknown'){
    const auth=l.authState?.state;
    if(l.verificationRequired||l.loginRequired||['verification-required','expired','signed-out','login-incomplete','permission-denied'].includes(auth))return '服务器公开采集需管理员处理';
    if(auth==='restricted')return '官网限制公开访问';
  }
  if (l.recoveringMetrics?.length && l.status==='unknown') return (l.loginRequired||l.youtubeStudioLoginRequired||l.superFansLoginRequired)?'当前会话需重新登录，保留上次有效数据':l.authRecovery?.state==='retry'?'后台重检已完成，等待重试，已保留上次有效人数':'正在自动恢复连接，已保留上次有效人数';
  if (l.healthScope === 'basic') {
    if (l.status === 'unknown') return l.statusDetail || '基础检测暂不可用';
    // 正常时只给结论，不把四个检查项逐条念一遍（十张卡都念同样的 27 个字没人会读）；
    // 有异常才逐项说明；全部检查项都未知时如实说未完成，不冒充正常。
    const labels = {profile:'资料',ban:'封禁',mute:'禁言',follow:'关注限制'};
    const known = Object.entries(l.healthChecks || {}).filter(([,v]) => v && v !== 'unknown');
    if (!known.length) return '基础检测未完成';
    const bad = known.filter(([,v]) => v === 'restricted').map(([k]) => labels[k]);
    return bad.length ? `${bad.join(' · ')}异常` : '正常';
  }
  if (l.status === 'unknown' && l.ok) return '处罚状态暂无可靠数据';
  // 整体检测失败（ok=false）的「未知」要给出可操作原因：笼统的「未检测或检测失败」
  // 会把「官网要求安全验证」这类明确原因盖掉，运营者看不出该做什么。
  if (l.status === 'unknown') {
    const auth = l.authState?.state;
    if (l.verificationRequired || auth === 'verification-required') return '官网要求安全验证，请重新登录';
    if (l.loginRequired || l.youtubeStudioLoginRequired || l.superFansLoginRequired || ['expired', 'signed-out', 'login-incomplete', 'permission-denied'].includes(auth)) return '登录态已失效，请重新登录';
    if (auth === 'restricted') return '账号受限，平台拒绝采集';
    if (l.statusDetail) return l.statusDetail;
    if (l.warn) return l.warn;
    return '本次检测失败，将自动重试';
  }
  const s = statusOf(l.status);
  let t = s.desc || s.label;
  if (l.status === 'mute_short' || l.status === 'mute_long') {
    const d = remainDays(l.statusUntil);
    t += d != null ? ` · 约 ${d} 天后解封` : ' · 未填解封时间（按无限期处理）';
  }
  return t;
}

/** 迷你趋势图 */
export function sparkline(values, color = '#3b82f6') {
  const pts = (values || []).filter((v) => v != null && Number.isFinite(Number(v)));
  if (pts.length < 2) return '';
  const max = Math.max(...pts);
  const min = Math.min(...pts);
  const span = max - min || 1;
  const w = 300;
  const h = 40;
  const step = w / (pts.length - 1);
  const y = (v) => h - 3 - ((v - min) / span) * (h - 8);
  const line = pts.map((v, i) => `${(i * step).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `0,${h} ${line} ${w},${h}`;
  const gid = 'g' + color.replace(/[^a-z0-9]/gi, '');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${color}" stop-opacity="0.32" />
        <stop offset="100%" stop-color="${color}" stop-opacity="0" />
      </linearGradient></defs>
      <polygon points="${area}" fill="url(#${gid})" />
      <polyline points="${line}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" />
    </svg>`;
}
