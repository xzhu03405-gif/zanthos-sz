const READONLY_ACTIONS = ['edit', 'del', 'refresh', 'douyin-verify-target'];
const labels = {
  zh: { badge: '只读镜像', title: '只读镜像，只能由来源节点修改', ownerMissing: '归属待确认', ownerTitle: '来源节点未找到本地归属用户', collect: '派采', collectPaused: '派采暂停', collectTitle: '采集调度节点 / 固定出口（由来源节点维护）', pin: '置顶', unpin: '取消置顶' },
  'zh-TW': { badge: '唯讀鏡像', title: '唯讀鏡像，只能由來源節點修改', ownerMissing: '歸屬待確認', ownerTitle: '來源節點找不到本機歸屬使用者', collect: '派採', collectPaused: '派採暫停', collectTitle: '採集調度節點 / 固定出口（由來源節點維護）', pin: '置頂', unpin: '取消置頂' },
  en: { badge: 'Read-only mirror', title: 'Read-only mirror; can only be changed on the source node', ownerMissing: 'Owner unresolved', ownerTitle: 'No matching local owner user for the source node', collect: 'Dispatch', collectPaused: 'Dispatch paused', collectTitle: 'Collection node / fixed egress profile (maintained on the source node)', pin: 'Pin', unpin: 'Unpin' },
  vi: { badge: 'Bản sao chỉ đọc', title: 'Bản sao chỉ đọc; chỉ có thể thay đổi tại node nguồn', ownerMissing: 'Chưa xác định chủ sở hữu', ownerTitle: 'Không tìm thấy người dùng sở hữu cục bộ từ node nguồn', collect: 'Điều phối', collectPaused: 'Tạm dừng điều phối', collectTitle: 'Node thu thập / hồ sơ egress cố định (do node nguồn quản lý)', pin: 'Ghim', unpin: 'Bỏ ghim' },
};
function ensureStyle() {
  if (document.getElementById('zanthos-mirror-ui-style')) return;
  const style = document.createElement('style');
  style.id = 'zanthos-mirror-ui-style';
  style.textContent = '.acc-card.tactical-owner-missing .acc-top{flex-wrap:wrap}.acc-card [data-owner-missing-badge],.acc-card [data-collect-badge]{max-width:100%;white-space:normal;overflow-wrap:anywhere;word-break:break-word;line-height:1.3}.tactical-pin-btn[aria-pressed="true"]{color:#f5a524;border-color:color-mix(in srgb,#f5a524 45%,var(--line))}';
  document.head.appendChild(style);
}
let mirrorMap = new Map();
let fetching = null;
let scheduled = 0;
function labelsForLanguage() {
  const lang = String(document.documentElement.lang || localStorage.getItem('zanthos-language') || 'zh');
  if (lang.toLowerCase().startsWith('zh-tw') || lang.toLowerCase().startsWith('zh-hk')) return labels['zh-TW'];
  if (lang.toLowerCase().startsWith('en')) return labels.en;
  if (lang.toLowerCase().startsWith('vi')) return labels.vi;
  return labels.zh;
}
function originLabel(origin) {
  const value = String(origin || '').trim().toLowerCase();
  if (value === 'vn') return 'VN';
  if (value === 'shenzhen') return 'SZ';
  if (value === 'thailand-node') return 'TH';
  return value ? value.toUpperCase() : '—';
}
async function refreshMirrorMap() {
  if (fetching) return fetching;
  fetching = fetch('/api/accounts', {credentials: 'same-origin', cache: 'no-store', headers: {Accept: 'application/json'}})
    .then(async response => {
      if (!response.ok) return;
      const data = await response.json().catch(() => null);
      if (!Array.isArray(data?.accounts)) return;
      const next = new Map();
      for (const account of data.accounts) if (account?.id) next.set(String(account.id), account);
      mirrorMap = next;
    })
    .catch(() => {})
    .finally(() => { fetching = null; });
  return fetching;
}
function collectBadgeText(account, lang) {
  const node = String(account?.collectNode || '').trim().toLowerCase();
  const profile = String(account?.collectIpProfile || '').trim();
  if (!node && !profile) return null;
  if (['skip', 'none', 'paused'].includes(node)) return lang.collectPaused;
  const parts = [lang.collect];
  if (node) parts.push(originLabel(node));
  if (profile) parts.push(profile);
  return parts.join(' · ');
}
function setTextIfChanged(node, value) {
  if (node && node.textContent !== value) node.textContent = value;
}
function setTitleIfChanged(node, value) {
  if (node && node.title !== value) node.title = value;
}
function applyCollectBadge(card, account, lang) {
  const text = collectBadgeText(account, lang);
  if (!text) return;
  let badge = card.querySelector('[data-collect-badge]');
  if (!badge) {
    badge = document.createElement('span');
    badge.className = 'badge';
    badge.dataset.collectBadge = '';
    const top = card.querySelector('.acc-top');
    if (top) top.appendChild(badge); else card.prepend(badge);
  }
  setTitleIfChanged(badge, lang.collectTitle);
  setTextIfChanged(badge, text);
}
const PIN_KEY = 'zanthos:account-pins:v1';
let pinnedAccounts = null;
function pinnedSet() {
  if (pinnedAccounts) return pinnedAccounts;
  try {
    const value = JSON.parse(localStorage.getItem(PIN_KEY) || '[]');
    pinnedAccounts = new Set(Array.isArray(value) ? value.filter(item => typeof item === 'string') : []);
  } catch { pinnedAccounts = new Set(); }
  return pinnedAccounts;
}
function savePinned() {
  try { localStorage.setItem(PIN_KEY, JSON.stringify([...pinnedSet()])); } catch {}
}
function applyPinButton(card, account, lang) {
  const id = String(account?.id || '');
  if (!id) return;
  const actions = card.querySelector('.acc-foot .actions') || card.querySelector('.actions');
  if (!actions) return;
  let button = card.querySelector('[data-account-pin]');
  if (!button) {
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'mini-btn tactical-pin-btn';
    button.dataset.accountPin = '';
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const set = pinnedSet();
      if (set.has(id)) set.delete(id); else set.add(id);
      savePinned();
      const currentLanguage = labelsForLanguage();
      for (const item of document.querySelectorAll('.account-management-grid .acc-card[data-account-id]')) {
        const row = mirrorMap.get(String(item.dataset.accountId || ''));
        if (row) applyPinButton(item, row, currentLanguage);
      }
      applyPinnedOrder();
    });
    actions.prepend(button);
  }
  const on = pinnedSet().has(id);
  button.setAttribute('aria-pressed', String(on));
  const label = on ? lang.unpin : lang.pin;
  setTextIfChanged(button, label);
  setTitleIfChanged(button, label);
}
function applyPinnedOrder() {
  const set = pinnedSet();
  for (const grid of document.querySelectorAll('.account-management-grid')) {
    const cards = [...grid.children].filter(child => child.matches?.('.acc-card[data-account-id]'));
    if (!cards.length) continue;
    cards.forEach((card, index) => {
      if (card.dataset.accountBaseIndex === undefined) card.dataset.accountBaseIndex = String(index);
    });
    const baseIndex = card => {
      const value = Number(card.dataset.accountBaseIndex);
      return Number.isFinite(value) ? value : 999999;
    };
    const pinned = cards.filter(card => set.has(String(card.dataset.accountId || ''))).sort((a, b) => baseIndex(a) - baseIndex(b));
    const others = cards.filter(card => !set.has(String(card.dataset.accountId || ''))).sort((a, b) => baseIndex(a) - baseIndex(b));
    const desired = [...pinned, ...others];
    if (desired.some((card, index) => cards[index] !== card)) {
      for (const card of desired) grid.appendChild(card);
    }
  }
  for (const card of document.querySelectorAll('.account-management-grid .acc-card[data-account-id]')) {
    const next = set.has(String(card.dataset.accountId || '')) ? '-1' : '';
    if (card.style.order !== next) card.style.order = next;
  }
}
function applyMirrors() {
  const lang = labelsForLanguage();
  const cards = [...document.querySelectorAll('.acc-card[data-account-id]')];
  if (!cards.length) return;
  ensureStyle();
  for (const card of cards) {
    const account = mirrorMap.get(String(card.dataset.accountId || ''));
    if (!account) continue;
    card.dataset.accountUid = account.uid || '';
    applyCollectBadge(card, account, lang);
    applyPinButton(card, account, lang);
    if (account.mirror !== true) continue;
    card.classList.add('mirror-readonly');
    if (!card.querySelector('[data-mirror-badge]')) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.dataset.mirrorBadge = '';
      badge.title = lang.title;
      badge.textContent = `${lang.badge} · ${originLabel(account.originNode)}`;
      const top = card.querySelector('.acc-top');
      if (top) top.appendChild(badge);
      else card.prepend(badge);
    }
    if (account.ownerMissing === true) card.classList.add('tactical-owner-missing');
    if (account.ownerMissing === true && !card.querySelector('[data-owner-missing-badge]')) {
      const ownerBadge = document.createElement('span');
      ownerBadge.className = 'badge';
      ownerBadge.dataset.ownerMissingBadge = '';
      ownerBadge.title = lang.ownerTitle;
      const hint = account.ownerEmail || account.ownerName || '';
      ownerBadge.textContent = lang.ownerMissing + (hint ? ' · ' + hint : '');
      const top = card.querySelector('.acc-top');
      if (top) top.appendChild(ownerBadge);
      else card.prepend(ownerBadge);
    }
    for (const button of card.querySelectorAll('[data-act]')) {
      if (READONLY_ACTIONS.includes(button.getAttribute('data-act'))) button.remove();
    }
  }
  applyPinnedOrder();
}
function scheduleApply() {
  if (scheduled) return;
  scheduled = setTimeout(async () => {
    scheduled = 0;
    const cards = [...document.querySelectorAll('.acc-card[data-account-id]')];
    const missing = cards.some(card => !mirrorMap.has(String(card.dataset.accountId || '')));
    if (!mirrorMap.size || missing) await refreshMirrorMap();
    applyMirrors();
  }, 120);
}
if (typeof document !== 'undefined') {
  const observer = new MutationObserver(scheduleApply);
  observer.observe(document.documentElement, {childList: true, subtree: true});
  window.addEventListener('zanthos:language-changed', applyMirrors);
  window.addEventListener('zanthos:workspace-rendered', scheduleApply);
  window.addEventListener('zanthos:account-pins-cleared', () => {
    pinnedAccounts = new Set();
    const currentLanguage = labelsForLanguage();
    for (const card of document.querySelectorAll('.account-management-grid .acc-card[data-account-id]')) {
      const row = mirrorMap.get(String(card.dataset.accountId || ''));
      if (row) applyPinButton(card, row, currentLanguage);
    }
    applyPinnedOrder();
  });
  document.addEventListener('submit', event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !/^\/session\/logout(?:\?|$)/.test(form.getAttribute('action') || '')) return;
    for (const key of ['zanthos:account-pins:v1', 'zanthos:account-search-recent:v1', 'zanthos:recent-commands:v1']) {
      try { localStorage.removeItem(key); } catch {}
    }
  }, true);
  setInterval(() => { if (document.querySelector('.acc-card[data-account-id]')) scheduleApply(); }, 15000);
  scheduleApply();
}
