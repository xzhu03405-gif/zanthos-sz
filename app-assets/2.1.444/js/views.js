import {preferenceControls,isMobileClient,t} from './ui-preferences.js';
/**
 * 视图渲染 —— 各标签页（总览 / 采集连接 / 账号 / 视频文案 / 设置）的 HTML 生成。
 * 这些函数只读状态、返回 HTML 字符串，不做事件绑定（绑定在 bindings.js）。
 */

import { esc, fmtNum, fmtDelta, fmtAgo, fmtTime } from './util.js';
import { S, platOf, statusOf, isRestricted } from './state.js';
import { statusBadge, statusLine, sparkline, metricNumber, aggregateNumber, paidCountDisplay, paidAggregateDisplay, metricDetails, publicCollectionNotice, missingInfoHint } from './components.js';
import { metricQuality, coverageText, sourceLabel, comparableSeries, validCount, isPlatformWithoutPaidUsers, paidUserState, summarizeMetric } from './metric-quality.js';
import {paidMetricOf} from './paid-metric.js';
import {videoEfficiencyView,trafficButton} from './traffic.js';
import { groupDirectory, groupMetrics } from './groups.js';
import {intervalSeconds, intervalLabel, collectionFloorLabel} from './poll-interval.js';
import * as accountAttention from './account-attention.js';
import {serverConnectionView} from './server-connections.js';
import {customerSettingsView} from './customer-settings.js';
import {availabilityAvailable,availabilityInline,availabilityNotice,availabilityReason,availabilityState,availabilityText} from './availability.js';
import {WEIBO_SERVER_PROFILE_SOURCE} from './weibo-target.js';

const {accountNeedsAttention,accountCollectionOverdue,collectionFreshness,collectionFreshnessIsStale,collectionPaused,collectionPauseReason}=accountAttention;

function collectionFreshnessLine(accounts, now = Date.now()) {
  if (!accounts.length) return '';
  const freshness = collectionFreshness(accounts, now, S.boot?.settings?.collectionStaleAfterMs);
  const {at,cached,deadline} = freshness;
  const stale = collectionFreshnessIsStale(freshness,now);
  const dataTime = at === null ? '暂无有效读数'
    : `数据截至 <time datetime="${new Date(at).toISOString()}">${fmtTime(at,false)}</time>`;
  return `<p class="hint" data-collection-freshness data-cached="${cached}" data-deadline="${deadline ?? ''}"${stale?' data-stale':''}>
    ${dataTime} <span class="badge" data-stale-label${stale?'':' hidden'}>陈旧</span></p>`;
}

export function refreshCollectionFreshness(now = Date.now(), root = document) {
  for (const line of root.querySelectorAll('[data-collection-freshness]')) {
    const deadline = line.dataset.deadline ? Number(line.dataset.deadline) : null;
    const stale = collectionFreshnessIsStale({cached:line.dataset.cached==='true',deadline},now);
    line.toggleAttribute('data-stale',stale);
    line.querySelector('[data-stale-label]').hidden = !stale;
  }
}

function verificationWaitLine(account, showAccount = false) {
  const wait = account.verificationWait;
  if (account.enabled === false || !wait || !['waiting','needs-action'].includes(wait.state)) return '';
  const actionable = wait.state === 'needs-action';
  const label = actionable ? '需你操作' : '待验';
  const subject = showAccount ? `${esc(account.name || account.platform)} · ` : '';
  const action='';
  const description = actionable ? '服务器正在等待平台验证' : '等待平台验证结果';
  return `<p class="status-line" data-verification-wait="${wait.state}">
    <strong>${subject}${label}</strong> · ${description}${action}</p>`;
}

const weiboLimit='<p class="hint" data-weibo-limit>微博公开数据由服务器采集。当前微博采集通道未提供付费人数。</p>';
const followersReloginNote='平台暂未返回精确读数，等待服务器取得新的有效数据';

function paidMetricTile(account, snapshot, label, benchmark=false) {
  if (account.platform === 'weibo' && isPlatformWithoutPaidUsers(account)) return '';
  const metric = paidMetricOf(snapshot, account.platform);
  const period = metric?.period === 'unknown' ? '<div class="s" data-paid-period>统计周期待确认</div>' : '';
  const {value,note} = paidCountDisplay(metricNumber(snapshot,'paidUsers',account), {known:metricQuality(snapshot,'paidUsers').known});
  return `<div class="metric" data-paid-count${benchmark?' data-benchmark-members':''}>
    <div class="k">${esc(label)}</div>
    <div class="v">${value}</div>
    ${note}
    ${(account.platform==='weibo' || ['not-enabled','public-only','platform-unsupported'].includes(paidUserState(account,snapshot)))?'':missingInfoHint(snapshot,'paidUsers')}
    ${metricDetails(snapshot,'paidUsers',account)}${period}
    <div class="s">24小时 ${fmtDelta(account.dayPaidDelta) || '—'}</div>
  </div>`;
}

function weiboMonitoringNotice(account){
  if(account?.platform!=='weibo')return null;
  return account.enabled===false?{label:'未启用监测',reason:'此账号未启用服务器采集。'}:null;
}

/* -------------------------- 平台登录态 -------------------------- */

export function viewSelf(){return serverConnectionView();}
export function viewSelfDisabled(platform=null){return serverConnectionView(platform);}

