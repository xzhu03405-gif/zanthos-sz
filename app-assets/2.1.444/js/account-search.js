/* Tactical account-list search. Reads the existing account cards and updates
   only their visibility; it does not call the API, change account state, or
   replace the existing status chips. */
const STRINGS = {
  zh: {
    searchLabel: '搜索账号',
    searchPlaceholder: '按账号名 / 平台 / UID / ID / 分组 / 标签 / 派采 / IP / 镜像 / 归属 / 置顶筛选',
    count: '显示 {visible} / {total} 个账号',
    empty: '没有匹配“{query}”的账号',
    recent: '最近搜索',
    recentClear: '清除',
    pinned: '置顶',
    recentUse: '再次搜索 {query}',
    clear: '清空搜索',
    batchSelect: '批量选择',
    batchExit: '退出批量',
    batchCount: '已选 {count} 个账号',
    selectAccount: '选择 {name}',
    copyUid: '复制 UID',
    copyName: '复制名称',
    selectAllVisible: '全选可见',
    clearSelection: '清除选择',
    batchEmpty: '请先选择账号',
    copied: '已复制 {count} 条',
    copyFailed: '复制失败，请手动选择文本',
    batchRegion: '批量选择操作',
  },
  'zh-TW': {
    searchLabel: '搜尋帳號',
    searchPlaceholder: '依帳號名 / 平台 / UID / ID / 分組 / 標籤 / 派採 / IP / 鏡像 / 歸屬 / 置頂篩選',
    count: '顯示 {visible} / {total} 個帳號',
    empty: '沒有符合「{query}」的帳號',
    recent: '最近搜尋',
    recentClear: '清除',
    pinned: '置頂',
    recentUse: '再次搜尋 {query}',
    clear: '清除搜尋',
    batchSelect: '批次選擇',
    batchExit: '退出批次',
    batchCount: '已選 {count} 個帳號',
    selectAccount: '選擇 {name}',
    copyUid: '複製 UID',
    copyName: '複製名稱',
    selectAllVisible: '全選可見',
    clearSelection: '清除選擇',
    batchEmpty: '請先選擇帳號',
    copied: '已複製 {count} 筆',
    copyFailed: '複製失敗，請手動選取文字',
    batchRegion: '批次選擇操作',
  },
  en: {
    searchLabel: 'Search accounts',
    searchPlaceholder: 'Filter by account, platform, UID, ID, group, tag, dispatch, IP, mirror, owner, or pinned',
    count: 'Showing {visible} of {total} accounts',
    empty: 'No accounts match “{query}”.',
    recent: 'Recent searches',
    recentClear: 'Clear',
    pinned: 'pinned',
    recentUse: 'Search again: {query}',
    clear: 'Clear search',
    batchSelect: 'Batch select',
    batchExit: 'Exit batch',
    batchCount: '{count} selected',
    selectAccount: 'Select {name}',
    copyUid: 'Copy UIDs',
    copyName: 'Copy names',
    selectAllVisible: 'Select all visible',
    clearSelection: 'Clear selection',
    batchEmpty: 'Select accounts first',
    copied: 'Copied {count} items',
    copyFailed: 'Copy failed; select the text manually',
    batchRegion: 'Batch selection actions',
  },
  vi: {
    searchLabel: 'Tìm tài khoản',
    searchPlaceholder: 'Lọc theo tài khoản, nền tảng, UID, ID, nhóm, thẻ, phân phối, IP, bản sao, chủ sở hữu hoặc ghim',
    count: 'Hiển thị {visible} / {total} tài khoản',
    empty: 'Không có tài khoản nào khớp với “{query}”.',
    recent: 'Tìm kiếm gần đây',
    recentClear: 'Xóa',
    pinned: 'ghim',
    recentUse: 'Tìm lại: {query}',
    clear: 'Xóa tìm kiếm',
    batchSelect: 'Chọn hàng loạt',
    batchExit: 'Thoát chọn hàng loạt',
    batchCount: 'Đã chọn {count} tài khoản',
    selectAccount: 'Chọn {name}',
    copyUid: 'Sao chép UID',
    copyName: 'Sao chép tên',
    selectAllVisible: 'Chọn tất cả đang hiển thị',
    clearSelection: 'Xóa lựa chọn',
    batchEmpty: 'Hãy chọn tài khoản trước',
    copied: 'Đã sao chép {count} mục',
    copyFailed: 'Sao chép thất bại; hãy chọn văn bản thủ công',
    batchRegion: 'Thao tác chọn hàng loạt',
  },
};

