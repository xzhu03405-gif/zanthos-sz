// Visible disabled/duplicate account governance for the account status page.
// The renderer bundle still owns cards and actions; this module only adds
// non-destructive distinction, notices, and a collapsed disabled section.
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const fmtTime = value => {
    const ms = Number(value) || Date.parse(String(value || '')) || 0;
    return ms ? new Date(ms).toLocaleString('zh-CN', {hour12: false}) : '未知';
  };
  const platformLabel = p => ({bilibili:'B站',douyin:'抖音',kuaishou:'快手',youtube:'YouTube',tiktok:'TikTok',facebook:'Facebook',instagram:'Instagram',xiaohongshu:'小红书',weibo:'微博',toutiao:'头条',wechat:'视频号',weixin:'视频号'}[String(p||'').toLowerCase()] || p || '未知平台');
  const sourceText = value => {
    const v = String(value || '');
    if (!v) return '未记录（旧数据）';
    if (v === 'local') return '本机操作';
    if (v.startsWith('peer:')) return `对端同步（${v.slice(5)}）`;
    return v;
  };
  const disabledText = a => {
    const by = a.disabledBy ? a.disabledBy : '未记录（旧数据）';
    return `已停用，不参与采集与异常统计；停用时间：${fmtTime(a.disabledAt || a.updatedAt)}；操作者：${by}；来源：${sourceText(a.disableSource)}。`;
  };
  const keepScore = a => (a.enabled !== false ? 1e15 : 0) + (a.latest?.ok === true ? 1e12 : 0) + (Number(a.latest?.ts) || 0) * 1e3 + (Date.parse(a.createdAt || '') || 0);
  const duplicateGroups = accounts => {
    const map = new Map();
    for (const a of accounts) {
      if (!a || a.role === 'benchmark') continue;
      const uid = String(a.uid || '').trim().toLowerCase();
      if (!uid) continue;
      const key = `${String(a.platform||'').toLowerCase()}\u0000${uid}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(a);
    }
    return [...map.values()].filter(rows => rows.length > 1).map(rows => {
      const best = [...rows].sort((a,b) => keepScore(b) - keepScore(a))[0];
      return {rows, best};
    });
  };
  let busy = false;
  const enhance = async () => {
    if (busy) return;
    const view = document.getElementById('view');
    if (!view || !view.querySelector('#accountFilters') || view.querySelector('[data-account-governance]')) return;
    busy = true;
    try {
      const [accountResponse, alertResponse] = await Promise.all([
        fetch('/api/accounts', {credentials:'include', cache:'no-store'}),
        fetch('/api/alerts', {credentials:'include', cache:'no-store'}).catch(() => null),
      ]);
      if (!accountResponse.ok) return;
      const accountData = await accountResponse.json().catch(() => ({}));
      const alerts = alertResponse && alertResponse.ok ? ((await alertResponse.json().catch(() => ({}))).alerts || []) : [];
      if (!view.isConnected || !view.querySelector('#accountFilters') || view.querySelector('[data-account-governance]')) return;
      const accounts = Array.isArray(accountData.accounts) ? accountData.accounts : [];
      const disabled = accounts.filter(a => a && a.enabled === false && a.role !== 'benchmark');
      const duplicates = duplicateGroups(accounts);
      const marker = document.createElement('span');
      marker.setAttribute('data-account-governance','1');
      marker.hidden = true;
      const heading = view.querySelector('.account-list-heading');
      if (heading) heading.parentNode.insertBefore(marker, heading); else view.prepend(marker);

      if (disabled.length || duplicates.length) {
        const parts = [];
        if (disabled.length) {
          const latest = disabled.sort((a,b) => (Date.parse(b.disabledAt || b.updatedAt || '') || 0) - (Date.parse(a.disabledAt || a.updatedAt || '') || 0));
          const alertsForDisabled = alerts.filter(a => a && a.type === 'account_disabled').slice(0,3);
          parts.push(`<aside class="section compact-help" data-disabled-summary>
            <div class="ip-heading"><h3>停用提醒 / 不采集账号</h3><span class="badge">${disabled.length} 个已停用</span></div>
            <p class="desc">已停用账号不参与采集，也不计入“需要处理/异常”；卡片已折叠在页面下方“已停用 / 不采集”。</p>
            <p class="hint" data-disabled-names>${disabled.slice(0,12).map(a => `${esc(platformLabel(a.platform))}·${esc(a.name || a.uid || a.id)}（${esc(fmtTime(a.disabledAt || a.updatedAt))}）`).join('、')}${disabled.length > 12 ? ' 等' : ''}</p>
            ${alertsForDisabled.length ? `<div data-disabled-alert-list>${alertsForDisabled.map(a => `<p class="hint" data-disabled-alert>${esc(a.title || '账号已停用')} · ${esc(fmtTime(a.ts))}<br>${esc(String(a.text || '').replace(/\s+/g,' ').slice(0,260))}</p>`).join('')}</div>` : ''}
          </aside>`);
        }
        if (duplicates.length) {
          const rows = duplicates.map(group => `<div class="hint" data-duplicate-group>${group.rows.map(a => {
            const selected = a.id === group.best.id;
            return `<span data-duplicate-account>${esc(platformLabel(a.platform))} ${esc(a.name || a.uid || a.id)} <code>${esc(String(a.id).slice(0,8))}</code> · ${a.enabled === false ? '已停用' : '采集中'}${selected ? ' · <b>建议保留</b>' : ' · 建议停用重复采集/归档'}</span>`;
          }).join('；')}</div>`).join('');
          parts.push(`<details class="section compact-help" data-duplicate-accounts><summary>重复账号（${duplicates.length} 组，仅标记，未自动删除/停用）</summary><p class="hint">同 platform+uid；建议保留最新且采集中、或与当前归属一致的一条；其余停用重复采集或归档，需人工确认。</p>${rows}</details>`);
        }
        const anchor = view.querySelector('.account-list-heading');
        if (anchor) anchor.insertAdjacentHTML('beforebegin', parts.join(''));
      }

      if (disabled.length) {
        const cards = [...view.querySelectorAll('[data-account-id]')];
        const byId = new Map(accounts.map(a => [String(a.id), a]));
        const disabledCards = [];
        for (const card of cards) {
          const account = byId.get(String(card.dataset.accountId || ''));
          if (!account || account.enabled !== false) continue;
          card.dataset.accountDisabled = 'true';
          card.classList.add('account-disabled');
          card.querySelectorAll('.acc-top .badge').forEach(b => {
            if (!b.matches('[data-mirror-badge],[data-owner-missing-badge],[data-account-disabled-badge]')) { b.hidden = true; b.style.display = 'none'; }
          });
          if (!card.querySelector('[data-account-disabled-badge]')) {
            const name = card.querySelector('.acc-name');
            if (name) name.insertAdjacentHTML('afterend', '<span class="badge" data-account-disabled-badge>已停用</span>');
          }
          card.querySelectorAll('.acc-metrics,.sparkline,[data-collection-freshness],[data-collection-paused-note],[data-collection-delayed],[data-collection-delayed-note],[data-collection-retry],[data-verification-wait],[data-weibo-sample-gap],[data-weibo-monitoring],.status-line,.acc-warn,details').forEach(el => { el.hidden = true; el.style.display = 'none'; });
          const refresh = card.querySelector('[data-act="refresh"]');
          if (refresh) { refresh.hidden = true; refresh.style.display = 'none'; }
          const footFirst = card.querySelector('.acc-foot > span:first-child');
          if (footFirst) { footFirst.hidden = true; footFirst.style.display = 'none'; }
          if (!card.querySelector('[data-account-disabled-note]')) {
            const note = document.createElement('p');
            note.className = 'status-line';
            note.setAttribute('data-account-disabled-note','1');
            note.textContent = disabledText(account);
            card.querySelector('.acc-top')?.insertAdjacentElement('afterend', note);
          }
          disabledCards.push(card);
        }
        if (disabledCards.length) {
          const grid = view.querySelector('.account-management-grid');
          if (grid) {
            const details = document.createElement('details');
            details.setAttribute('data-disabled-accounts','1');
            details.className = 'section compact-help';
            details.innerHTML = `<summary>已停用 / 不采集（${disabled.length}）— 默认折叠；展开后仍可编辑或重新启用</summary><div class="account-management-grid"></div>`;
            grid.insertAdjacentElement('afterend', details);
            const target = details.querySelector('.account-management-grid');
            disabledCards.forEach(card => target.appendChild(card));
          }
        }
      }
    } catch (_) {
      // Governance UI must never block the account page.
    } finally {
      busy = false;
    }
  };
  const schedule = () => setTimeout(enhance, 80);
  const observer = new MutationObserver(() => {
    const view = document.getElementById('view');
    if (view && view.querySelector('#accountFilters') && !view.querySelector('[data-account-governance]')) schedule();
  });
  observer.observe(document.getElementById('view') || document.body, {childList:true, subtree:true});
  if (document.getElementById('view')) observer.observe(document.body, {childList:true, subtree:true});
  schedule();
})();
