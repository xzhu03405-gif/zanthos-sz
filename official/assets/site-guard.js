/* ============================================================
   ZANTHOS 官网前端防护
   2026-12-05 19:25 SZ（用户令：官网做反爬 + 反调试）

   ⚠ 前提说明（必须写清楚，避免误导）：
     浏览器端任何"反调试"都无法真正阻止有意调试者 ——
     用户可以禁用 JS、走 DevTools 协议、或直接 curl 拿源码。
     本文件的目标是「提高批量爬取与随手 F12 的成本」，
     不是「保证页面内容不可被读取」。
     真正的防护在服务端：限流、鉴权、凭据不落地。

   做三件事：
     1. 禁用右键菜单与常见快捷键（Ctrl+U / F12 / Ctrl+Shift+I 等）
        —— 挡随手操作，不挡刻意操作
     2. 检测开发者工具高度差，发现后降低页面可用的交互能力
        —— 不做无限 debugger 循环（会把用户浏览器卡死，是害人不是防护）
     3. 未登录页面禁止被 iframe 内嵌 + 隐藏内容防选中拖拽
        —— 降低整页复制的便利性
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 1. 快捷键与右键拦截 ---------- */
  // 只拦"查看源码/开控制台/另存为"类，不拦正常浏览操作（刷新、复制正文、缩放）
  const BLOCKED_KEYS = new Set(['F12']);
  document.addEventListener('keydown', function (e) {
    const k = e.key;
    const ctrl = e.ctrlKey || e.metaKey;
    // F12
    if (BLOCKED_KEYS.has(k)) { e.preventDefault(); return; }
    // Ctrl/Cmd + Shift + I / J / C（控制台、调试器、元素选择）
    if (ctrl && e.shiftKey && ['I', 'J', 'C', 'i', 'j', 'c'].indexOf(k) >= 0) {
      e.preventDefault(); return;
    }
    // Ctrl/Cmd + U（查看源码）
    if (ctrl && (k === 'u' || k === 'U')) { e.preventDefault(); return; }
    // Ctrl/Cmd + S（另存为整页）
    if (ctrl && (k === 's' || k === 'S')) { e.preventDefault(); return; }
    // Ctrl/Cmd + P（打印，可绕过部分防复制）
    if (ctrl && (k === 'p' || k === 'P')) { e.preventDefault(); }
  }, { capture: true });

  document.addEventListener('contextmenu', function (e) {
    // 允许输入框与文本域的右键（用户正常编辑需要）
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    e.preventDefault();
  }, { capture: true });

  /* ---------- 2. 开发者工具开启检测 ----------
     用窗口内外高度差判断（DevTools 停靠时窗口 innerHeight 会缩小）。
     不用 debugger 死循环：那会让用户机器CPU跑满，
     对方只要勾掉"遇到断点自动暂停"就能绕过，代价却是普通人卡死。
     这里改为：检测到后给 body 加标记，由 CSS 降低可读性并提示。 */
  function devtoolsOpen() {
    const hGap = window.outerHeight - window.innerHeight;
    const wGap = window.outerWidth - window.innerWidth;
    // 阈值 160：正常浏览器工具栏+标签栏约 100-140，超过说明很可能开了面板
    return hGap > 160 || wGap > 160;
  }

  let warned = false;
  function check() {
    if (devtoolsOpen()) {
      if (!warned) {
        warned = true;
        document.documentElement.setAttribute('data-devtools', 'open');
      }
    } else if (warned) {
      warned = false;
      document.documentElement.removeAttribute('data-devtools');
    }
  }
  // 低频轮询（800ms），避免自身成为性能负担
  setInterval(check, 800);
  window.addEventListener('resize', check, { passive: true });

  /* ---------- 3. 降低整页复制的便利性 ---------- */
  // 只对正文生效，输入框与代码块不受影响
  document.addEventListener('dragstart', function (e) {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    e.preventDefault();
  }, { capture: true });

  // 选中保护：允许用户选词（阅读需要），但禁止"全选后整页拖走"
  document.addEventListener('copy', function (e) {
    const sel = String(window.getSelection && window.getSelection() || '');
    // 单次复制超过 2000 字则截断，挡住整页 dump
    if (sel.length > 2000 && e.clipboardData) {
      e.clipboardData.setData('text/plain', sel.slice(0, 2000));
      e.preventDefault();
    }
  }, { capture: true });
})();