export function viewCopywriting() {
  return `<div class="page-heading"><div><p class="eyebrow">开发中</p><h2>视频文案自动化</h2><p class="desc">将依据已授权的账号、作品和直播数据，生成适配不同平台的视频选题、标题与发布文案。</p></div></div>
    <section class="section" data-copywriting-placeholder>
      <div class="acc-top"><div><h3>功能正在建设</h3><p class="hint">当前仅预留入口，不会自动生成、改写或发布任何内容。</p></div><span class="badge">尚未开放</span></div>
      <div class="creator-pick-metrics"><span>选题建议<strong>待开放</strong></span><span>标题与正文<strong>待开放</strong></span><span>多平台改写<strong>待开放</strong></span></div>
      <p class="desc">正式开放前将补齐人工确认、版本留痕和发布前预览，避免未经确认直接对外发布。</p>
    </section>`;
}

/* ---------------------------- 总览 ---------------------------- */

function overviewPulse() {
  const all = (S.boot?.accounts || []).filter(a => a.enabled !== false && a.role !== 'benchmark');
  const needsLogin = all.filter(a => {const l=a.latest||{};return !['checking','unavailable','permission-denied','restricted'].includes(l.authState?.state)&&(l.loginRequired||l.verificationRequired||l.youtubeStudioLoginRequired||l.superFansLoginRequired||a.platform==='xiaohongshu'&&metricQuality(l,'followers').precision==='lower-bound');});
  const stale = all.filter(a=>{const q=metricQuality(a.latest,'followers');return !q.known||q.stale;});
  // ★ 2026-11-25 05:22（WORK-QUEUE C3）：原来只说"N 个账号粉丝数据待更新"，不点名、不给原因、不给动作，
  //   用户只能反复点"重新采集"。这里点名 + 给原因 + 给出口：停采窗口内明确告知会自动恢复。
  const staleNames = stale.slice(0, 3).map(a => `${platOf(a.platform).label}·${a.name || a.uid || ''}`).join('、');
  const xhsWindowNow = new Date().getHours() < 7 && stale.some(a => a.platform === 'xiaohongshu');
  const freshness = !all.length ? '暂无启用的监测账号'
    : stale.length ? `${stale.length} 个账号粉丝数据待更新：${staleNames}${stale.length > 3 ? ' 等' : ''}`
      + (xhsWindowNow ? '（小红书 00:00–07:00 平台停采，07:00 后自动恢复，无需操作）' : '（可点账号卡片重试，仍失败会显示失败原因）')
    : '已启用账号的粉丝数据在最近 30 分钟内更新';
  const queue=S.boot.scheduler?.queue;
  const names=[...new Set(needsLogin.map(a=>platOf(a.platform).label))].join('、');
  const attention=all.filter(a=>accountNeedsAttention(a));
  const paused=all.filter(a=>collectionPaused(a));
  const pausedNames=paused.slice(0,3).map(a=>`${platOf(a.platform).label}·${a.name || a.uid || ''}`).join('、');
  const pausedReasons=[...new Set(paused.map(a=>collectionPauseReason(a)).filter(Boolean))].join('；');
  // 2026-10-25 K3（研判 §2.1 流量焦虑）：用户反复点"重新采集"的根因是"不确定系统有没有在替我看"。
  // 这里显式给出"最近一次成功采集"的时间，让"没动静"等于"刚看过、没事"，而不是"我不知道"。
  const lastOkAt=all.reduce((m,a)=>{const v=Number(a.lastOk?.at)||0;return v>m?v:m;},0);
  const lastOkText=lastOkAt?`最近一次成功采集 ${fmtTime(lastOkAt,false)}`:'';
  const schedulerText=availabilityAvailable(S.boot,'scheduler')?(queue?.active?`正在采集 ${queue.active} 个 · 排队 ${queue.queued||0} 个`:'后台按设定间隔检查'):availabilityInline(S.boot,'scheduler','调度状态',{permission:true});
  return `<section class="overview-pulse" aria-label="数据与采集提示"><div><strong>${attention.length?`${attention.length} 个账号需要处理`:paused.length?`${paused.length} 个账号已暂停派采`:'暂无异常账号'}</strong><p class="hint">${attention.length?'下方账号有具体原因，请按提示处理。':paused.length?'源端已暂停派采，无需重复操作。':freshness}${paused.length?` 已暂停派采（${esc(pausedReasons||'源端暂停')}）：${esc(pausedNames)}${paused.length>3?' 等':''}；请在源端修正频道标识或解除暂停后重试。`:''}${lastOkText?` · ${lastOkText}`:''}</p>${needsLogin.length&&isMobileClient?'<p class="hint">服务器采集权限尚待核验，当前客户端不发起平台登录。</p>':''}</div><div class="actions">${attention.length?'<button class="btn ghost" data-review-attention>查看待处理</button>':''}${needsLogin.length&&!isMobileClient?'<button class="btn primary" data-open-accounts>查看服务器采集状态</button>':''}</div><div class="pulse-meta"><span>${schedulerText}</span></div></section>`;
}

function collectionRegistrationNotice() {
  const {ownerMismatch,identityMissing,identityMismatch}=S.boot?.collectionRegistration||{};
  const present=count=>Number.isSafeInteger(count)&&count>0;
  if(![ownerMismatch,identityMissing,identityMismatch].some(present))return '';
  return `<aside class="collection-registration-notice" role="status">
    ${present(ownerMismatch)?`<p>${ownerMismatch} 个客户端采集账号需要核对工作站归属。</p>`:''}
    ${present(identityMissing)?`<p>${identityMissing} 个客户端采集账号缺少目标身份，请核对监测账号。</p>`:''}
    ${present(identityMismatch)?`<p>${identityMismatch} 个客户端采集账号的身份与监测目标不符，请重新核对绑定。</p>`:''}
  </aside>`;
}

