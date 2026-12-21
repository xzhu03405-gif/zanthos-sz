import {getLanguage} from './ui-preferences.js';
/**
 * 前端工具函数 —— DOM 选择、转义、数字/时间格式化、轻提示。
 * 无依赖，供其它模块复用。
 */

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const $n = (id) => document.getElementById(id);

export const esc = (s) =>
  String(s == null ? '' : s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

/** 数字格式化：万/亿 缩写 */
export function fmtNum(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  n = Number(n);
  if(getLanguage()==='en'){if(Math.abs(n)>=1e9)return (n/1e9).toFixed(2)+'B';if(Math.abs(n)>=1e6)return (n/1e6).toFixed(2)+'M';if(Math.abs(n)>=1e3)return (n/1e3).toFixed(1)+'K';return String(n);}
  if (Math.abs(n) >= 1e8) return (n / 1e8).toFixed(2) + '亿';
  if (Math.abs(n) >= 1e4) return (n / 1e4).toFixed(1) + 'w';
  return String(n);
}

/** 增量格式化（带涨跌样式） */
export function fmtDelta(v) {
  if (v == null || !Number.isFinite(Number(v))) return '';
  v = Number(v);
  const cls = v > 0 ? 'up' : v < 0 ? 'down' : '';
  const sign = v > 0 ? '+' : v < 0 ? '' : '±';
  return `<span class="${cls}">${sign}${fmtNum(v)}</span>`;
}

export function fmtTime(ts, withSec = true) {
  if (!ts) return '—';
  // 2026-12-02 SZ：运维界面必须是 24 小时制，且固定用项目时区（渲染机时区不同会把 18:36 显示成 6:36）。
  const format = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', hour12: false,
    hour: '2-digit', minute: '2-digit', ...(withSec ? { second: '2-digit' } : {}),
  });
  try { return format.format(new Date(ts)); }
  catch (handledError) {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return withSec ? `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}` : `${p(d.getHours())}:${p(d.getMinutes())}`;
  }
}

export function fmtAgo(ts) {
  if (!ts) return '从未采集';
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s} 秒前`;
  if (s < 3600) return `${Math.floor(s / 60)} 分钟前`;
  if (s < 86400) return `${Math.floor(s / 3600)} 小时前`;
  return `${Math.floor(s / 86400)} 天前`;
}

let toastTimer;
export function toast(msg) {
  const el = $n('toast');
  (document.querySelector('dialog[open]:not(.launch-intro)') || document.body).appendChild(el);
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
}
