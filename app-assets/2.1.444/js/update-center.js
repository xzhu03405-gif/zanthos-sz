// 2026-12-20 02:57 SZ：客户端/网页端内部「检查更新 + 立即更新」入口。
// 桌面客户端经 preload 暴露的 window.zanthosClient.checkForUpdates() 触发安全更新；
// 网页端按 /api/client/version 的 publicRevision 判断是否有新版本，并清理缓存后刷新。
(() => {
  'use strict';
  const nativeBridge = () => (typeof window.zanthosClient?.checkForUpdates === 'function' ? window.zanthosClient : null);
  const copy = () => {
    const lang = String(document.documentElement.lang || navigator.language || 'zh');
    if (/^en/i.test(lang)) return {check:'Check for updates',apply:'Update now',latest:'Already up to date',available:'New version found — click Update now',updating:'Updating…',busy:'An update task is already running',fail:'Update service is temporarily unavailable',checking:'Checking…',webLatest:'This page is already the latest version',webAvailable:'New version found — click Update now to reload',reloading:'Reloading to the latest version…'};
    if (/^vi/i.test(lang)) return {check:'Kiểm tra cập nhật',apply:'Cập nhật',latest:'Đã là phiên bản mới nhất',available:'Có phiên bản mới — nhấn Cập nhật',updating:'Đang cập nhật…',busy:'Đang có tác vụ cập nhật',fail:'Dịch vụ cập nhật tạm thời không khả dụng',checking:'Đang kiểm tra…',webLatest:'Trang đã là phiên bản mới nhất',webAvailable:'Có phiên bản mới — nhấn Cập nhật để tải lại',reloading:'Đang tải lại phiên bản mới nhất…'};
    return {check:'检查更新',apply:'立即更新',latest:'已是最新版本',available:'发现新版本，点击「立即更新」',updating:'正在更新，完成后会自动重启…',busy:'已有更新任务正在进行',fail:'更新服务暂时不可用，请稍后再试',checking:'正在检查…',webLatest:'当前页面已是最新版本',webAvailable:'发现新版本，点击「立即更新」',reloading:'正在加载最新版本…'};
  };
  const state = {known:false, available:false, revision:'', pendingRevision:''};
  const style = document.createElement('style');
  style.textContent = `.zanthos-update-btn{display:inline-flex;align-items:center;gap:4px;height:30px;padding:0 10px;border:1px solid #ffffff24;border-radius:8px;background:transparent;color:inherit;font:12px/1 system-ui,"Microsoft YaHei UI",sans-serif;cursor:pointer;white-space:nowrap;flex:none}.zanthos-update-btn:hover{background:#ffffff14}.zanthos-update-btn:disabled{opacity:.55;cursor:default}.zanthos-update-btn[data-available="1"]{border-color:#f2b84b;color:#ffd98a;background:#f2b84b1a}.zanthos-update-status{font:11px/1.2 system-ui,"Microsoft YaHei UI",sans-serif;color:#ffd98a;white-space:nowrap;max-width:220px;overflow:hidden;text-overflow:ellipsis}`;
  document.head.appendChild(style);
  let checkBtn, applyBtn, statusEl;
  const setStatus = text => { if (statusEl) statusEl.textContent = text || ''; };
  const setAvailable = (available, text) => {
    state.available = !!available;
    if (applyBtn) { applyBtn.dataset.available = state.available ? '1' : '0'; applyBtn.disabled = !state.available; }
    if (text) setStatus(text);
  };
  async function fetchVersion() {
    const r = await fetch('/api/client/version', {cache:'no-store', headers:{Accept:'application/json'}});
    if (!r.ok) throw Error('VERSION_' + r.status);
    return r.json();
  }
  async function webCheck(manual) {
    const c = copy();
    try {
      const v = await fetchVersion();
      const rev = String(v.publicRevision || v.buildSha || '');
      const seen = sessionStorage.getItem('zanthos-ui-revision') || '';
      if (!seen && rev) { sessionStorage.setItem('zanthos-ui-revision', rev); state.revision = rev; if (manual) setStatus(c.webLatest); return; }
      if (rev && seen && rev !== seen) {
        state.pendingRevision = rev;
        setAvailable(true, c.webAvailable + (v.version ? ' · ' + v.version : ''));
      } else {
        setAvailable(false, manual ? c.webLatest : '');
      }
    } catch { if (manual) setStatus(c.fail); }
  }
  async function nativeCheck(manual) {
    const c = copy(); const bridge = nativeBridge();
    if (!bridge) return webCheck(manual);
    if (manual) { checkBtn.disabled = true; setStatus(c.checking); }
    try {
      const result = await bridge.checkForUpdates();
      const st = result?.state || '';
      if (st === 'current') { setAvailable(false, c.latest + (result?.version ? ' · v' + result.version : '')); }
      else if (st === 'available') { setAvailable(true, c.available + (result?.version ? ' · v' + result.version : '')); }
      else if (st === 'installing' || st === 'downloading') { setStatus(c.updating); }
      else if (st === 'busy') { setStatus(c.busy); }
      else if (st === 'error' || st === 'unavailable' || st === 'unconfigured') { setStatus(c.fail); }
      else if (st === 'deferred-rollout') { setAvailable(false, c.latest); }
      else if (st) { setAvailable(false, c.latest); }
    } catch { setStatus(c.fail); }
    finally { if (checkBtn) checkBtn.disabled = false; }
  }
  async function applyUpdate() {
    const c = copy();
    if (nativeBridge()) { await nativeCheck(true); return; }
    if (!state.available) return;
    setStatus(c.reloading);
    try {
      if (state.pendingRevision) sessionStorage.setItem('zanthos-ui-revision', state.pendingRevision);
      if ('caches' in window) { const keys = await caches.keys().catch(() => []); await Promise.all(keys.map(k => caches.delete(k).catch(() => false))); }
      if (navigator.serviceWorker?.getRegistrations) { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.update().catch(() => false))); }
    } catch {}
    location.reload();
  }
  function mount() {
    const bar = document.querySelector('.topbar-actions') || document.querySelector('#native-actions');
    if (!bar || document.getElementById('zanthosUpdateCheck')) return;
    const c = copy();
    statusEl = document.createElement('span'); statusEl.className = 'zanthos-update-status'; statusEl.id = 'zanthosUpdateStatus'; statusEl.setAttribute('role','status'); statusEl.setAttribute('aria-live','polite');
    checkBtn = document.createElement('button'); checkBtn.type = 'button'; checkBtn.id = 'zanthosUpdateCheck'; checkBtn.className = 'zanthos-update-btn'; checkBtn.textContent = c.check; checkBtn.title = c.check;
    applyBtn = document.createElement('button'); applyBtn.type = 'button'; applyBtn.id = 'zanthosUpdateApply'; applyBtn.className = 'zanthos-update-btn'; applyBtn.textContent = c.apply; applyBtn.title = c.apply; applyBtn.disabled = true; applyBtn.dataset.available = '0';
    checkBtn.addEventListener('click', () => void nativeCheck(true));
    applyBtn.addEventListener('click', () => void applyUpdate());
    bar.appendChild(checkBtn); bar.appendChild(applyBtn); bar.appendChild(statusEl);
    if (nativeBridge()) {
      // 启动时静默检查一次（不打断当前操作）：桌面端仅在有新版时给出提示，更新由用户点击触发。
    } else {
      void webCheck(false);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mount, 0));
  else setTimeout(mount, 0);
  setTimeout(mount, 600);
})();