export function viewOverview() {
  const group = (S.boot.groups || []).find(g => g.id === S.groupId);
  if (group) return viewGroup(group);
  const sum = S.boot.summary || {};
  // 总览是自有账号的盘面：对标账号是别人的经营结果，混进来会污染健康/受限口径与总量。
  const ownAccounts = (S.boot?.accounts || []).filter((a) => a.role !== 'benchmark');
  const noActive=!ownAccounts.some(a=>a.enabled!==false);
  const totalNumber=data=>noActive?(ownAccounts.length?'已暂停':'未关联账号'):aggregateNumber(data);
  // Recompute this UI tile from the same account scope; an already-running
  // server may still have the previous summary module in memory.
  const paidCoverage=summarizeMetric(ownAccounts,'paidUsers');
  const paid=paidAggregateDisplay(paidCoverage,{empty:totalNumber({...paidCoverage,separated:false}),uiKey:'overview:paid-summary'});
  const c = sum.statusCounts || {};
  // 2026-12-04 DSH：健康卡必须回答「本轮采集是否成功」，不能用 snapshot.status
  // （那是账号健康/封禁状态，且是粘性的：上一轮 health + 本轮 ok=0 仍算 health）。
  // 采集失败同理：不能只数 status=unknown，ok=0 才是本轮失败。
  const isTransient = a => accountAttention.isTransientFailure?.(a) === true;
  const collectOk = ownAccounts.filter(a => isTransient(a)
    || (a.latest?.ok === true && a.latest?.status === 'health')).length;
  const collectFailed = ownAccounts.filter(a => !isTransient(a)
    && (a.latest?.ok === false || ['degraded', 'unknown', 'unavailable'].includes(a.latest?.status))).length;
  const cards = [
    { k: '总粉丝（已知合计）', v: totalNumber(sum.followerCoverage), d: `${coverageText(sum.followerCoverage)}<br>24小时 ${fmtDelta(sum.dayFollowerDelta) || '—'} · 参与涨跌统计 ${sum.dayFollowerCoverage || 0}/${sum.accountCount || 0} 个账号` },
    { k: '付费用户（已知合计）', v: paid.value, d: paid.detail },
    {
      k: '健康账号',
      v: `${collectOk}<span class="unit">/${ownAccounts.length}</span>`,
      d: [collectFailed?`${collectFailed} 个采集失败`:'',sum.weiboLoginPending?`${sum.weiboLoginPending} 个微博账号待登录`:''].filter(Boolean).join(' · ')||'本轮采集均成功',
    },
    {
      k: '受限账号',
      v: `${sum.restricted || 0}`,
      d: sum.restricted
        ? `短禁言 ${c.mute_short || 0} · 长禁言 ${c.mute_long || 0} · 禁关注 ${c.no_follow || 0} · 封号 ${c.banned || 0}`
        : '暂无已知受限信号',
    },
  ];

  const groupCount=availabilityAvailable(S.boot,'groups')?`${S.boot.groups?.length||0} 个 IP`:availabilityInline(S.boot,'groups','群组');
  return `
    <div class="page-heading"><div><h2>运营总览</h2><p class="desc">${groupCount} · ${ownAccounts.length} 个账号 · ${new Set(ownAccounts.map(a=>a.platform)).size} 个平台${sum.benchmarkCount?` · 对标 ${sum.benchmarkCount} 个（不计入总量）`:''}</p></div></div>
    ${collectionRegistrationNotice()}
    <div class="summary">${cards
      .map(
        (x) => `<div class="stat">
          <div class="k">${x.k}</div>
          <div class="v">${x.v}</div>
          <div class="d">${x.d}</div>
        </div>`,
      )
      .join('')}</div>
    ${overviewPulse()}
    ${groupDirectory()}
    <div class="overview-account-entry"><div><strong>账号明细与采集操作</strong><span>${ownAccounts.length ? `${ownAccounts.length} 个运营中账号` : '尚未添加运营中账号'}</span></div><button class="btn ghost" data-open-accounts>${ownAccounts.length?'打开监测账号':'添加第一个账号'}</button></div>
  `;
}

function mirrorOriginLabel(account) {
  const origin = String(account?.originNode || '').trim().toLowerCase();
  return origin === 'vn' ? 'VN' : origin === 'shenzhen' ? 'SZ' : (origin ? origin.toUpperCase() : '—');
}
function mirrorBadge(account) {
  if (account?.mirror !== true) return '';
  return `<span class="badge" data-mirror-badge title="${esc(t('只读镜像，只能由来源节点修改'))}">${esc(t('只读镜像'))} · ${esc(mirrorOriginLabel(account))}</span>`;
}
function ownerMissingBadge(account) {
  if (account?.ownerMissing !== true) return '';
  const hint = account.ownerEmail || account.ownerName || '';
  return `<span class="badge" data-owner-missing-badge title="${esc(t('来源节点未找到本地归属用户'))}">${esc(t('归属待确认'))}${hint ? ` · ${esc(hint)}` : ''}</span>`;
}