const SEARCH_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
let query = '';
let scheduled = false;
const MATCH_HIGHLIGHT = 'zanthos-account-match';
let batchMode = false;
let selectedAccounts = new Set();
let batchStatusTimer = 0;
let batchAnchorId = null;

function isEditableTarget(target) {
  return Boolean(target?.closest?.('input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"]'));
}

function language() {
  let raw = '';
  try {
    raw = String(document.documentElement.lang || localStorage.getItem('zanthos-language') || navigator.language || '').toLowerCase();
  } catch {
    raw = String(document.documentElement.lang || '').toLowerCase();
  }
  if (raw === 'zh-tw' || raw === 'zh-hk' || raw === 'zh-mo') return 'zh-TW';
  if (raw.startsWith('vi')) return 'vi';
  if (raw.startsWith('en')) return 'en';
  return 'zh';
}

function text(key, vars = {}) {
  const table = STRINGS[language()] || STRINGS.zh;
  let value = table[key] || STRINGS.zh[key] || key;
  for (const [name, replacement] of Object.entries(vars)) value = value.replaceAll('{' + name + '}', String(replacement));
  return value;
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function setText(node, value) {
  if (node && node.textContent !== value) node.textContent = value;
}

const RECENT_KEY = 'zanthos:account-search-recent:v1';
function recentQueries() {
  try {
    const value = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.trim()).slice(0, 5) : [];
  } catch { return []; }
}
function rememberQuery(value) {
  const normalized = String(value || '').trim().replace(/\s+/g, ' ');
  if (normalized.length < 2) return;
  try {
    const next = [normalized, ...recentQueries().filter(item => item !== normalized)].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
}
function renderRecent(box, hide) {
  const host = box?.querySelector('#tacticalAccountSearchRecent');
  if (!host) return;
  const list = recentQueries();
  const shouldShow = !hide && list.length > 0;
  if (host.hidden === shouldShow) host.hidden = !shouldShow;
  if (!shouldShow) return;
  const labelText = text('recent');
  const key = JSON.stringify([labelText, list]);
  if (host.dataset.recentKey === key) return;
  host.dataset.recentKey = key;
  host.setAttribute('aria-label', labelText);
  host.replaceChildren();
  const label = document.createElement('span');
  label.className = 'tactical-account-recent-label';
  label.textContent = text('recent');
  host.appendChild(label);
  for (const item of list) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tactical-account-recent-chip';
    button.textContent = item;
    button.title = text('recentUse', {query: item});
    button.addEventListener('click', () => {
      const input = box.querySelector('#tacticalAccountSearchInput');
      if (!input) return;
      rememberQuery(item);
      input.value = item;
      query = item;
      applyFilter(box);
      input.focus();
    });
    host.appendChild(button);
  }
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'tactical-account-recent-clear';
  clear.textContent = text('recentClear');
  clear.addEventListener('click', () => {
    try { localStorage.removeItem(RECENT_KEY); } catch {}
    host.replaceChildren();
    host.hidden = true;
    host.dataset.recentKey = '';
  });
  host.appendChild(clear);
}
function createSearchBox() {
  const box = document.createElement('div');
  box.id = 'tacticalAccountSearch';
  box.className = 'tactical-account-search';
  box.setAttribute('role', 'search');
  box.innerHTML = `
    <label class="tactical-account-search-label" for="tacticalAccountSearchInput">${text('searchLabel')}</label>
    <div class="tactical-account-search-field">
      ${SEARCH_ICON}
      <input id="tacticalAccountSearchInput" type="search" autocomplete="off" spellcheck="false" aria-keyshortcuts="/" placeholder="${text('searchPlaceholder')}">
    </div>
    <button type="button" class="tactical-account-search-reset" id="tacticalAccountSearchClear" hidden>${text('clear')}</button>
    <button type="button" class="tactical-account-batch-toggle" id="tacticalAccountBatchToggle" aria-pressed="false">${text('batchSelect')}</button>
    <span class="tactical-account-search-count" role="status" aria-live="polite" hidden></span>
    <p class="tactical-account-search-empty" role="status" hidden></p>
    <div class="tactical-account-search-recent" id="tacticalAccountSearchRecent" role="group" hidden></div>`;
  const input = box.querySelector('#tacticalAccountSearchInput');
  input.value = query;
  const label = box.querySelector('.tactical-account-search-label');
  label.textContent = text('searchLabel');
  input.setAttribute('aria-label', text('searchLabel'));
  input.placeholder = text('searchPlaceholder');
  box.querySelector('.tactical-account-search-label').textContent = text('searchLabel');
  return box;
}

