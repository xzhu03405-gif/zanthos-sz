/**
 * 「需要本人处理」的判定。服务端告警与前端展示共用这一份，避免两边判据漂移。
 *
 * 与 status.js 的封禁/禁言（isRestricted）是两回事：
 *   封禁/禁言是平台给的处罚，只能等；
 *   登录失效 / 安全验证 / 扫码未完成 是**当场点一下就能解除**的，且不会自己好。
 *
 * 为什么单独拎出来：实测（2026-09-24，14 天 70,505 条快照）小红书一次掉登录挂了
 * 64.5 小时、抖音一次安全验证挂了 53 分钟。不是反复触发，是**一次没人解除**——
 * 状态一直挂着，每次采集都记一条，看起来像"一直在验证"。
 */
const ACTIONS = [
  {
    key: 'verification',
    title: '安全验证待本人处理',
    howto: '打开「账号登录」，完成平台弹出的身份验证',
    test: (s) => s.verificationRequired === true || s.authState?.state === 'verification-required',
  },
  {
    key: 'signin',
    title: '登录态已失效，需重新登录',
    howto: '打开「账号登录」，重新登录',
    test: (s) => !s.youtubeStudioLoginRequired && (s.loginRequired === true || ['signed-out', 'expired', 'permission-denied'].includes(s.authState?.state)),
  },
  {
    key: 'loginIncomplete',
    title: '扫码登录未完成',
    howto: '打开「账号登录」，完成本次扫码',
    test: (s) => s.authState?.state === 'login-incomplete',
  },
  {
    key: 'restricted',
    title: '平台限制访问，需本人处理',
    howto: '按平台提示处理后，在「本人账号登录」里重试',
    test: (s) => s.authState?.state === 'restricted',
  },
  {
    key: 'studio',
    title: '创作者后台待登录',
    howto: '打开「账号登录」，登录创作者后台',
    test: (s) => s.youtubeStudioLoginRequired === true || s.superFansLoginRequired === true,
  },
];

/** @returns {{key:string,title:string,howto:string}|null} 顺序即优先级：先报最需要当场处理的。 */
export function pendingActionOf(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return null;
  for (const a of ACTIONS) {
    try { if (a.test(snapshot)) return { key: a.key, title: a.title, howto: a.howto }; } catch { /* 缺字段按不匹配处理 */ }
  }
  return null;
}

/** 告警门槛：卡满 1 小时才打扰。实测最短的真实事件也有 2 分钟以上，1 小时能滤掉抖动。 */
export const STALL_ALERT_AFTER_MS = 60 * 60 * 1000;

/** 人类可读的已卡时长：不足 1 小时显示分钟，避免出现「已卡 0 小时」。 */
export function stalledText(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '';
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins} 分钟`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时`;
  return `${Math.floor(hours / 24)} 天 ${hours % 24} 小时`;
}