export function accountCard(a, {manage=false}={}) {
  const p = platOf(a.platform);
  const mirror = a.mirror === true;
  const l = a.latest || {};
  const transient = accountAttention.isTransientFailure?.(a) === true;
  const displayStatus = transient ? 'health' : l.status;
  const st = statusOf(displayStatus);
  const hist = (S.histMap[a.id] || []).slice(-120);
  const series = comparableSeries(hist);
  const restricted = isRestricted(l.status);
  const weibo=a.platform==='weibo';
  const loginNotice=weiboMonitoringNotice(a);
  const weiboGap=accountAttention.weiboCollectionGap(a);
  // 2026-12-02 SZ：超时单独标注（黄），并在卡片写明上次成功/阈值。
  const delayed=accountAttention.accountCollectionDelayed(a);
  const paused=collectionPaused(a);
  const pausedReason=paused?collectionPauseReason(a):'';

  const group=(S.boot.groups||[]).find(item=>item.id===a.groupId);
  const groupLabel=availabilityAvailable(S.boot,'groups')?(group?.name||t('未分组')):'群组尚未读取';
  const recentVideos=videoEfficiencyView(a.recentVideos,{key:a.id});
  const followerPrecision=metricQuality(l,'followers').precision;
  const approximateFollowers=['approximate','lower-bound'].includes(followerPrecision);
  const reloginForFollowers=a.followersReloginRequired===true;
  const followerValue=reloginForFollowers&&!approximateFollowers?'—':metricNumber(l,'followers');
  const actionClass=action=>'mini-btn'+(action==='refresh'?' primary':'');
  const ownerAction=!mirror&&manage&&a.platform==='douyin'&&a.enabled!==false&&a.collectMembers!==false&&!a.customerScoped&&!a.customerAuthorization&&!a.customerAuthorizationRevoked&&!a.serverCollector
    ?'<button class="mini-btn" data-act="douyin-verify-target" data-id="'+esc(a.id)+'">验证该目标本人</button>':'';
  const manageActions=manage&&!mirror?'<button class="mini-btn" data-act="edit" data-id="'+esc(a.id)+'">编辑</button><button class="mini-btn danger" data-act="del" data-id="'+esc(a.id)+'">删除</button>':'';
  return `<div class="acc-card ${a.enabled ? '' : 'off'}${a.ownerMissing ? ' tactical-owner-missing' : ''}" data-account-id="${esc(a.id)}" data-account-platform="${esc(a.platform)}" data-account-role="${esc(a.role||'own')}" style="--plat-color:${restricted ? st.color : p.color}">
    <div class="acc-top">
      <div class="acc-name" translate="no">${esc(a.name || a.uid || t('未命名'))}</div>
      ${loginNotice?`<span class="badge" data-weibo-monitoring>${loginNotice.label}</span>`:statusBadge(displayStatus, {snapshot:l})}
      ${paused?`<span class="badge" data-collection-paused title="源端已暂停派采，本节点不再重复尝试">已暂停派采</span>`:''}
      ${mirrorBadge(a)}
      ${ownerMissingBadge(a)}
      ${delayed?'<span class="badge" data-collection-delayed title="采集节奏延迟，系统会自动重试">采集超时</span>':''}
    </div>
    ${manage?`<div class="account-context">${esc(p.label)} · <span translate="no">${esc(a.uid||'—')}</span> · <span translate="no" data-availability-key="groups" data-availability-state="${esc(availabilityState(S.boot,'groups'))}">${esc(groupLabel)}</span></div>`:''}
    ${weibo?weiboLimit:''}
    ${collectionFreshnessLine([a])}
    ${verificationWaitLine(a)}
    ${weiboGap?'<p class="status-line" data-weibo-sample-gap>'+esc(weiboGap)+'</p>':''}
    ${paused?`<p class="status-line" data-collection-paused-note>已暂停派采（${esc(pausedReason)}）；请在源端修正频道标识或解除暂停后重试。</p>`:''}
    ${delayed?'<p class="status-line" data-collection-delayed-note>采集节奏已延迟（系统会自动重试，不需要人工处理）</p>':''}
    ${a.collectionRetry?.state==='circuit-open'?(a.weiboPublicFallbackDue===true
      ?'<p class="status-line" data-collection-retry="circuit-open">自动公开兜底已暂停。可手动刷新公开数据。</p>'
      :'<p class="status-line" data-collection-retry="circuit-open">自动采集已暂停。可手动刷新服务器数据。</p>')
      :a.collectionRetry?.state==='degraded'?'<p class="status-line" data-collection-retry="degraded">连续采集失败，已延长重试间隔。</p>'
      :l.collectionRouteState==='retired'?'<p class="status-line" data-collection-retry="retired">登录采集路径已暂停，公开数据仍按当前来源显示。</p>':''}
    ${loginNotice
      ? `<div class="status-line" style="--sc:${st.color}">${loginNotice.reason}</div>`
      : (!transient && (!manage||displayStatus!=='health'||l.statusSource==='manual')?`<div class="status-line" style="--sc:${st.color}">
      ${esc(statusLine(a))}${l.statusSource === 'manual' ? ' · 人工标注' : ''}
    </div>`:'')}
    <div class="acc-metrics">
      <div class="metric">
        <div class="k">${a.platform === 'youtube' ? '订阅数' : '粉丝数'}</div>
        <div class="v">${followerValue}</div>
        ${reloginForFollowers?`<div class="s" role="note" aria-label="${followersReloginNote}" data-followers-relogin-note
          style="color:var(--text-dim);line-height:1.45">
          <span aria-hidden="true">${followersReloginNote}</span></div>`:''}
        ${weibo||reloginForFollowers?'':missingInfoHint(l, 'followers')}
        ${metricDetails(l, 'followers', a.id)}
        <div class="s">${approximateFollowers ? '约数或下限不计算精确增减' : `24小时 ${fmtDelta(a.dayFollowerDelta) || '—'}`}</div>
      </div>
      ${paidMetricTile(a,l,p.paidLabel)}
    </div>
    ${manage&&recentVideos?`<details class="compact-help account-video-details" data-ui-key="recent-videos:${esc(a.id)}"><summary>最近作品与互动数据</summary>${recentVideos}</details>`:recentVideos}
    ${sparkline(series, restricted ? st.color : p.color)}
    <div class="acc-foot">
      <span>采集 ${fmtAgo(l.ts)}${S.workspace?.role==='admin'?` · ${esc(sourceLabel(l.source || a.latestSource || a.lastSource || ''))}`:''}${a.lastOk && Number.isFinite(a.lastOk.at) ? ` · 上次成功 ${fmtAgo(a.lastOk.at)}` : ''}${!loginNotice&&accountCollectionOverdue(a) ? ' · 已超采集时限' : ''}</span>
      <span class="actions">
        ${trafficButton('account',a.id)}${mirror?'':`<button class="${actionClass('refresh')}" data-act="refresh" data-id="${a.id}">${manage?'采集':'刷新'}</button>`}${ownerAction}${manageActions}
      </span>
    </div>
    ${manage&&(a.tags||[]).length?`<p class="hint account-tags">${t('分类')} <span translate="no">${a.tags.map(esc).join('、')}</span></p>`:''}
    ${(l.warn && !_warnIsDismissed(a.id)) ? `<details class="acc-warn" data-ui-key="warning:${esc(a.id)}"><summary>查看原因</summary><p>${esc(l.warn)}</p><p class="acc-warn-dismiss"><button type="button" class="btn-mini" data-dismiss-warn="${esc(a.id)}">不再显示这个提醒</button></p></details>` : ''}
  </div>`;
}


