/**
 * 展示组件 —— 状态徽章、状态详情文本、迷你趋势图（纯渲染，返回 HTML 字符串）。
 */

import { esc, fmtNum } from './util.js';
import { statusOf, remainDays, platOf } from './state.js';
import { metricQuality, sourceLabel, PRECISION_LABELS, paidUserState, PAID_USER_STATE_LABELS, isPlatformWithoutPaidUsers, coverageText, validCount } from './metric-quality.js';
import { stalledText } from './pending-action.js';

export function paidUnavailable(accounts) {
  // 整个范围都不提供该指标时整格替换；措辞与账号级标签保持一致。
  return accounts.length > 0 && accounts.every(a => isPlatformWithoutPaidUsers(a)) ? '官方未提供此指标' : '';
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

// 2026-10-25 03:0x 用户口径：「其他登录也可以与被检测账号不同，且不显示到待处理，
// 仅在无法取得的信息后面加（如需取得此信息请重新登陆被监测账号）」。
// 这里只做「字段级」补注：取不到就补一句怎么才能取到，而不是把账号升级成待处理项。
export const MISSING_INFO_HINT = '（如需取得此信息请重新登录被监测账号）';
export function missingInfoHint(snapshot, key, account = null) {
  const q = metricQuality(snapshot, key);
  if (q.known) return '';
  // ★ 2026-11-25 05:38 修 SZ-56：付费数缺失时原来一律提示"请重新登录被监测账号"，
  //   但"账号没开通会员""平台不提供该字段"跟登录毫无关系——用户照着去重登是白折腾。
  //   这两类改为直接给出状态标签，只有"待登录/暂无"这类才提示可重登。
  if (key === 'paidUsers') {
    const state = account ? paidUserState(account, snapshot) : snapshot?.platform==='xiaohongshu' ? paidUserState({platform:'xiaohongshu'},snapshot) : null;
    if (state === 'auth-required') {
      return '<p class="hint metric-missing-hint">需该账号本人登录创作者后台（会员接口只返回登录账号自己的数据）；普通扫码与后台授权都不能代替。</p>';
    }
    if (state === 'not-subscribed') {
      return '<p class="hint metric-missing-hint">该账号未开通会员（公开资料确认），无需登录，也不是采集失败。</p>';
    }
    if (state === 'session-rejected') {
      // 2026-12-08 SZ 用户令：禁止再让用户在界面上登录。
      // 会员数属"需授权采集"，未开通就不提示重新登录，只说明现状。
      return '<p class="hint metric-missing-hint">会员数需授权采集，当前未开通（不影响粉丝数采集）</p>';
    }
    if (state === 'public-only' && snapshot?.platform==='xiaohongshu') {
      return '<p class="hint metric-missing-hint">当前仅采集粉丝，付费采集未启用。</p>';
    }
    if (state === 'not-enabled' || state === 'platform-unsupported') {
      return `<p class="hint metric-missing-hint">${PAID_USER_STATE_LABELS[state]}（与登录状态无关，无需重新登录）</p>`;
    }
    if (snapshot?.platform === 'douyin') {
      // 会员数缺失只影响该可选指标，不应把粉丝数/整号判失败。
      return '<p class="hint metric-missing-hint">会员数暂不可用（需重新登录被监测账号）</p>';
    }
  }
  return `<p class="hint metric-missing-hint">${MISSING_INFO_HINT}</p>`;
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
  return `${q.precision === 'approximate' ? '约 ' : q.precision === 'display-only' ? '显示值 ' : ''}${fmtNum(snapshot[key])}`;
}
export function aggregateNumber(metric) {
  if (metric?.separated) return '按口径分列';
  if (!metric?.total && metric?.notEnabled) return metric.unsupported?'不适用':'未开通';
  if (!metric?.total && metric?.unsupported) return '官方未提供';
  if (metric?.value == null) return '未知';
  const excluded = metric.unknownPrecision ? `（不含 ${metric.unknownPrecision} 个精度未标注）` : '';
  const displayOnly = metric.displayOnly ? `（含 ${metric.displayOnly} 个显示值，非精确数）` : '';
  const note = excluded + displayOnly;
  if (metric.lowerBound) return metric.approximate || metric.unverified
    ? `参考 ${fmtNum(metric.value)}${note}` : `≥ ${metric.value.toLocaleString('zh-CN')}${note}`;
  return `${metric.approximate ? '约 ' : ''}${fmtNum(metric.value)}${note}`;
}

export function paidCountDisplay(display, {known, separated = false}) {
  if (known) return {value: `<span class="paid-value">${esc(display)}</span>`, note: ''};
  const label = separated ? '无单一合计值，按口径分列，不可合计' : `无付费人数读数，${display}`;
  return {
    value: `<span role="img" aria-label="${esc(label)}">—</span>`,
    note: `<span class="paid-value-note" aria-hidden="true">${esc(display)}</span>`,
  };
}

// Used only by overview and group aggregates. Account-level metric rendering
// keeps its original rules; mixed aggregate provenance stays visible here.
export function paidAggregateDisplay(metric, {empty = null, disclosure = true, uiKey = 'paid-summary'} = {}) {
  const exactText=metric?.invalidCount===0&&typeof metric.exactValue==='string'&&/^\d+$/.test(metric.exactValue)?metric.exactValue:null;
  const known=metric?.available>0&&(validCount(metric.value)||exactText!==null);
  const qualifier=metric?.lowerBound?(metric.approximate||metric.unverified?'参考 ':'≥ '):(metric?.approximate?'约 ':'');
  const display=known?(validCount(metric.value)?aggregateNumber({...metric,separated:false}):qualifier+exactText)
    : empty??aggregateNumber({...metric,separated:false});
  const paid=paidCountDisplay(display,{known});
  const coverage=coverageText(metric);
  const composition=Array.isArray(metric?.composition)?metric.composition:[];
  const compositionItems=composition.map(item=>{
    const platform=platOf(item.platform)?.label||item.platform||'未注明平台';
    const metricKeyText=String(item.metric_key||'');
    const legacySource=/^legacy\.[a-z0-9-]+\.([a-z0-9-]+)\./.exec(metricKeyText)?.[1]||'unknown';
    const basis=/douyin-member-panel/.test(metricKeyText)?'会员面板人数'
      :/bilibili-guard-/.test(metricKeyText)?'大航海人数'
      :/kuaishou-super-fans/.test(metricKeyText)?'超粉团人数'
      :metricKeyText.startsWith('legacy.')?`历史读数（来源 ${legacySource}，口径待核对）`:'付费读数';
    const metricKey=typeof item.metric_key==='string'?item.metric_key:'未注明';
    const period=item.period==='unknown'?'未明确（unknown）':item.period||'未注明';
    const unit=typeof item.unit==='string'&&item.unit?item.unit:'未注明';
    const unitLabel=unit==='people'?'人（people）':unit;
    const accountCount=Number.isSafeInteger(item.count)&&item.count>=0?`${item.count} 个账号`:'账号数未确认';
    const value=typeof item.exactValue==='string'&&/^\d+$/.test(item.exactValue)?item.exactValue
      :validCount(item.value)?item.value.toLocaleString('zh-CN'):'未取得';
    return `<li>${esc(platform)} · ${esc(basis)}（口径：${esc(metricKey)}；统计周期：${esc(period)}；单位：${esc(unitLabel)}）：${accountCount}，合计 ${esc(value)}${item.unit==='people'?' 人':''}</li>`;
  });
  const reasonLabels={'platform-unsupported':'平台未提供','not-enabled':'未开通会员',verification:'待完成安全验证',
    signin:'待登录',unavailable:'本轮未取得','public-only':'仅取得公开粉丝','auth-required':'需后台授权'};
  const reasons=Object.entries(metric?.missingBy||{}).filter(([,count])=>Number.isSafeInteger(count)&&count>0)
    .map(([state,count])=>`<li>${esc(reasonLabels[state]||'原因尚未明确')} ${count} 个</li>`);
  const covered=Object.values(metric?.missingBy||{}).filter(Number.isSafeInteger).reduce((total,count)=>total+count,0);
  const leftover=Math.max(0,(metric?.missing||0)-covered);
  if(leftover)reasons.push(`<li>原因尚未明确 ${leftover} 个</li>`);
  const details=disclosure&&metric?.total>0?`<details class="metric-quality metric-disclosure paid-aggregate-detail" data-ui-key="${esc(uiKey)}">
    <summary>查看口径构成与未取得原因</summary>
    <p>覆盖分母含全部启用账号；平台未提供、未开通或本轮未取得均不填零。${metric.separated?'不同口径的已知读数相加，不代表同口径人数；':'已知读数相加，'}账号人数未去重。</p>
    ${compositionItems.length?`<ul>${compositionItems.join('')}</ul>`:'<p>尚无可计入的付费读数。</p>'}
    ${reasons.length?`<p>未计入数字的账号：</p><ul>${reasons.join('')}</ul>`:''}
    ${metric.invalidCount?`<p>${esc(metric.invalidCount)} 项读数无法计入合计。</p>`:''}
  </details>`:'';
  const value=known?`<span class="paid-value paid-aggregate-value" style="overflow-wrap:anywhere">${esc(display)}</span>`:paid.value;
  return {value,detail:paid.note+`<span class="paid-coverage">${esc(coverage)}</span>`+details};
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
      'platform-unsupported': ['官方未提供此指标', `${sourceLabel(snapshot?.source)} 不返回付费用户数，非采集故障`],
      'auth-required': ['需创作者后台授权', '该指标需要目标本人后台授权；基础登录只用于读取目标公开资料'],
      verification: ['待完成安全验证', snapshot?.warn || '官网要求安全验证，请在本人登录中完成验证'],
      signin: ['待重新登录', snapshot?.warn || '登录态已失效，请重新登录'],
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
    const state=needsLogin?'待重新登录':pending?'重检已完成，等待重试':'正在恢复';
    return `<div class="metric-quality recovering" title="${esc(snapshot.warn || '正在自动重新获取此指标')}">上次有效数据 · ${state}<br>成功于 ${esc(at)}${!needsLogin&&pending&&next?'<br>下次重检 '+esc(next):''}</div>`;
  }
  const text = q.known ? `${PRECISION_LABELS[q.precision]} · ${q.stale ? '未更新 / 缓存' : '已更新'}` : '暂无可靠数据';
  const detail = q.known ? `${sourceLabel(q.source)} · ${at} · ${q.precision === 'lower-bound' ? '至少 ' : '读数 '}${snapshot[key].toLocaleString('zh-CN')}${q.precision === 'approximate' ? '（约数）' : q.precision === 'lower-bound' ? '（公开档位，非精确总数）' : ''}` : `${sourceLabel(snapshot?.source)} · ${snapshot?.warn || snapshot?.statusDetail || '此指标尚未取得'}`;
  return `<div class="metric-quality" title="${esc(detail)}">${esc(text)}</div>`;
}

