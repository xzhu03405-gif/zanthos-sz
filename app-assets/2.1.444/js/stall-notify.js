/**
 * 「需要本人处理」卡住时弹本机系统通知。
 *
 * 为什么需要它：告警的三个出口（Webhook / 托盘 / 告警列表）**全都要用户主动去看**。
 * 实测这台机器 webhookUrl 为空，500 条告警一条都没推出去过，于是小红书一次掉登录
 * 挂了 64.5 小时没人处理。系统通知是唯一零配置、且用户不必先打开应用的出口。
 *
 * 节流：卡满 1 小时才弹，同一账号同一状态每 6 小时最多一次；开关在设置里
 * （notify.desktopPopup，默认开）。
 */
import { S } from './state.js';
import { stalledText, STALL_ALERT_AFTER_MS } from './pending-action.js';

const RECHECK_MS = 6 * 60 * 60 * 1000;
const SCAN_THROTTLE_MS = 30 * 1000;
let lastScanAt = 0;

const storageKey = (accountId, key) => `stall-notified:${accountId}:${key}`;
function lastNotified(accountId, key) {
  try { return Number(localStorage.getItem(storageKey(accountId, key))) || 0; } catch { return 0; }
}
function markNotified(accountId, key, at) {
  try { localStorage.setItem(storageKey(accountId, key), String(at)); } catch { /* 隐私模式等，退化为每次都弹 */ }
}

/** 纯判定，便于测试：返回本该弹通知的账号列表。 */
export function stalledToNotify(accounts, now, notifiedAt = () => 0) {
  const out = [];
  for (const a of accounts || []) {
    const p = a?.latest?.pendingAction;
    if (!p?.since || !p.key) continue;
    const held = now - p.since;
    if (held < STALL_ALERT_AFTER_MS) continue;
    if (now - notifiedAt(a.id, p.key) < RECHECK_MS) continue;
    out.push({ id: a.id, name: a.name, key: p.key, held, title: p.title || '需要本人处理' });
  }
  return out;
}

/** 由 render() 调用；自带 30 秒节流，渲染多频繁都不会被扫爆。 */
export function notifyStalledAccounts(now = Date.now()) {
  // 默认开：只有用户显式关掉才不弹（老配置文件里没有这个字段）。
  if (S.boot?.settings?.notify?.desktopPopup === false) return;
  if (now - lastScanAt < SCAN_THROTTLE_MS) return;
  lastScanAt = now;
  if (typeof Notification === 'undefined') return;
  // 未授权时不主动弹权限框——这里是被动提醒，不该打断用户操作。
  if (Notification.permission !== 'granted') return;
  for (const hit of stalledToNotify(S.boot?.accounts, now, lastNotified)) {
    try {
      new Notification(hit.title, {
        body: `${hit.name} 已卡 ${stalledText(hit.held)}，不会自己恢复。打开「账号登录」处理。`,
        tag: `stall:${hit.id}:${hit.key}`,
      });
      // 只有真的构造成功才记节流戳。原来写在 try 之外：构造抛错时一条都没弹出来，
      // 该账号却被静音 6 小时，而且没有任何痕迹说明为什么没弹。
      markNotified(hit.id, hit.key, now);
    } catch { /* 通知不可用不该影响主流程 */ }
  }
}
