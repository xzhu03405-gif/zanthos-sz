/* ZANTHOS Agent API settings panel. This is intentionally isolated from the
   boot bundle so it can be injected into the existing Settings dialog without
   rebuilding that bundle. The full token is only kept in this closure. */
const API = '/api/agent/tokens';
const SCOPES = [
  ['overview', '总览', '账号数量、平台与汇总指标'],
  ['accounts', '账号', '账号列表与单账号详情'],
  ['metrics', '指标历史', '单账号指标时间序列'],
  ['traffic', '指标序列', '按账号读取 24h/7d/30d/90d 序列'],
  ['alerts', '告警', '账号告警'],
  ['content', '内容工作流', '读取内容工作流项目与素材'],
];
const EXPIRY = [['0', '永不过期'], ['7', '7 天'], ['30', '30 天'], ['90', '90 天']];
let latestSecret = null;
let panelLoading = false;

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
}

function fmt(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : '—';
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: {'Content-Type': 'application/json', ...(options.headers || {})},
  });
  let body = null;
  try { body = await response.json(); } catch {}
  if (!response.ok) throw new Error(body?.error?.message || body?.error || ('HTTP ' + response.status));
  return body;
}

function style() {
  if (document.getElementById('agentApiSettingsStyle')) return;
  const node = document.createElement('style');
  node.id = 'agentApiSettingsStyle';
  node.textContent = `
  #agentApiSection{border-top:1px solid var(--line,#2a3a54);margin-top:18px;padding-top:18px}
  #agentApiSection h3{display:flex;align-items:center;gap:8px;margin:0 0 6px}
  #agentApiSection .agent-badge{font-size:11px;font-weight:700;color:var(--accent,#79aefe);border:1px solid var(--line,#2a3a54);border-radius:999px;padding:2px 7px;text-transform:uppercase;letter-spacing:.06em}
  #agentApiSection .agent-desc{color:var(--text-2,#a8b6ca);font-size:12px;line-height:1.55;margin:0 0 12px}
  #agentApiSection .agent-grid{display:grid;gap:10px}
  #agentApiSection .agent-row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
  #agentApiSection .agent-field{display:flex;flex-direction:column;gap:4px;min-width:150px;flex:1 1 170px}
  #agentApiSection .agent-field > span{font-size:12px;color:var(--text-2,#a8b6ca)}
  #agentApiSection textarea{min-height:94px;resize:vertical;width:100%;box-sizing:border-box;font:12px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace;padding:9px;border:1px solid var(--line,#2a3a54);border-radius:9px;background:var(--surface-1,#0d1523);color:var(--text,#f2f6fc)}
  #agentApiSection .agent-scopes{display:flex;gap:7px;flex-wrap:wrap;margin-top:2px}
  #agentApiSection .agent-scope{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--line,#2a3a54);border-radius:999px;padding:4px 8px;font-size:12px;color:var(--text-2,#a8b6ca);cursor:pointer;user-select:none}
  #agentApiSection .agent-scope input{width:14px;height:14px;margin:0;padding:0;accent-color:var(--accent,#79aefe)}
  #agentApiSection .agent-message{font-size:12px;color:var(--text-2,#a8b6ca);min-height:17px}
  #agentApiSection .agent-message.error{color:#ff8f8f}
  #agentApiSection .agent-secret{border:1px solid var(--accent,#79aefe);border-radius:12px;padding:10px;background:color-mix(in srgb,var(--accent,#79aefe) 8%,transparent);margin-top:10px}
  #agentApiSection .agent-secret input{font:12px ui-monospace,SFMono-Regular,Consolas,monospace;width:100%;box-sizing:border-box;margin:5px 0}
  #agentApiSection .agent-actions{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
  #agentApiSection .agent-tokens{display:grid;gap:8px;margin-top:10px}
  #agentApiSection .agent-token{border:1px solid var(--line,#2a3a54);border-radius:12px;padding:10px;background:var(--card-2,#111c2d);display:grid;gap:5px}
  #agentApiSection .agent-token-head{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
  #agentApiSection .agent-token-label{font-weight:650;color:var(--text,#f2f6fc)}
  #agentApiSection .agent-token-meta{font-size:11px;color:var(--text-2,#a8b6ca);line-height:1.5;word-break:break-word}
  #agentApiSection .agent-prefix{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}
  #agentApiSection .agent-pill{font-size:11px;padding:2px 7px;border-radius:999px;border:1px solid var(--line,#2a3a54);color:var(--text-2,#a8b6ca)}
  #agentApiSection .agent-pill.active{color:#7ee2a8;border-color:#28734a}
  #agentApiSection .agent-pill.revoked{color:#ff9b9b;border-color:#7b3b3b}
  #agentApiSection .agent-pill.expired{color:#ffd28a;border-color:#7b5b2c}
  #agentApiSection .agent-empty{font-size:12px;color:var(--text-2,#a8b6ca);padding:8px 0}
  #agentApiSection a{color:var(--accent,#79aefe)}
  @media(max-width:520px){#agentApiSection .agent-field{flex-basis:100%}}
  `;
  document.head.appendChild(node);
}