function updateCopy(box) {
  const input = box.querySelector('#tacticalAccountSearchInput');
  if (!input) return;
  const label = box.querySelector('.tactical-account-search-label');
  const clear = box.querySelector('#tacticalAccountSearchClear');
  setText(label, text('searchLabel'));
  input.setAttribute('aria-label', text('searchLabel'));
  input.placeholder = text('searchPlaceholder');
  setText(clear, text('clear'));
  renderRecent(box, Boolean(input.value.trim()));
  const batchToggle = box.querySelector('#tacticalAccountBatchToggle');
  if (batchToggle) {
    setText(batchToggle, batchMode ? text('batchExit') : text('batchSelect'));
    batchToggle.setAttribute('aria-pressed', String(batchMode));
  }
}

function cardHaystack(card) {
  const name = card.querySelector('.acc-name')?.textContent || '';
  const context = card.querySelector('.account-context')?.textContent || '';
  const tags = card.querySelector('.account-tags')?.textContent || '';
  const badges = [...card.querySelectorAll('.acc-top .badge')].map(e => e.textContent || '').join(' ');
  const pinButton = card.querySelector('[data-account-pin]');
  const pinned = pinButton?.getAttribute('aria-pressed') === 'true' ? (pinButton.textContent || '') + ' ' + text('pinned') : '';
  const idValue = card.dataset.accountId || '';
  const idToken = idValue ? 'id=' + idValue : '';
  const uidValue = card.dataset.accountUid || accountUid(card);
  const uidToken = uidValue ? 'uid=' + uidValue : '';
  return normalize([name, context, tags, badges, card.dataset.accountPlatform || '', idValue, idToken, uidToken, pinned].join(' '));
}

function visibleAccountCards() {
  return Array.from(document.querySelectorAll('.account-management-grid .acc-card:not(.tactical-account-filtered)'));
}

function focusAccountCard(card) {
  if (!card) return;
  if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '-1');
  card.focus();
}

function ensureAccountCardFocusability() {
  document.querySelectorAll('.account-management-grid .acc-card').forEach(card => {
    if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '-1');
  });
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function clearAccountMatchHighlight() {
  try { globalThis.CSS?.highlights?.delete(MATCH_HIGHLIGHT); } catch {}
}

function highlightAccountMatches(rawTokens) {
  try {
    const tokens = [...new Set(rawTokens.map(token => token.toLowerCase()))].filter(Boolean).sort((a, b) => b.length - a.length);
    if (!tokens.length || !globalThis.CSS?.highlights || typeof globalThis.Highlight !== 'function') {
      clearAccountMatchHighlight();
      return;
    }
    const pattern = new RegExp(tokens.map(escapeRegExp).join('|'), 'giu');
    const ranges = [];
    for (const card of visibleAccountCards()) {
      for (const field of card.querySelectorAll('.acc-name, .account-context, .account-tags')) {
        const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const value = node.nodeValue || '';
          if (!value) continue;
          pattern.lastIndex = 0;
          let match;
          while ((match = pattern.exec(value))) {
            if (!match[0]) { pattern.lastIndex += 1; continue; }
            const range = document.createRange();
            range.setStart(node, match.index);
            range.setEnd(node, match.index + match[0].length);
            ranges.push(range);
          }
        }
      }
    }
    if (ranges.length) globalThis.CSS.highlights.set(MATCH_HIGHLIGHT, new globalThis.Highlight(...ranges));
    else clearAccountMatchHighlight();
  } catch {
    clearAccountMatchHighlight();
  }
}