export function statusBadge(key, opts = {}) {
  const s = statusOf(key);
  let label = key === 'health' && opts.snapshot?.healthScope === 'basic' ? '基础正常' : opts.short ? s.short : s.label;
  if (key === 'health' && opts.snapshot?.peerState === 'stale') label = '对端停发';
  else if (key === 'health' && opts.snapshot?.peerState === 'waiting') label = '等待对端';
  else if (key === 'health' && opts.snapshot?.peerBacked) label = '正常 · 对端回传' + (opts.snapshot.peerLocalFailed ? '（本机未采）' : '');
  const semantic=key==='health'?'health':['mute_short','mute_long','no_follow','banned'].includes(key)?'restricted':['unknown','pending','checking'].includes(key)?'pending':'warning';
  return `<span class="badge status" data-status="${esc(key)}" data-semantic="${semantic}" style="--sc:${s.color}" title="${esc(opts.snapshot?.statusDetail || s.desc || '')}">${label}</span>`;
}

/**
 * 账号当前状态详情文本。
 * 「需要本人处理」的状态不会自己好，所以额外把「已卡多久」摆出来——否则刚发生和
 * 卡了三天在界面上长得一模一样（实测有过 64.5 小时无人处理）。
 */
export function statusLine(a) {
  const l = a.latest;
  if (!l) return '正在进行首次采集';
  if (l.peerState === 'stale') {
    const at = l.peerObservedAt ? new Date(l.peerObservedAt).toLocaleString('zh-CN', { hour12: false }) : '时间未知';
    return `对端停发 · 最后回传 ${at}`;
  }
  if (l.peerState === 'waiting') return '等待对端首次回传';
  if (l.peerBacked) {
    const at = l.peerObservedAt ? new Date(l.peerObservedAt).toLocaleString('zh-CN', { hour12: false }) : '时间未知';
    return `对端回传 · ${at}${l.peerLocalFailed ? ' · 本机采集失败' : ''}`;
  }
  const base = statusLineBase(l);
  if (l.pendingAction?.since) {
    const held = stalledText(Date.now() - l.pendingAction.since);
    if (held) return `${base} · 已卡 ${held}`;
  }
  return base;
}