function buildPanel() {
  const section = document.createElement('section');
  section.className = 'section';
  section.id = 'agentApiSection';
  section.innerHTML = `
    <h3>Agent API 接入 <span class="agent-badge">只读</span></h3>
    <p class="agent-desc">让脚本或 LLM 用 API Token 直接读取运营站数据，不需要浏览器登录。数据范围与当前登录用户一致：管理员读取全部，普通用户仅读取本人账号。服务端只保存令牌 SHA-256，完整令牌仅在生成时显示一次；接口永不返回 cookie、登录凭据或密码。</p>
    <div class="agent-grid">
      <div class="agent-row">
        <label class="agent-field"><span>令牌名称</span><input id="agentApiLabel" maxlength="80" placeholder="例如：我的分析脚本" autocomplete="off"></label>
        <label class="agent-field"><span>有效期</span><select id="agentApiExpiry">${EXPIRY.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      </div>
      <div>
        <span class="agent-field" style="display:block;color:var(--text-2,#a8b6ca);font-size:12px">权限（只读 scope）</span>
        <div class="agent-scopes" id="agentApiScopes">${SCOPES.map(([id, label]) => `<label class="agent-scope" title="${esc(label)}"><input type="checkbox" value="${id}" checked>${esc(label)}</label>`).join('')}</div>
      </div>
      <div class="agent-actions">
        <button class="btn primary" type="button" id="agentApiGenerate">生成令牌</button>
        <a href="/agent-api.html" target="_blank" rel="noopener">查看 Agent API 文档</a>
      </div>
      <div class="agent-message" id="agentApiMessage" role="status" aria-live="polite"></div>
      <div id="agentApiSecretWrap" class="agent-secret" hidden>
        <div style="font-size:12px;color:var(--text-2,#a8b6ca)">完整令牌只显示一次，请立即复制保存：</div>
        <div class="agent-actions"><input id="agentApiSecret" type="text" readonly aria-label="完整 Agent API 令牌"><button class="btn ghost" type="button" id="agentApiCopy">复制</button></div>
        <div style="font-size:11px;color:var(--text-2,#a8b6ca);margin-bottom:4px">curl 示例</div>
        <textarea id="agentApiCurl" readonly aria-label="Agent API curl 示例"></textarea>
      </div>
      <div>
        <div style="font-size:12px;color:var(--text-2,#a8b6ca);margin-top:6px">已生成令牌</div>
        <div class="agent-tokens" id="agentApiTokens"><div class="agent-empty">正在读取…</div></div>
      </div>
    </div>`;
  return section;
}

function setMessage(text, error = false) {
  const node = document.getElementById('agentApiMessage');
  if (!node) return;
  node.textContent = text || '';
  node.className = 'agent-message' + (error ? ' error' : '');
}

function clearSecret() {
  latestSecret = null;
  const wrap = document.getElementById('agentApiSecretWrap');
  const input = document.getElementById('agentApiSecret');
  if (wrap) wrap.hidden = true;
  if (input) input.value = '';
}

function showSecret(token) {
  latestSecret = token;
  const wrap = document.getElementById('agentApiSecretWrap');
  const input = document.getElementById('agentApiSecret');
  const curl = document.getElementById('agentApiCurl');
  if (!wrap || !input || !curl) return;
  input.value = token;
  curl.value = 'curl -H "Authorization: Bearer ' + token + '" \\\n  ' + location.origin + '/api/agent/v1/overview';
  wrap.hidden = false;
  input.focus();
  input.select();
}