function accountName(card) {
  return card.querySelector('.acc-name')?.textContent?.trim() || '';
}

function accountUid(card) {
  const value = card.querySelector('.account-context span[translate="no"]')?.textContent?.trim() || '';
  return value === '—' ? '' : value;
}

function createBatchBar() {
  const bar = document.createElement('div');
  bar.id = 'tacticalAccountBatchBar';
  bar.className = 'tactical-account-batch';
  bar.hidden = true;
  bar.setAttribute('role', 'region');
  bar.innerHTML = `
    <span class="tactical-account-batch-count" role="status" aria-live="polite"></span>
    <button type="button" class="tactical-account-batch-btn" data-batch-copy="uid"></button>
    <button type="button" class="tactical-account-batch-btn" data-batch-copy="name"></button>
    <button type="button" class="tactical-account-batch-btn" data-batch-selectall></button>
    <button type="button" class="tactical-account-batch-btn" data-batch-clear></button>
    <span class="tactical-account-batch-status" role="status" aria-live="polite"></span>
    <button type="button" class="tactical-account-batch-btn tactical-account-batch-exit" data-batch-exit aria-label="" title="">×</button>`;
  return bar;
}

function updateBatchUI() {
  const box = document.getElementById('tacticalAccountSearch');
  const toggle = box?.querySelector('#tacticalAccountBatchToggle');
  if (toggle) {
    setText(toggle, batchMode ? text('batchExit') : text('batchSelect'));
    toggle.setAttribute('aria-pressed', String(batchMode));
  }
  const bar = document.getElementById('tacticalAccountBatchBar');
  if (!bar) return;
  bar.hidden = !batchMode;
  bar.setAttribute('aria-label', text('batchRegion'));
  bar.querySelectorAll('[data-batch-copy="uid"]').forEach(el => setText(el, text('copyUid')));
  bar.querySelectorAll('[data-batch-copy="name"]').forEach(el => setText(el, text('copyName')));
  bar.querySelectorAll('[data-batch-selectall]').forEach(el => setText(el, text('selectAllVisible')));
  bar.querySelectorAll('[data-batch-clear]').forEach(el => setText(el, text('clearSelection')));
  bar.querySelectorAll('[data-batch-exit]').forEach(el => { const label = text('batchExit'); el.setAttribute('aria-label', label); el.title = label; });
  setText(bar.querySelector('.tactical-account-batch-count'), text('batchCount', {count: selectedAccounts.size}));
  bar.querySelectorAll('[data-batch-copy], [data-batch-clear]').forEach(button => { button.disabled = selectedAccounts.size === 0; });
  const selectAll = bar.querySelector('[data-batch-selectall]');
  if (selectAll) selectAll.disabled = visibleAccountCards().length === 0;
}

function setBatchStatus(message) {
  if (batchStatusTimer) { clearTimeout(batchStatusTimer); batchStatusTimer = 0; }
  const status = document.querySelector('#tacticalAccountBatchBar .tactical-account-batch-status');
  if (!status) return;
  setText(status, message || '');
  if (message) {
    batchStatusTimer = setTimeout(() => {
      const current = document.querySelector('#tacticalAccountBatchBar .tactical-account-batch-status');
      if (current) setText(current, '');
      batchStatusTimer = 0;
    }, 2600);
  }
}

async function copyText(value) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {}
  let area = null;
  const previous = document.activeElement;
  try {
    area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    area.style.top = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    if (area && area.parentNode) area.parentNode.removeChild(area);
    if (previous && typeof previous.focus === 'function') { try { previous.focus(); } catch {} }
  }
}

