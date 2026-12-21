// platform-login-panel.js · B-合规 的网页侧实现（客户端 IPC 驱动，服务端不参与登录）
// 契约：collab/evidence/20261202-1130-platform-login-ipc-contract.md (v2, SZ-DECIDED)
// 约束：不写 storage、不调用退役的扫码登录接口、二维码只作 <img src=dataUrl>、状态原文只显示不落盘。

import {prepareQrImageData, applyQrImagePresentation} from './qr-image-normalizer.js';

const POLL_MS = 2000;
const TTL_MS = 120000;

const TEXT = {
  QR_LOADING: '正在准备登录窗口…',
  QR_READY: '请用手机扫码，或在官方窗口内完成登录',
  QR_EXPIRED: '二维码已过期，请重新获取',
  SCAN_PENDING: '已扫码，等待确认…',
  VERIFY_CODE_REQUIRED: '需要输入手机验证码',
  VERIFY_FAILED: '验证未通过，请重新登录',
  LOGIN_SUCCESS: '登录成功，凭据已保存在本机',
  LOGIN_FAILED: '登录未完成，请重试',
  NETWORK_UNAVAILABLE: '网络不可用，请检查后重试',
  QR_PLATFORM_REGION_UNSUPPORTED: '该平台在当前网络区域不支持扫码登录',
  PLATFORM_LOGIN_IPC_UNTRUSTED: '当前页面来源与客户端配置不一致，登录被拒绝',
  SESSION_NOT_FOUND: '登录会话已失效，请重新开始',
  TIMEOUT: '操作超时，请重试',
  NONE: '未开始',
};

export const platformLoginText = (code) => TEXT[code] || '登录状态未知';

const ipc = () => globalThis.zanthosClient?.platformLogin || null;

/** 返回一个可挂载的面板 DOM（不自动登录，用户点按钮才发起）。 */
// 2026-12-02 SZ：创作者后台登录方式差异（小红书只有短信验证码）。
const PLATFORM_HINTS = Object.freeze({
  xiaohongshu: '小红书创作者后台仅支持短信验证码登录：+86 手机号 + 验证码，无扫码入口。',
  weibo: '微博支持网页登录（扫码或账号密码），登录完成后点“保存登录态”。',
  kuaishou: '快手创作者服务平台：登录方式以页面为准（扫码/短信），登录完成后点“保存登录态”。',
});
export function createPlatformLoginPanel({ account, platform, onChange = () => {} }) {
  const wrap = document.createElement('section');
  wrap.className = 'panel platform-login';
  wrap.dataset.platform = platform;
  wrap.innerHTML =
    '<h3>' + (platform || '') + ' 登录</h3>' +
    (PLATFORM_HINTS[platform] ? '<p class="hint" data-role="hint">' + PLATFORM_HINTS[platform] + '</p>' : '') +
    // 2026-12-10 20:00 SZ 修复：登录期间服务端会 interrupt 该平台自动采集（AUTH_INTERACTIVE），
    // 此前前端无任何说明，用户只会在数据卡看到「本轮未取得有效数据」，以为采集坏了。
    '<p class="hint interrupt-note" data-role="interrupt-note">提示：登录期间将暂停该平台的自动采集，完成后自动恢复。</p>' +
    '<p class="hint" data-role="status" role="status">未开始</p>' +
    '<div data-role="qr"></div>' +
    '<div class="row-actions"><button class="btn primary" type="button" data-role="start">开始登录</button>' +
    '<button class="btn" type="button" data-role="cancel" hidden>取消</button></div>';

  const q = (role) => wrap.querySelector('[data-role="' + role + '"]');
  const statusEl = q('status');
  const qrEl = q('qr');
  const startBtn = q('start');
  const cancelBtn = q('cancel');

  let sessionId = null;
  let timer = null;
  let stopped = false;

  const setStatus = (code, text) => {
    statusEl.textContent = text || platformLoginText(code);
    statusEl.dataset.code = code;
    onChange({ code, sessionId });
  };

  const stop = () => {
    stopped = true;
    if (timer) { clearTimeout(timer); timer = null; }
    qrEl.textContent = '';
    cancelBtn.hidden = true;
    startBtn.disabled = false;
  };

  const cancel = async () => {
    const id = sessionId;
    stop();
    sessionId = null;
    if (id) { try { await ipc()?.cancel({ sessionId: id, reason: 'USER' }); } catch { /* 已失效即可 */ } }
    setStatus('NONE', '已取消');
  };

  const poll = async () => {
    if (stopped || !sessionId) return;
    if (document.visibilityState === 'hidden') { timer = setTimeout(poll, POLL_MS); return; }
    try {
      const res = await ipc().status({ sessionId });
      if (stopped) return;
      if (!res || res.ok === false) { setStatus(res?.code || 'LOGIN_FAILED'); return stop(); }
      setStatus(res.code || res.state || 'NONE', res.text);
      // r8d：二维码首帧常为空（窗口刚导航），状态到 QR_READY/SCAN_PENDING 后补取，直到有图
      if (!qrEl.querySelector('img') && ['QR_READY','SCAN_PENDING','QR_LOADING'].includes(res.code)) {
        try {
          const again = await ipc().readQr({ sessionId });
          if (again?.ok && again.qr?.dataUrl) {
            const img2 = document.createElement('img');
            img2.alt = '登录二维码'; img2.src = again.qr.dataUrl;
            void prepareQrImageData(again.qr.dataUrl,{platform}).then((presentation)=>applyQrImagePresentation(img2,presentation)).catch(()=>{});
            qrEl.replaceChildren(img2);
          }
        } catch { /* 下一轮再试 */ }
      }
      if (res.state === 'success') return stop();
      if (res.state === 'failed' || res.state === 'expired' || res.state === 'cancelled') return stop();
    } catch {
      setStatus('NETWORK_UNAVAILABLE');
      return stop();
    }
    timer = setTimeout(poll, POLL_MS);
  };

  startBtn.addEventListener('click', async () => {
    const api = ipc();
    if (!api) { setStatus('PLATFORM_LOGIN_IPC_UNTRUSTED', '本地创作者服务未就绪：请用桌面客户端打开本页'); return; }
    startBtn.disabled = true;
    cancelBtn.hidden = false;
    stopped = false;
    try {
      const prep = await api.prepare({ platform, accountId: account?.id });
      if (!prep?.ok) { startBtn.disabled = false; setStatus(prep?.code || 'LOGIN_FAILED'); return; }
      sessionId = prep.sessionId;
      const qr = await api.readQr({ sessionId });
      if (qr?.ok && qr.qr?.dataUrl) {
        const img = document.createElement('img');
        img.alt = '登录二维码';
        img.src = qr.qr.dataUrl;          // dataURL only; never persisted
        void prepareQrImageData(qr.qr.dataUrl,{platform}).then((presentation)=>applyQrImagePresentation(img,presentation)).catch(()=>{});
        qrEl.replaceChildren(img);
      }
      await api.start({ sessionId });
      setStatus('QR_READY');
      timer = setTimeout(poll, POLL_MS);
    } catch (error) {
      startBtn.disabled = false;
      setStatus('LOGIN_FAILED', '登录窗口未能启动：' + (error?.message || '未知错误'));
    }
  });

  cancelBtn.addEventListener('click', cancel);

  return {
    element: wrap,
    destroy: () => { void cancel(); wrap.remove(); },
  };
}

export const __ttlMs = TTL_MS;