function renderTokens(payload) {
  const host = document.getElementById('agentApiTokens');
  if (!host) return;
  const tokens = payload.tokens || [];
  if (!tokens.length) {
    host.innerHTML = '<div class="agent-empty">尚未生成令牌。</div>';
    return;
  }
  host.innerHTML = tokens.map(token => {
    const scopes = (token.scopes || []).map(id => SCOPES.find(item => item[0] === id)?.[1] || id).join(' · ');
    const status = token.status || 'active';
    const disabled = status === 'revoked';
    return `<div class="agent-token">
      <div class="agent-token-head">
        <span class="agent-token-label">${esc(token.label)}</span>
        <span class="agent-pill ${esc(status)}">${esc(status === 'active' ? '有效' : status === 'revoked' ? '已吊销' : '已过期')}</span>
      </div>
      <div class="agent-token-meta">前缀 <span class="agent-prefix">${esc(token.prefix)}</span> · scopes：${esc(scopes || '—')}</div>
      <div class="agent-token-meta">创建 ${esc(fmt(token.createdAt))} · 到期 ${esc(token.expiresAt ? fmt(token.expiresAt) : '永不过期')} · 最近使用 ${esc(token.lastUsedAt ? fmt(token.lastUsedAt) : '—')}</div>
      <div class="agent-actions"><button class="btn ghost" type="button" data-revoke="${esc(token.id)}" ${disabled ? 'disabled' : ''}>${disabled ? '已吊销' : '吊销令牌'}</button></div>
    </div>`;
  }).join('');
}

async function loadTokens() {
  const host = document.getElementById('agentApiTokens');
  if (!host) return;
  if (panelLoading) return;
  panelLoading = true;
  try {
    const payload = await api(API, {method: 'GET'});
    renderTokens(payload);
  } catch (error) {
    host.innerHTML = '<div class="agent-empty">读取令牌失败：' + esc(error.message) + '</div>';
    setMessage('令牌列表读取失败：' + error.message, true);
  } finally {
    panelLoading = false;
  }
}

async function generateToken() {
  const button = document.getElementById('agentApiGenerate');
  const label = String(document.getElementById('agentApiLabel')?.value || '').trim();
  const scopes = [...document.querySelectorAll('#agentApiScopes input:checked')].map(input => input.value);
  const expiresInDays = Number(document.getElementById('agentApiExpiry')?.value || 0);
  if (!label) return setMessage('请填令牌名称。', true);
  if (!scopes.length) return setMessage('至少选择一个权限。', true);
  if (button) { button.disabled = true; button.textContent = '生成中…'; }
  setMessage('');
  try {
    const payload = await api(API, {method: 'POST', body: JSON.stringify({label, scopes, expiresInDays})});
    showSecret(payload.token);
    setMessage('令牌已生成。完整令牌只在本次显示，请立即保存。');
    const labelInput = document.getElementById('agentApiLabel');
    if (labelInput) labelInput.value = '';
    await loadTokens();
  } catch (error) {
    setMessage('生成失败：' + error.message, true);
  } finally {
    if (button) { button.disabled = false; button.textContent = '生成令牌'; }
  }
}

async function revokeToken(id) {
  if (!id || !confirm('吊销后该令牌将立即失效，继续吗？')) return;
  setMessage('');
  try {
    await api(API + '/' + encodeURIComponent(id), {method: 'DELETE'});
    setMessage('令牌已吊销。');
    await loadTokens();
  } catch (error) {
    setMessage('吊销失败：' + error.message, true);
  }
}

function bindPanel() {
  const section = document.getElementById('agentApiSection');
  if (!section || section.dataset.bound === '1') return;
  section.dataset.bound = '1';
  section.querySelector('#agentApiGenerate')?.addEventListener('click', generateToken);
  section.querySelector('#agentApiTokens')?.addEventListener('click', event => {
    const button = event.target.closest('[data-revoke]');
    if (button) revokeToken(button.getAttribute('data-revoke'));
  });
  section.querySelector('#agentApiCopy')?.addEventListener('click', async () => {
    const input = document.getElementById('agentApiSecret');
    if (!input || !input.value) return;
    try {
      await navigator.clipboard.writeText(input.value);
      setMessage('已复制完整令牌。');
    } catch {
      input.focus();
      input.select();
      document.execCommand?.('copy');
      setMessage('请使用已选中的令牌手动复制。');
    }
  });
}

function inject() {
  const modal = document.getElementById('settingsModal');
  const body = document.getElementById('settingsBody');
  if (!modal || !body || !modal.open) return;
  if (document.getElementById('agentApiSection')) { bindPanel(); return; }
  style();
  const section = buildPanel();
  body.appendChild(section);
  bindPanel();
  loadTokens();
}

function boot() {
  const modal = document.getElementById('settingsModal');
  const body = document.getElementById('settingsBody');
  if (!modal || !body) return;
  style();
  new MutationObserver(() => inject()).observe(body, {childList: true});
  new MutationObserver(() => inject()).observe(modal, {attributes: true, attributeFilter: ['open']});
  modal.addEventListener('close', clearSecret);
  for (const id of ['sidebarSettings', 'btnSettings']) {
    const button = document.getElementById(id);
    if (button) button.addEventListener('click', () => setTimeout(inject, 80));
  }
  inject();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once: true});
else boot();
