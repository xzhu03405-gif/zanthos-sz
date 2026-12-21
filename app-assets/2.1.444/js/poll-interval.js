/**
 * 各平台采集下限（毫秒）。**单一来源**：服务端 collection-policy 与界面文案都读这里，
 * 分两处各写一份数字必然漂移（该文案此前已经写死在 views.js 与 scheduler.js 两处）。
 *
 * 2026-12-04 用户令：全平台统一 60 秒下限。
 * 背景：抖音主号「独夫之心」17:43 起连续 4 次 DOUYIN_LOGIN_REQUIRED，17:48:51 自行恢复，
 * 形态是频率触发的临时限流（非会话永久作废）。用户据此决定全平台统一 60 秒，降低风控压力。
 * 注意：这是应用层默认值，**不是平台公布的额度**（见 collection-policy.js 注释）。
 */
export const PLATFORM_FLOOR_MS = { bilibili: 60000, kuaishou: 60000, douyin: 60000, xiaohongshu: 60000, youtube: 60000, channels: 60000, tiktok: 60000, facebook: 60000, instagram: 60000, weibo: 60000 };
export const DEFAULT_FLOOR_MS = 60000;
const FLOOR_PLATFORM_NAMES = { bilibili: 'B站', kuaishou: '快手', douyin: '抖音', xiaohongshu: '小红书', youtube: 'YouTube', tiktok:'TikTok',facebook:'Facebook',instagram:'Instagram',weibo:'微博' };
export function collectionFloorMs(platform) { return PLATFORM_FLOOR_MS[platform] ?? DEFAULT_FLOOR_MS; }
/** 按实际档位生成文案，不逐字硬编码；档位改了文案自动跟着改。 */
export function collectionFloorLabel() {
 const byFloor = new Map();
 for (const [platform, ms] of Object.entries(PLATFORM_FLOOR_MS)) {
  if (ms === DEFAULT_FLOOR_MS) continue;
  if (!byFloor.has(ms)) byFloor.set(ms, []);
  byFloor.get(ms).push(FLOOR_PLATFORM_NAMES[platform] || platform);
 }
 if (!byFloor.size) return `全平台${DEFAULT_FLOOR_MS / 1000}秒`;
 return [...byFloor].sort((a, b) => a[0] - b[0])
  .map(([ms, names]) => `${names.join('、')}${ms / 1000}秒`)
  .concat(`其余${DEFAULT_FLOOR_MS / 1000}秒`).join('，');
}
const warnedLowIntervals=new Set();
export function intervalSeconds(settings = {}) {
 const seconds = settings.intervalSeconds ?? (typeof settings.intervalMinutes === 'number' ? settings.intervalMinutes * 60 : 60);
 if (!Number.isFinite(seconds) || seconds < 1 || seconds > 86400) return 60;
 // 2026-12-04 用户令：全平台轮询下限 60 秒；存量 1/5/10/30 一律按 60 执行。
 if (seconds < 60) {
  if(!warnedLowIntervals.has(seconds)){warnedLowIntervals.add(seconds);try { console.warn(`[settings] interval=${seconds} 低于下限，已按 60 秒执行`); } catch {}}
  return 60;
 }
 return Math.round(seconds);
}
/** Optional account cadence; null means inherit the global setting. */
export function accountIntervalOverrideSeconds(account = {}) {
 if(account?.collectionMode==='client')return null;
 const value=account?.intervalSeconds;
 if(!Number.isInteger(value)||value<1||value>86400)return null;
 return value<60?60:value;
}
export function accountIntervalPatch(patch = {}) {
 if(!Object.hasOwn(patch,'intervalSeconds'))return {};
 const value=patch.intervalSeconds;
 if(value===null)return {intervalSeconds:null};
 if(typeof value!=='number'||!Number.isInteger(value)||value<60||value>86400)
  throw Object.assign(Error('账号检测间隔必须为60秒至24小时的整数秒，或null恢复全局设置'),{code:'ACCOUNT_INTERVAL_INVALID',status:400});
 return {intervalSeconds:value};
}
export function intervalLabel(settings = {}) {
 const seconds = intervalSeconds(settings);
 return seconds < 60 || seconds % 60 ? `每 ${seconds} 秒` : `每 ${seconds / 60} 分钟`;
}
export function intervalPatch(patch = {}) {
 if (!Object.hasOwn(patch, 'intervalSeconds') && !Object.hasOwn(patch, 'intervalMinutes')) return {};
 const seconds = Object.hasOwn(patch, 'intervalSeconds') ? patch.intervalSeconds : patch.intervalMinutes * 60;
 if (typeof seconds !== 'number' || !Number.isFinite(seconds) || !Number.isInteger(seconds) || seconds < 60 || seconds > 86400
     || Object.hasOwn(patch, 'intervalMinutes') && (typeof patch.intervalMinutes !== 'number' || patch.intervalMinutes * 60 !== seconds)) {
  throw Object.assign(Error('检测间隔必须为 60 秒至 24 小时之间的整数秒'),{code:'SETTINGS_INTERVAL_TOO_LOW',status:400});
 }
 return {intervalSeconds:seconds, intervalMinutes:seconds / 60};
}