async function copySelection(kind) {
  const values = [];
  for (const card of document.querySelectorAll('.account-management-grid .acc-card')) {
    if (!selectedAccounts.has(card.dataset.accountId)) continue;
    const value = kind === 'uid' ? accountUid(card) : accountName(card);
    if (value) values.push(value);
  }
  if (!values.length) { setBatchStatus(text('batchEmpty')); return; }
  const ok = await copyText(values.join('\n'));
  setBatchStatus(ok ? text('copied', {count: values.length}) : text('copyFailed'));
}

function ensureBatchBar(box) {
  let bar = document.getElementById('tacticalAccountBatchBar');
  if (!bar || !bar.isConnected) {
    bar = createBatchBar();
    box.insertAdjacentElement('afterend', bar);
  } else if (bar.previousElementSibling !== box) {
    box.insertAdjacentElement('afterend', bar);
  }
  updateBatchUI();
}

function ensureBatchControls() {
  const cards = Array.from(document.querySelectorAll('.account-management-grid .acc-card'));
  if (!batchMode) {
    document.querySelectorAll('.tactical-account-select').forEach(node => node.remove());
    selectedAccounts.clear();
    batchAnchorId = null;
    updateBatchUI();
    return;
  }
  const ids = new Set(cards.map(card => card.dataset.accountId || '').filter(Boolean));
  for (const id of [...selectedAccounts]) if (!ids.has(id)) selectedAccounts.delete(id);
  if (batchAnchorId && !ids.has(batchAnchorId)) batchAnchorId = null;
  for (const card of cards) {
    const id = card.dataset.accountId || '';
    let control = card.querySelector('.tactical-account-select');
    if (!control) {
      control = document.createElement('button');
      control.type = 'button';
      control.className = 'tactical-account-select';
      control.setAttribute('role', 'checkbox');
      control.setAttribute('aria-checked', 'false');
      const top = card.querySelector('.acc-top') || card;
      top.insertBefore(control, top.firstChild);
    }
    const selected = selectedAccounts.has(id);
    control.dataset.accountId = id;
    control.setAttribute('aria-checked', String(selected));
    control.setAttribute('aria-label', text('selectAccount', {name: accountName(card) || id || '—'}));
    setText(control, selected ? '✓' : '');
  }
  updateBatchUI();
}

function selectAllVisibleAccounts() {
  const cards = visibleAccountCards();
  if (!cards.length) return;
  for (const card of cards) {
    if (card.dataset.accountId) selectedAccounts.add(card.dataset.accountId);
  }
  setBatchStatus('');
  ensureBatchControls();
}

function toggleSelectAllVisibleAccounts() {
  const cards = visibleAccountCards();
  if (!cards.length) return;
  if (cards.every(card => selectedAccounts.has(card.dataset.accountId || ''))) {
    clearBatchSelection();
    return;
  }
  selectAllVisibleAccounts();
}

function selectRangeTo(card) {
  const cards = visibleAccountCards();
  const targetIndex = cards.indexOf(card);
  const anchorIndex = cards.findIndex(item => (item.dataset.accountId || '') === batchAnchorId);
  if (targetIndex < 0 || anchorIndex < 0) { toggleAccountSelection(card); return; }
  const start = Math.min(anchorIndex, targetIndex);
  const end = Math.max(anchorIndex, targetIndex);
  for (let index = start; index <= end; index += 1) {
    const id = cards[index].dataset.accountId;
    if (id) selectedAccounts.add(id);
  }
  setBatchStatus('');
  ensureBatchControls();
}

function toggleAccountSelection(card) {
  const id = card?.dataset?.accountId;
  if (!id) return;
  if (selectedAccounts.has(id)) selectedAccounts.delete(id);
  else selectedAccounts.add(id);
  batchAnchorId = id;
  setBatchStatus('');
  ensureBatchControls();
}

function clearBatchSelection() {
  selectedAccounts.clear();
  batchAnchorId = null;
  setBatchStatus('');
  ensureBatchControls();
}

