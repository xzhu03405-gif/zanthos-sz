// 2026-12-04 用户令：显示刷新 3 秒、采集刷新 60 秒的静默节流。
export const DISPLAY_THROTTLE_MS = 3000;
export const COLLECT_THROTTLE_MS = 60000;
let lastDisplayAt = 0;
let lastCollectAt = 0;

export function allowDisplayRefresh(now = Date.now()) {
  if (now - lastDisplayAt < DISPLAY_THROTTLE_MS) return false;
  lastDisplayAt = now;
  return true;
}

export function allowCollectRefresh(now = Date.now()) {
  if (now - lastCollectAt < COLLECT_THROTTLE_MS) return false;
  lastCollectAt = now;
  return true;
}