/* ★ 2026-12-04 22:36 SZ（用户令）：「查看原因和处理方法」展开后加「不再显示」按钮。
   用户原话：「这个展开之后加个不再显示的按钮，选中不再显示这个提醒」
   设计：按 data-ui-key（warning:<accountId>）持久化到 localStorage；
         dismiss 后该账号的 warn 折叠块不再渲染；账号恢复正常后键值保留但不影响。 */
const WARN_DISMISS_KEY = 'zanthos.warnDismissed.v1';
function _warnDismissedSet(){
  try{ return new Set(JSON.parse(localStorage.getItem(WARN_DISMISS_KEY)||'[]')); }catch(_){ return new Set(); }
}
function _warnIsDismissed(accountId){
  return _warnDismissedSet().has(String(accountId||''));
}
function _warnDismiss(accountId){
  try{
    const s = _warnDismissedSet();
    s.add(String(accountId||''));
    localStorage.setItem(WARN_DISMISS_KEY, JSON.stringify([...s]));
    return true;
  }catch(_){ return false; }
}

/* ---------------------------- 对标账号池 ---------------------------- */

/**
 * 对标账号独立成池：只读取平台公开数据、按固定低频采集、不产生状态与涨跌告警、
 * 统一归入系统保留的「对标群组」，不出现在总览与「监测账号」的任何列表里。
 */