function toggleBatchMode() {
  batchMode = !batchMode;
  if (!batchMode) { selectedAccounts.clear(); batchAnchorId = null; }
  setBatchStatus('');
  ensure();
}

function applyFilter(box) {
  const grid = document.querySelector('.account-management-grid');
  const input = box.querySelector('#tacticalAccountSearchInput');
  if (!grid || !input) return;
  const cards = Array.from(grid.querySelectorAll('.acc-card'));
  const tokens = normalize(input.value).split(' ').filter(Boolean);
  const rawTokens = String(input.value || '').trim().split(/\s+/).filter(Boolean);
  let visible = 0;
  for (const card of cards) {
    const haystack = cardHaystack(card);
    const matches = tokens.every(token => haystack.includes(token));
    card.classList.toggle('tactical-account-filtered', !matches);
    if (matches) visible += 1;
  }
  const count = box.querySelector('.tactical-account-search-count');
  const empty = box.querySelector('.tactical-account-search-empty');
  const clear = box.querySelector('#tacticalAccountSearchClear');
  const hasQuery = tokens.length > 0;
  const showCount = hasQuery && cards.length > 0;
  if (clear) clear.hidden = !hasQuery;
  count.hidden = !showCount;
  setText(count, showCount ? text('count', {visible, total: cards.length}) : '');
  const noMatch = hasQuery && cards.length > 0 && visible === 0;
  empty.hidden = !noMatch;
  setText(empty, noMatch ? text('empty', {query: input.value.trim()}) : '');
  highlightAccountMatches(rawTokens);
  renderRecent(box, hasQuery);
  updateBatchUI();
}

function ensure() {
  if (!document.body) return;
  const filters = document.getElementById('accountFilters');
  if (!filters) return;
  const heading = filters.closest('.account-list-heading') || filters.parentElement;
  if (!heading) return;
  let box = document.getElementById('tacticalAccountSearch');
  if (!box || !box.isConnected) {
    box = createSearchBox();
    heading.insertAdjacentElement('afterend', box);
  }
  updateCopy(box);
  query = box.querySelector('#tacticalAccountSearchInput')?.value || '';
  ensureAccountCardFocusability();
  ensureBatchBar(box);
  applyFilter(box);
  ensureBatchControls();
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    ensure();
  });
}