const accountDiagnosticMessages=Object.freeze({
  DOUYIN_HANDLE_UNRESOLVED:'该抖音号未能识别，请核对抖音号后重试',
  DOUYIN_LOGIN_REQUIRED:'需要登录抖音并完成本人验证',
  YOUTUBE_CHANNEL_UNRESOLVED:'该 YouTube 频道未能识别，请核对 @频道名、频道 ID 或频道链接',
  XHS_LOGIN_REQUIRED:'需要登录小红书后再刷新',
  XHS_TARGET_UNRESOLVED:'该小红书号未能识别，请核对号码后重试',
});

function statusLineBase(l) {
  const diagnosticMessage=accountDiagnosticMessages[l.code||l.diagnosticCode];
  if(diagnosticMessage) return diagnosticMessage;
  if (l.recoveringMetrics?.length && l.status==='unknown') return (l.loginRequired||l.youtubeStudioLoginRequired||l.superFansLoginRequired)?'当前会话需重新登录，保留上次有效数据':l.authRecovery?.state==='retry'?'后台重检已完成，等待重试，已保留上次有效人数':'正在自动恢复连接，已保留上次有效人数';
  if (l.healthScope === 'basic') {
    if (l.status === 'unknown') return l.statusDetail || '基础检测暂不可用';
    // 正常时只给结论，不把四个检查项逐条念一遍（十张卡都念同样的 27 个字没人会读）；
    // 有异常才逐项说明；全部检查项都未知时如实说未完成，不冒充正常。
    const labels = {profile:'资料',ban:'封禁',mute:'禁言',follow:'关注限制'};
    const known = Object.entries(l.healthChecks || {}).filter(([,v]) => v && v !== 'unknown');
    if (!known.length) {
      const hasMetric=Number.isFinite(Number(l.followers))||Number.isFinite(Number(l.paidUsers))||l.metricQuality?.followers?.known===true;
      return hasMetric?'基础正常':'基础检测未完成';
    }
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