export function viewBenchmarks() {
  // 2026-12-06 16:27：VN 回传的 youtube/instagram/facebook/tiktok 官方号为
  // role=official、enabled=false；原过滤只收 role=benchmark，导致四平台
  // 数据已在 bootstrap 里却在对标页完全不渲染。official 同属对标池，一并显示。
  const list = (S.boot?.accounts || []).filter((a) => a.role === 'benchmark' || a.role === 'official');
  const group = S.boot?.benchmarkGroup || {name:'对标群组'};
  const cards = list.map((a) => {
    const pl = platOf(a.platform);
    const l = a.latest || {};
    const tags = a.tags || [];
    const mirror = a.mirror === true;
    const weibo=a.platform==='weibo',loginNotice=weiboMonitoringNotice(a);
    return `<div class="acc-card benchmark-card ${a.enabled ? '' : 'off'}${a.ownerMissing ? ' tactical-owner-missing' : ''}" data-account-id="${esc(a.id)}" data-account-platform="${esc(a.platform)}" data-account-role="benchmark" data-benchmark-card="1" style="--plat-color:${pl.color}">
      <div class="acc-top">
        <div class="acc-name" translate="no">${esc(a.name || a.uid || t('未命名'))}</div>
        ${loginNotice?`<span class="badge" data-weibo-monitoring>${loginNotice.label}</span>`:''}
        <span class="badge benchmark-badge" data-benchmark-badge>对标</span>
        ${mirrorBadge(a)}
        ${ownerMissingBadge(a)}
      </div>
      ${weibo?weiboLimit:''}
      ${collectionFreshnessLine([a])}
      <div class="acc-metrics">
        <div class="metric">
          <div class="k">${a.platform === 'youtube' ? t('订阅数') : t('粉丝数')}</div>
          <div class="v">${metricNumber(l, 'followers')}</div>
          ${weibo?'':missingInfoHint(l, 'followers')}
          ${metricDetails(l, 'followers', a.id)}
        </div>
        ${paidMetricTile(a,l,t(pl.paidLabel || '付费用户'),true)}
      </div>
      ${videoEfficiencyView(a.recentVideos, {key: a.id}) || `<p class="hint" data-benchmark-videos-empty>${t(a.videoCollection?.status==='unavailable'?'最近一次采集没取到新作品，当前显示已保存的数据（系统会自动重试）':a.videoCollection?.status==='authorization-required'?'该平台作品明细需要对应账号的创作者授权':'暂无已采集的最近作品，成功取数后自动显示')}</p>`}
      ${a.recentVideos?.length && a.videoCollection?.status==='unavailable'
  ? `<p class="hint" data-benchmark-videos-stale>${t('最近一次采集没取到新作品，当前显示已保存的数据（系统会自动重试）')}</p>` : ''}
      ${tags.length ? `<p class="hint">${t('分类')} <span translate="no">${tags.map(esc).join('、')}</span></p>` : ''}
      <div class="acc-foot">
        <span>${esc(pl.label)} · ${esc(a.uid || '—')} · ${fmtAgo(l.ts)}</span>
        <span class="actions">
          ${trafficButton('account',a.id)}
          ${mirror?'':`<button class="mini-btn primary" data-act="refresh" data-id="${a.id}">${t('采集')}</button>`}
          ${mirror?'':`<button class="mini-btn" data-act="edit" data-id="${a.id}">${t('编辑')}</button>`}
          ${mirror?'':`<button class="mini-btn danger" data-act="del" data-id="${a.id}">${t('删除')}</button>`}
        </span>
      </div>
      ${a.collectionWait?.state==='queued'?`<p class="hint" role="status" data-collection-wait="${esc(a.collectionWait.code)}">${t('排队中，等待抖音采集轮次。')}</p>`:''}
      ${l.warn || publicCollectionNotice(l) ? `<p class="hint" data-benchmark-collection-notice>${esc(t(l.warn || publicCollectionNotice(l)))}</p>` : ''}
    </div>`;
  }).join('');
  return `
    <div class="page-heading"><div><h2>${t('对标账号')}</h2><p class="desc">${t('查看粉丝、最近作品与可取得的会员数据；按低频更新，不计入运营中账号和 IP 总量。')}</p></div><button class="btn primary" id="btnAddBenchmark">+ ${t('添加对标账号')}</button></div>
    <div style="height:12px"></div>
    <section class="section benchmark-group-panel" data-benchmark-group>
      <div class="ip-heading"><div><p class="ip-eyebrow">${t('系统专用 IP 群组')}</p><h3>${t(group.name)}</h3><p class="desc">${t('只归纳对标账号，不显示在总 IP 视图，也不计入运营数据。')}</p></div><span class="badge">${list.length} ${t('个账号')}</span></div>
      <div class="account-management-grid benchmark-grid">${cards || `<div class="empty">${t('还没有对标账号，点上面的按钮添加')}</div>`}</div>
    </section>
  `;
}

/* ---------------------------- 账号页 ---------------------------- */

export function viewAccounts() {
  // 对标账号已独立成池（见 viewBenchmarks），这里只放运营中账号。
  const own=(S.boot?.accounts||[]).filter(a=>a.role!=='benchmark');
  const filtered=own.filter(a=>{
    if(S.filter==='all')return true;
    if(S.filter==='attention')return accountNeedsAttention(a);
    const status=a.latest?.status||'unknown';
    return S.filter==='health'?status==='health':isRestricted(status);
  });
  const statusCounts={
    all: own.length,
    attention: own.filter(accountNeedsAttention).length,
    health: own.filter(a => (a.latest?.status || 'unknown') === 'health').length,
    restricted: own.filter(a => isRestricted(a.latest?.status || 'unknown')).length,
  };
  const filterChips=[['all','全部'],['attention','待处理'],['health','健康'],['restricted','受限']]
    .map(([key,label])=>`<button class="chip ${S.filter===key?'on':''}" data-filter="${key}" aria-pressed="${S.filter===key}">${label}<span translate="no"> (${statusCounts[key]})</span></button>`).join('');
  const rows=filtered.map(a=>accountCard(a,{manage:true})).join('');

  const notes = (S.boot.platforms || [])
    .map((p) => `<div class="note-item"><b style="color:${p.color}">${esc(p.label)}</b>：${esc(p.docs || '')}</div>`)
    .join('');

  return `
    <div class="page-heading"><div><h2>账号状态</h2><p class="desc">账号明细、采集、登录与归属统一在此管理。</p></div><button class="btn primary" id="btnAdd">+ 添加账号</button></div>
    ${groupDirectory(true)}
    ${collectionRegistrationNotice()}
    <div class="account-list-heading"><h3>运营中账号</h3><div class="chip-row" id="accountFilters">${filterChips}</div></div>
    <div class="account-management-grid">${rows || `<div class="empty">${own.length?'当前筛选没有匹配账号<br><button class="btn ghost" data-filter="all">显示全部账号</button>':'还没有账号，点上面的按钮添加'}</div>`}</div>
    <details class="section compact-help" data-ui-key="account-source-help" style="margin-top:14px">
      <summary>各平台账号状态数据来源</summary>
      <div class="desc">${notes}</div>
      <div class="desc" style="margin-top:8px">
        短期与长期禁言以 <b>30 天</b> 为分界；填了解封日期后系统会自动判定并在到期后自动转为短期/到期。
      </div>
    </details>
  `;
}

