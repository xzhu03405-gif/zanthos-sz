// 各平台账号相加；缺失值不当作零，暂停账号不参与实时汇总。
import { summarizeMetric, metricQuality } from './metric-quality.js';
import * as accountAttention from './account-attention.js';
export function summarizeGroup(accounts, now = Date.now()) {
  const active = accounts.filter(a => a.enabled !== false);
  const monitored = active.filter(a => !accountAttention.weiboNeedsLocalLogin?.(a));
  const weiboLoginPending = active.length - monitored.length;
  const weiboPaused = accounts.filter(a => a.platform === 'weibo' && a.enabled === false).length;
  const sum = key => summarizeMetric(active, key, now);
  // dayFollowerDelta is computed by the server from each account's 24-hour history.
  // Keep the same exact-count comparison rule as the overview; null is not zero.
  const comparable = active.filter(a => Number.isSafeInteger(a.dayFollowerDelta)
    && metricQuality(a.latest, 'followers', now).precision === 'exact'
    && !a.latest?.stale && a.latest?.source !== 'webhook-cached');
  const dayFollowerDelta = comparable.length ? comparable.reduce((total, a) => total + a.dayFollowerDelta, 0) : null;
  const restricted = monitored.filter(a => ['mute_short', 'mute_long', 'no_follow', 'banned'].includes(a.latest?.status)).length;
  // ★ 2026-11-27 15:23 修「数值旧但看着新鲜」：latest.ts 是最后一条**记录**时间，失败行也会刷新它。
  //   小红书 11:53 后连续 406，latest.ts 却是刚写的 ⇒ 页面判 0 个过期。
  //   现加 latest.stale（服务端 routes.js:259 在本次失败时置 true）作为同权判据。
  // ★ 2026-12-06 17:32（用户：两个账号都取数成功且最新，头部仍显示「1 个待更新」）：
  //   越南端代采节拍是**每小时 :12**（tiktok 5 分钟），这里写死 30 分钟必然误判
  //   youtube/instagram/facebook 永远是"超过 30 分钟未更新"。
  //   改为按平台给窗口：tiktok 30 分钟，境外三平台 90 分钟（容一轮丢失），其余仍 30 分钟。
  const staleWindowFor = a => {
    const p = String(a?.platform || a?.latest?.platform || '').toLowerCase();
    if (p === 'tiktok') return 30 * 60000;
    if (p === 'youtube' || p === 'instagram' || p === 'facebook') return 90 * 60000;
    return 30 * 60000;
  };
  const stale = monitored.filter(a => !a.latest?.ts || now - a.latest.ts > staleWindowFor(a) || a.latest?.stale === true).length;
  const healthy = monitored.filter(a => accountAttention.isTransientFailure?.(a) || (a.latest?.status === 'health' && a.latest?.ts && now - a.latest.ts <= staleWindowFor(a))).length;
  const basic = monitored.some(a=>a.latest?.status === 'health' && a.latest?.healthScope === 'basic');
  // ★ 2026-12-04 08:30 SZ（用户令「待确认不就是没干完吗」）：
  //   原来「非全健康 & 无过期」会落到兜底 label='待确认'，把**本轮采集失败但时间戳是新的**
  //   账号伪装成"待确认"。失败行由服务端写 status:'unknown'/source:'error'/ok:false（routes.js:512），
  //   它既不算 healthy 也不算 stale ⇒ 恰好落进兜底。现拆成明确计数，不许再用"待确认"吞掉。
  const transient = monitored.filter(a => accountAttention.isTransientFailure?.(a));
  const transientSet = new Set(transient);
  const failed = monitored.filter(a => !transientSet.has(a) && (a.latest?.ok === false || a.latest?.source === 'error' || ['degraded', 'unknown', 'unavailable'].includes(a.latest?.status))).length;
  let label = '待确认';
  if(!active.length)label=weiboPaused?'未启用监测':'暂无监测';
  else if(restricted)label='存在风险';
  else if(!monitored.length)label='微博待登录';
  else if(healthy===monitored.length)label=basic?'基础正常':'健康';
  // ★ 2026-11-27 15:21 产品可见性：原来只要不是全健康就一律写『待确认』，
  //   小红书停更 3 小时首页也只显示『待确认』，看不出是"没数据"还是"数据旧"。
  //   现改成点名数量：N 个数据待更新（判据仍用 30 分钟，不新造阈值）。
  else if(failed)label=`${failed} 个采集失败`;
  else if(stale)label=`${stale} 个数据待更新`;
  else label=`${monitored.length - healthy} 个状态异常`;
  const semantic = restricted ? 'restricted' : active.length > 0 && monitored.length > 0 && healthy === monitored.length ? 'health' : 'pending';
  return { followers: sum('followers'), paidUsers: sum('paidUsers'), active: active.length, paused: accounts.length - active.length,
    dayFollowerDelta, dayFollowerCoverage: comparable.length,
    weiboLoginPending,weiboPaused,restricted, healthy, stale, transient: transient.length, label, semantic, color: restricted ? 'var(--up)' : ['健康','基础正常'].includes(label) ? 'var(--ok)' : 'var(--warn)' };
}
