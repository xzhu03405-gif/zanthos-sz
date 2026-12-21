/**
 * heap-probe.js · 渲染进程内存自检（2026-12-02 SZ：3 小时膨胀到 12.5GB）
 *
 * 每 60s 采样：JS 堆、DOM 节点数、活跃 timer 数；启动立即发一条。
 * 传输：优先 fetch(keepalive, credentials:include)，失败回退 sendBeacon；
 *       两者都打日志（sendBeacon 静默失败是上一轮排查的坑）。
 */
const SAMPLE_MS = 60_000;

const timers = new Set();
const rawSetTimeout = window.setTimeout.bind(window);
const rawClearTimeout = window.clearTimeout.bind(window);
const rawSetInterval = window.setInterval.bind(window);
const rawClearInterval = window.clearInterval.bind(window);

window.setTimeout = function patchedSetTimeout(fn, ms, ...rest) {
  const id = rawSetTimeout((...args) => { timers.delete('t' + id); fn(...args); }, ms, ...rest);
  timers.add('t' + id);
  return id;
};
window.clearTimeout = function patchedClearTimeout(id) { timers.delete('t' + id); return rawClearTimeout(id); };
window.setInterval = function patchedSetInterval(fn, ms, ...rest) {
  const id = rawSetInterval(fn, ms, ...rest);
  timers.add('i' + id);
  return id;
};
window.clearInterval = function patchedClearInterval(id) { timers.delete('i' + id); return rawClearInterval(id); };

function endpoint() {
  // 2026-12-02 SZ：绝对地址，避免相对路径解析到别的主机被 Origin 白名单拒。
  try { return String(location.origin || '') + '/api/debug/client-heap'; } catch { return '/api/debug/client-heap'; }
}

function snapshot(extra = {}) {
  const memory = performance.memory;
  return {
    at: new Date().toISOString(),
    heapBytes: memory ? memory.usedJSHeapSize : null,
    heapLimit: memory ? memory.jsHeapSizeLimit : null,
    domNodes: document.querySelectorAll('*').length,
    timers: timers.size,
    ...extra,
  };
}

let started = false;
export function startHeapProbe() {
  if (started) return;
  started = true;
  const send = (extra) => {
    const url = endpoint();
    let body;
    try { body = JSON.stringify(snapshot(extra)); } catch { return; }
    try { console.log('[heap-probe] POST', url, body.length); } catch { /* ignore */ }
    // 2026-12-02 SZ：优先走主进程转发（页面 origin 可能是 file://，直接 fetch 会跨源失败）。
    if (typeof window.zanthosHeapBeacon === 'function') {
      try { window.zanthosHeapBeacon(JSON.parse(body)); console.log('[heap-probe] beacon', body.length); return; }
      catch (error) { console.warn('[heap-probe] beacon failed', error); }
    }
    const fallbackBeacon = () => {
      try {
        if (navigator.sendBeacon) {
          const ok = navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
          console.warn('[heap-probe] beacon fallback', ok);
        }
      } catch (error) { console.warn('[heap-probe] beacon failed', error); }
    };
    try {
      fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        keepalive: true,
        credentials: 'include',
        cache: 'no-store',
      }).then((res) => {
        if (!res.ok) console.warn('[heap-probe] rejected', res.status);
      }).catch((error) => {
        console.warn('[heap-probe] fetch failed', error);
        fallbackBeacon();
      });
    } catch (error) {
      console.warn('[heap-probe] fetch threw', error);
      fallbackBeacon();
    }
  };
  window.setInterval(() => {
    if (document.hidden) return; // 后台不采样（省 CPU），恢复可见后下一轮自动继续
    const snap = snapshot({ kind: 'periodic' });
    // 2026-12-02 SZ：超过 800MB 主动自愈，比卡死强。
    if (Number.isFinite(snap.heapBytes) && snap.heapBytes > 800 * 1024 * 1024) {
      console.warn('[render-heap] reload threshold heapMB=' + Math.round(snap.heapBytes / 1048576));
      send({ kind: 'over-threshold', heapBytes: snap.heapBytes });
      setTimeout(() => { try { location.reload(); } catch (error) { console.warn('[render-heap] reload failed', error); } }, 200);
      return;
    }
    send({ kind: 'periodic' });
  }, SAMPLE_MS);
  window.addEventListener('beforeunload', () => send({ kind: 'unload', unload: true }));
  send({ kind: 'startup' });
}