function viewGroup(group) {
  const accounts = (S.boot?.accounts||[]).filter(a => a.groupId === group.id);
  const filtered = accounts.filter(a => S.groupFilter === 'health' ? (accountAttention.isTransientFailure?.(a) || a.latest?.status === 'health') : S.groupFilter === 'restricted' ? isRestricted(a.latest?.status) : true);
  return `<div class="ip-heading"><button class="btn ghost" id="btnGroupBack">← 返回监测主页</button></div>
    <section class="section ip-hero"><div class="ip-heading"><div><p class="ip-eyebrow">全平台 IP 专属监测</p><h2 translate="no">${esc(group.name)}</h2></div>${trafficButton('group',group.id)}</div>${groupMetrics(accounts)}</section>
    <div class="chip-row">${[['all','全部账号'],['health','健康'],['restricted','受限']].map(([key,label]) => `<button class="chip ${S.groupFilter === key ? 'on' : ''}" data-group-filter="${key}">${label}</button>`).join('')}</div>
    ${(S.boot.platforms || []).map(p => {
      const list = filtered.filter(a => a.platform === p.key);
      if (!list.length) return '';
      return `<section class="plat-block" data-group-platform="${esc(p.key)}"><div class="plat-head"><i class="plat-dot" style="background:${p.color}"></i>${esc(p.label)}<span class="meta">${list.length} 个账号</span></div>${list.map(accountCard).join('')}</section>`;
    }).join('') || `<div class="empty">${accounts.length ? '没有符合条件的账号' : '这个 IP 暂无账号，请到「监测账号」页添加或关联旗下账号'}</div>`}`;
}

/* ---------------------------- 设置页 ---------------------------- */

