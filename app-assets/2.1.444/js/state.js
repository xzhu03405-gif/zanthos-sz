/**
 * 全局状态与平台/账号状态查找。
 * S 是一个可变的共享对象（跨模块通过引用共享），由 loadAll() 填充。
 */

export const S = {
  // Resolved by the session endpoint before importing the operator views.
  workspace: { role: 'unresolved', userId: null, sessionId: null, market: 'global', expired: false },
  boot: null,
  tab: 'overview',
  groupId: null,
  groupFilter: 'all',
  filter: 'all', // all | attention | health | restricted
  editingId: null,
  editingPlatform: 'bilibili',
  histMap: {},
  creds: {}, // 本人账号登录态（按平台）
};

export function platOf(key) {
  return (S.boot?.platforms || []).find((p) => p.key === key) || { key, label: key, color: '#888', paidLabel: '付费用户' };
}

export function statusOf(key) {
  return (
    (S.boot?.statuses || []).find((s) => s.key === key) || {
      key: 'unknown',
      label: '未知',
      short: '未知',
      color: '#8b95a5',
      level: -1,
      ok: null,
    }
  );
}

export const RESTRICTED = ['mute_short', 'mute_long', 'no_follow', 'banned'];
export const isRestricted = (k) => RESTRICTED.includes(k);

export function remainDays(until) {
  if (!until) return null;
  return Math.max(0, Math.floor((until - Date.now()) / 86400000));
}