function start() {
  document.addEventListener('input', event => {
    if (event.target?.id !== 'tacticalAccountSearchInput') return;
    query = event.target.value || '';
    const box = event.target.closest('.tactical-account-search');
    if (box) applyFilter(box);
  });
  document.addEventListener('change', event => {
    if (event.target?.id === 'tacticalAccountSearchInput') rememberQuery(event.target.value);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.target?.id !== 'tacticalAccountSearchInput') return;
    rememberQuery(event.target.value);
    const box = event.target.closest('.tactical-account-search');
    if (box) renderRecent(box, Boolean(event.target.value.trim()));
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.target?.id !== 'tacticalAccountSearchInput') return;
    if (event.target.value) {
      event.preventDefault();
      event.stopPropagation();
      event.target.value = '';
      query = '';
      const box = event.target.closest('.tactical-account-search');
      if (box) applyFilter(box);
      return;
    }
    if (!batchMode) return;
    event.preventDefault();
    event.stopPropagation();
    if (selectedAccounts.size) { clearBatchSelection(); return; }
    toggleBatchMode();
    document.getElementById('tacticalAccountBatchToggle')?.focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (isEditableTarget(event.target)) return;
    if (document.querySelector('dialog[open], .modal.open')) return;
    const input = document.getElementById('tacticalAccountSearchInput');
    if (!input || !input.isConnected || input.hidden || input.getClientRects().length === 0) return;
    event.preventDefault();
    input.focus();
    try { input.select(); } catch {}
  });
  document.addEventListener('keydown', event => {
    if (!batchMode || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector('dialog[open]:not(#runtimeRecovery), .modal.open')) return;
    const active = document.activeElement;
    if (active?.classList?.contains('acc-card') && [' ', 'Spacebar', 'x', 'X'].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      toggleAccountSelection(active);
    }
  });
  document.addEventListener('keydown', event => {
    if (!batchMode || event.isComposing || event.altKey) return;
    if (!(event.ctrlKey || event.metaKey) || (event.key !== 'a' && event.key !== 'A')) return;
    if (isEditableTarget(event.target)) return;
    if (document.querySelector('dialog[open]:not(#runtimeRecovery), .modal.open')) return;
    if (!visibleAccountCards().length) return;
    event.preventDefault();
    toggleSelectAllVisibleAccounts();
  });
  document.addEventListener('keydown', event => {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector('dialog[open], .modal.open')) return;
    const input = document.getElementById('tacticalAccountSearchInput');
    const active = document.activeElement;
    if (event.target === input && event.key === 'ArrowDown') {
      const cards = visibleAccountCards();
      if (!cards.length) return;
      event.preventDefault();
      focusAccountCard(cards[0]);
      return;
    }
    if (!active?.classList?.contains('acc-card')) return;
    const cards = visibleAccountCards();
    const index = cards.indexOf(active);
    if (index < 0) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (batchMode) {
        if (selectedAccounts.size) { clearBatchSelection(); return; }
        toggleBatchMode();
        document.getElementById('tacticalAccountBatchToggle')?.focus();
        return;
      }
      if (input) { input.focus(); try { input.select(); } catch {} }
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    if (batchMode && event.shiftKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      if (!batchAnchorId || !cards.some(card => (card.dataset.accountId || '') === batchAnchorId)) {
        batchAnchorId = active.dataset.accountId || null;
      }
      const target = event.key === 'ArrowDown'
        ? Math.min(cards.length - 1, index + 1)
        : Math.max(0, index - 1);
      event.preventDefault();
      if (target !== index) {
        selectRangeTo(cards[target]);
        focusAccountCard(cards[target]);
      }
      return;
    }
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? cards.length - 1 :
      event.key === 'ArrowDown' ? Math.min(cards.length - 1, index + 1) : Math.max(0, index - 1);
    event.preventDefault();
    if (next !== index) focusAccountCard(cards[next]);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented || !batchMode) return;
    if (document.querySelector('dialog[open]:not(#runtimeRecovery), .modal.open')) return;
    const target = event.target;
    if (target && target.id !== 'tacticalAccountSearchInput' && isEditableTarget(target)) return;
    event.preventDefault();
    event.stopPropagation();
    if (selectedAccounts.size) { clearBatchSelection(); return; }
    toggleBatchMode();
    document.getElementById('tacticalAccountBatchToggle')?.focus();
  });

  document.addEventListener('click', event => {
    const target = event.target;
    if (!target?.closest) return;
    if (target.closest('#tacticalAccountBatchToggle')) { toggleBatchMode(); return; }
    const copyButton = target.closest('[data-batch-copy]');
    if (copyButton) { copySelection(copyButton.getAttribute('data-batch-copy')); return; }
    if (target.closest('[data-batch-selectall]')) { selectAllVisibleAccounts(); return; }
    if (target.closest('[data-batch-clear]')) { clearBatchSelection(); return; }
    if (target.closest('[data-batch-exit]')) { toggleBatchMode(); document.getElementById('tacticalAccountBatchToggle')?.focus(); return; }
    const select = target.closest('.tactical-account-select');
    if (select) {
      const card = select.closest('.acc-card');
      if (card) {
        if (event.shiftKey && batchMode) selectRangeTo(card);
        else toggleAccountSelection(card);
        batchAnchorId = card.dataset.accountId || null;
      }
    }
  });
  document.addEventListener('click', event => {
    if (event.target?.id !== 'tacticalAccountSearchClear') return;
    const box = event.target.closest('.tactical-account-search');
    const input = box?.querySelector('#tacticalAccountSearchInput');
    if (!box || !input) return;
    input.value = '';
    query = '';
    applyFilter(box);
    input.focus();
  });
  window.addEventListener('zanthos:language-changed', schedule);
  const view = document.getElementById('view') || document.body;
  new MutationObserver(schedule).observe(view, {childList: true, subtree: true});
  schedule();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
else start();