export function viewSettings() {
  const st = S.boot.settings || {};
  const n = st.notify || {};
  const known=key=>availabilityAvailable(S.boot,key);
  const unavailable=(key,label)=>availabilityNotice(S.boot,key,label,{permission:true});
  const settingsKnown=known('settings'),schedulerKnown=known('scheduler'),runtimeKnown=known('runtime'),statsKnown=known('stats');
  const interval=settingsKnown?intervalSeconds(st):null;
  const integration=S.boot.integrations||{},connector=integration.connector||{},delivery=integration.counts||{};
  const analytics=S.boot.analytics||{},analyticsCounts=analytics.counts||{};
  const matomo=S.boot.matomo||{};
  const customerOps=S.boot.customerOps||{},espo=customerOps.espocrm||{},chatwoot=customerOps.chatwoot||{};
  const strapi=S.boot.strapi||{};
  let connectionOrigin='';
  try { const url=new URL(location.origin);if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password)connectionOrigin=url.origin; } catch {}
  const sessionKind=document.documentElement.dataset.sessionKind,sessionRole=document.documentElement.dataset.sessionRole;
  const usersReason=sessionRole==='admin'?'':'需管理员权限';
  const accountReason=sessionKind==='user'?'':'使用网页账号登录后可修改密码';
  const eventLabels={
    'account.created':'添加账号','account.updated':'修改账号','account.deleted':'删除账号','account.collection.failed':'采集失败','account.collection.recovered':'采集恢复',
    'account.health.changed':'账号健康变化','alert.created':'产生风险提示','content.project.created':'建立内容项目',
    'content.project.updated':'修改内容项目','content.research.requested':'开始选题研究','content.plan.requested':'开始生成方案','content.plan.exported':'导出拍摄方案','content.plan.published':'发布内容方案',
    'user.created':'添加用户','user.updated':'修改用户','user.password.reset':'重置用户密码',
  };

  return `
    ${preferenceControls()}
    ${customerSettingsView()}
    <div class="section" data-settings-module="local-data">
      <h3>本机数据</h3>
      ${unavailable('storage','数据目录')}
      <div class="desc">账号资料、登录信息和历史数据保存在这台电脑。备份或换机时请使用完整备份，不要只复制单个文件。</div>
      <details class="technical-details"><summary>查看数据文件说明</summary>
        <p class="desc">账号和 IP 分组保存在 state.json，恢复副本是 state.last-good.json。登录密钥、密钥副本和历史记录目录需要一起保留。</p>
        <div class="code" id="dataDirectory">${known('storage')?esc(S.boot.storage?.dataDir || t('数据目录暂不可用')):esc(availabilityText(S.boot,'storage','数据目录',{permission:true}))}</div>
      </details>
    </div>
    <div class="section" data-settings-module="collection">
      <h3>数据更新设置</h3>
      ${unavailable('settings','数据更新设置')}
      ${unavailable('scheduler','自动任务状态')}
      <p class="desc">设置运营站多久自动检查一次账号和作品数据。</p>
      <label for="s_interval">多久自动检查一次</label>
      <select id="s_interval">
        ${settingsKnown?'':`<option value="" selected>未读取</option>`}${[...new Set([60,120,180,300,600,900,1800,...(interval===null?[]:[interval])])].sort((a,b)=>a-b).map((v) => `<option value="${v}" ${interval === v ? 'selected' : ''}>${intervalLabel({intervalSeconds:v})}</option>`).join('')}
      </select>
      <div class="desc" style="margin-top:6px">每次更新结束后会等待一段时间再继续。更新失败时会自动延长等待；平台要求安全验证时会暂停，避免反复请求。</div>
      <details class="technical-details"><summary>高级设置</summary>
        <label class="row-between"><span>使用演示数据${settingsKnown?'':'（未读取）'}</span><input type="checkbox" id="s_demo" ${settingsKnown&&st.demoMode ? 'checked' : ''} /></label>
        <div class="desc">只用于演示：没有真实数据来源的账号会显示模拟数据。正式使用时请关闭。</div>
        <p class="desc">平台更新的最短等待时间：${collectionFloorLabel()}。作品详情每 15 分钟最多更新一次。</p>
      </details>
      <button class="btn ghost block" id="btnPollNow">立即更新一次数据</button>
    </div>

    <div class="section" data-settings-module="alerts">
      <h3>账号状态提醒</h3>
      ${unavailable('settings','提醒设置')}
      <label class="row-between"><span>账号状态发生变化时提醒${settingsKnown?'':'（未读取）'}</span><input type="checkbox" id="n_statusChange" ${settingsKnown&&n.statusChange ? 'checked' : ''} /></label>
      <div class="desc">账号被限制、禁止关注、封号或恢复正常时提醒。</div>
      <label class="row-between"><span>账号问题未解决时每天提醒${settingsKnown?'':'（未读取）'}</span><input type="checkbox" id="n_statusAbnormal" ${settingsKnown&&n.statusAbnormal ? 'checked' : ''} /></label>
      <label class="row-between"><span>需要本人处理且超过一小时未解决时，显示系统通知${settingsKnown?'':'（未读取）'}</span><input type="checkbox" id="n_desktopPopup" ${settingsKnown&&n.desktopPopup !== false ? 'checked' : ''} /></label>
      <div class="desc">例如登录失效、平台安全验证或扫码未完成。此类问题通常需要本人处理；同一账号每 6 小时最多提醒一次。</div>
      ${!isMobileClient && n.desktopPopup !== false && S.boot.notifyCapability?.desktopBlocked ? '<div class="desc" style="color:#f5a524">系统通知已被 Windows 关闭（ToastEnabled=0），本机不会弹出任何通知，上面这个开关当前不起作用。请到「设置 → 系统 → 通知」打开总开关；若已经打开，可忽略本条。</div>' : ''}
      <label for="n_followerDrop">24 小时内粉丝减少超过多少人时提醒（填 0 表示关闭）</label>
      <input type="number" id="n_followerDrop" value="${settingsKnown?(n.followerDrop ?? 0):''}" placeholder="${settingsKnown?'':'未读取'}" />
      <label for="n_paidDrop">付费用户比 24 小时内最高值少多少人时提醒（填 0 表示关闭）</label>
      <input type="number" id="n_paidDrop" value="${settingsKnown?(n.paidDrop ?? 0):''}" placeholder="${settingsKnown?'':'未读取'}" />
      <label class="row-between"><span>数据更新失败时提醒${settingsKnown?'':'（未读取）'}</span><input type="checkbox" id="n_fetchFail" ${settingsKnown&&n.fetchFail ? 'checked' : ''} /></label>
    </div>

    <div class="section" data-settings-module="notification">
      <h3>通知渠道</h3>
      ${unavailable('settings','通知配置')}
      <p class="desc">选择接收提醒的工具，然后粘贴该工具提供的机器人地址。</p>
      <label for="s_webhookType">把提醒发到哪里</label>
      <select id="s_webhookType">
        ${settingsKnown?'':'<option value="" selected>未读取</option>'}
        ${[
          ['feishu', '飞书机器人'],
          ['dingtalk', '钉钉机器人'],
          ['wecom', '企业微信机器人'],
          ['serverchan', 'Server 酱'],
          ['custom', '自定义 JSON'],
        ]
          .map(([v, l]) => `<option value="${v}" ${settingsKnown&&st.webhookType === v ? 'selected' : ''}>${l}</option>`)
          .join('')}
      </select>
      <label for="s_webhookUrl">机器人接收地址</label>
      <input id="s_webhookUrl" value="${settingsKnown?esc(st.webhookUrl || ''):''}" placeholder="${settingsKnown?(st.webhookConfigured?t('已配置；仅电脑端可更改'):'https://open.feishu.cn/open-apis/bot/v2/hook/...'):'未读取'}" ${settingsKnown&&st.webhookConfigured?'disabled':''} />
      ${!settingsKnown||st.webhookUrl || st.webhookConfigured ? '' : '<div class="desc" style="color:#f5a524">尚未设置通知渠道。提醒会保存在运营站内，但不会发送到手机或聊天工具。</div>'}
      <button class="btn ghost block" id="btnTestNotify">发送测试通知</button>
    </div>


    <div class="section" data-settings-module="data-appearance">
      <h3>历史数据设置</h3>
      ${unavailable('settings','数据保留设置')}

      <label for="s_retention">历史数据保留多少天</label>
      <input type="number" id="s_retention" min="30" step="1" value="${settingsKnown?(st.retentionDays ?? 365):''}" placeholder="${settingsKnown?'':'未读取'}" />
      <div class="desc">最近 15 天直接读取；更早数据压缩保存，需要时自动恢复。过期清理每月最多执行一次。</div>
      <button class="btn ghost block" id="btnExport">下载最近 24 小时表格</button>
      <button class="btn ghost block" id="btnExport7">下载最近 7 天表格</button>
      <p class="desc">下载文件为 CSV 表格，可用 Excel 打开。</p>
    </div>

  `;
}
