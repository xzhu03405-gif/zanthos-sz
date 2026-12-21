/* Tactical shell layer: command/search, keyboard shortcuts, and nav group
   folding. It only reads the existing DOM and clicks existing navigation
   controls; no route, permission, or API behavior is added here. */
import {tt} from './tactical-ux-i18n.js';

const SEARCH_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
const HELP_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9.7 9a2.4 2.4 0 1 1 4 1.9c-.9.7-1.7 1.1-1.7 2.3M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>';
const CHEVRON_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
const CLOSE_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>';
const NAV_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h10"/></svg>';
const CLEAR_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M8 7l1 13h6l1-13M10 11v5M14 11v5"/></svg>';
const SETTINGS_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19 13.5v-3l-2-.7-.7-1.7.9-1.9-2.1-2.1-1.9.9-1.7-.7-.7-2h-3l-.7 2-1.7.7-1.9-.9-2.1 2.1.9 1.9-.7 1.7-2 .7v3l2 .7.7 1.7-.9 1.9 2.1 2.1 1.9-.9 1.7.7.7 2h3l.7-2 1.7-.7 1.9.9 2.1-2.1-.9-1.9.7-1.7Z"/></svg>';
const GROUP_KEY = 'zanthos:nav-collapsed:v1';
const CATEGORY_ORDER = ['all', 'nav', 'settings', 'actions'];
const nativeClient = () => document.documentElement.classList.contains('native-client');
const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

let commandDialog = null;
let helpDialog = null;
let commandInput = null;
let commandResults = null;
let commandCategories = null;
let activeCategory = 'all';
let categoryCounts = null;
let commandEmpty = null;
let commandFoot = null;
let results = [];
let activeResult = -1;
let lastFocus = null;
let initDone = false;

function normalize(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function isVisible(el) {
  if (!el || !el.isConnected) return false;
  if (el.hidden) return false;
  const style = getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
}

function isEditable(target) {
  return Boolean(target?.closest?.('input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"]'));
}

function textLabel(el) {
  const label = el?.getAttribute?.('aria-label');
  if (label?.trim()) return label.trim().replace(/\s+/g, ' ');
  const tabLabel = el?.querySelector?.('.tab-label')?.textContent;
  if (tabLabel?.trim()) return tabLabel.trim().replace(/\s+/g, ' ');
  return String(el?.textContent || '').replace(/\s+/g, ' ').trim();
}

function actionsHost() {
  return document.getElementById('native-actions') || document.querySelector('.topbar-actions');
}

function focusableInside(root) {
  return [...root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter(el => !el.hidden && isVisible(el));
}

function trapTab(dialog, event) {
  if (event.key !== 'Tab') return;
  const items = focusableInside(dialog);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function closeOnBackdrop(dialog, close) {
  dialog.addEventListener('click', event => {
    if (event.target === dialog) close();
  });
}

function findSettingsTrigger() {
  const candidates = [document.getElementById('sidebarSettings'), document.getElementById('btnSettings')];
  return candidates.find(isVisible) || candidates.find(Boolean) || null;
}

function settingsModalOpen() {
  return document.getElementById('settingsModal')?.open === true;
}

function openSettings() {
  if (settingsModalOpen()) return;
  findSettingsTrigger()?.click();
}

function settingsSections() {
  const body = document.getElementById('settingsBody');
  if (!body) return [];
  return [...body.children]
    .filter(el => el.classList?.contains('section'))
    .map(section => {
      const heading = section.querySelector('h2,h3,h4');
      const title = String(heading?.innerText || heading?.textContent || section.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
      if (!title) return null;
      return {section, heading, title, haystack: normalize(title + ' ' + (section.innerText || ''))};
    })
    .filter(Boolean);
}

function scrollSettingsSection(section, heading) {
  if (!section) return;
  section.scrollIntoView({behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start'});
  section.classList.add('tactical-section-hit');
  setTimeout(() => section.classList.remove('tactical-section-hit'), 1800);
  if (heading) {
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    try { heading.focus({preventScroll: true}); } catch {}
  }
}

function waitForSettingsSection(title, attempts = 40) {
  const needle = normalize(title);
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    const found = settingsSections().find(item => normalize(item.title) === needle);
    if (found) {
      clearInterval(timer);
      scrollSettingsSection(found.section, found.heading);
      return;
    }
    if (tries >= attempts) clearInterval(timer);
  }, 50);
}

function openSettingsSearch() {
  openSettings();
  const focusSearch = () => {
    window.dispatchEvent(new CustomEvent('zanthos:tactical-focus-settings-search'));
  };
  setTimeout(focusSearch, 180);
  setTimeout(focusSearch, 480);
}

function focusSettingsSearchFromCommand() {
  openSettingsSearch();
}

function focusAccountSearchFromCommand() {
  const tab = document.querySelector('nav [data-tab="accounts"]') || document.querySelector('[data-tab="accounts"]');
  if (tab && tab.getAttribute('aria-current') !== 'page') clickNav(tab);
  let tries = 0;
  let stable = 0;
  const timer = setInterval(() => {
    if (document.querySelector('dialog[open]:not(#runtimeRecovery), .modal.open')) { clearInterval(timer); return; }
    const input = document.getElementById('tacticalAccountSearchInput');
    if (input && isVisible(input)) {
      if (document.activeElement !== input) {
        input.focus();
        try { input.select(); } catch {}
        stable = 0;
      } else {
        stable += 1;
      }
      if (stable >= 5) { clearInterval(timer); return; }
    } else {
      stable = 0;
    }
    if (++tries >= 400) clearInterval(timer);
  }, 50);
}

function clickNav(el) {
  if (!el) return;
  const collapsed = el.closest('.tactical-sidebar-group.is-collapsed');
  if (collapsed) {
    collapsed.classList.remove('is-collapsed');
    collapsed.querySelector('.tactical-sidebar-group-toggle')?.setAttribute('aria-expanded', 'true');
    updateGroupToggleLabel(collapsed);
  }
  el.click();
}

function navCandidates() {
  const nav = document.querySelector('nav[data-sidebar-shell]');
  if (!nav) return [];
  const items = [];
  for (const el of nav.querySelectorAll('[data-tab]')) {
    if (!isVisible(el)) continue;
    const label = textLabel(el);
    if (!label) continue;
    items.push({
      group: 'nav',
      key: 'nav:tab:' + String(el.dataset.tab || label),
      label,
      icon: NAV_ICON,
      element: el,
      haystack: normalize(label),
      run: () => clickNav(el),
    });
  }
  for (const el of nav.querySelectorAll('[data-sidebar-footer] a, [data-sidebar-footer] button')) {
    if (!isVisible(el) || el.id === 'tacticalSidebarSearch') continue;
    const label = textLabel(el);
    if (!label) continue;
    items.push({
      group: 'nav',
      key: 'nav:link:' + String(el.id || el.getAttribute('href') || label),
      label,
      icon: el.id === 'sidebarSettings' ? SETTINGS_ICON : NAV_ICON,
      element: el,
      haystack: normalize(label),
      run: () => el.click(),
    });
  }
  return items;
}

function settingsCandidates() {
  const open = settingsModalOpen();
  const list = settingsSections();
  const items = list.map(item => ({
    group: 'settings',
    key: 'settings:section:' + item.title,
    label: item.title,
    icon: SETTINGS_ICON,
    element: item.section,
    haystack: item.haystack,
    run: () => {
      if (settingsModalOpen()) scrollSettingsSection(item.section, item.heading);
      else {
        openSettings();
        waitForSettingsSection(item.title);
      }
    },
  }));
  if (!open && !items.length) {
    items.unshift({
      group: 'settings',
      key: 'settings:openSearch',
      label: tt('openSettingsSearch'),
      icon: SETTINGS_ICON,
      element: findSettingsTrigger(),
      haystack: normalize(tt('openSettingsSearch') + ' ' + tt('searchOrJump')),
      run: focusSettingsSearchFromCommand,
    });
  }
  return items;
}

function commandCandidates() {
  const searchAccountsResult = {
    group: 'actions',
    key: 'action:searchAccounts',
    label: tt('searchAccounts'),
    icon: SEARCH_ICON,
    haystack: normalize(tt('searchAccounts') + ' ' + tt('searchOrJump')),
    run: focusAccountSearchFromCommand,
  };
  const helpResult = {
    group: 'actions',
    key: 'action:help',
    label: tt('shortcuts'),
    icon: HELP_ICON,
    haystack: normalize(tt('shortcuts') + ' ' + tt('helpButtonTitle')),
    run: () => openHelp(),
  };
  const items = [searchAccountsResult, helpResult];
  if (recentKeys().length) {
    items.push({
      group: 'actions',
      key: 'action:clearRecentCommands',
      label: tt('clearRecentCommands'),
      icon: CLEAR_ICON,
      haystack: normalize(tt('clearRecentCommands') + ' ' + tt('searchOrJump')),
      run: () => { try { localStorage.removeItem(RECENT_KEY); } catch {} },
    });
  }
  if (hasPinnedAccounts()) {
    items.push({
      group: 'actions',
      key: 'action:clearPinnedAccounts',
      label: tt('clearPins'),
      icon: CLEAR_ICON,
      haystack: normalize(tt('clearPins') + ' ' + tt('searchOrJump')),
      run: () => {
        try { localStorage.removeItem(PINS_KEY); } catch {}
        window.dispatchEvent(new Event('zanthos:account-pins-cleared'));
      },
    });
  }
  return items;
}

const RECENT_KEY = 'zanthos:recent-commands:v1';
function recentKeys() {
  try {
    const value = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
  } catch { return []; }
}
function rememberRecent(item) {
  if (!item?.key) return;
  try {
    const next = [item.key, ...recentKeys().filter(key => key !== item.key)].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
}
const PINS_KEY = 'zanthos:account-pins:v1';
function hasPinnedAccounts() {
  try {
    const value = JSON.parse(localStorage.getItem(PINS_KEY) || '[]');
    return Array.isArray(value) && value.length > 0;
  } catch { return false; }
}
function filterCandidates(query) {
  const needle = normalize(query);
  const all = [...navCandidates(), ...commandCandidates(), ...settingsCandidates()];
  return all.filter(item => !needle || item.haystack.includes(needle));
}

function categoryLabel(key) {
  if (key === 'all') return tt('all');
  if (key === 'nav') return tt('nav');
  if (key === 'settings') return tt('settings');
  return tt('actions');
}

function renderCategories() {
  if (!commandCategories) return;
  if (!commandCategories.children.length) {
    for (const key of CATEGORY_ORDER) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tactical-command-category';
      button.dataset.commandCategory = key;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', 'tacticalCommandResults');
      button.addEventListener('click', () => setCategory(key));
      commandCategories.appendChild(button);
    }
  }
  for (const button of commandCategories.children) {
    const key = button.dataset.commandCategory;
    const selected = key === activeCategory;
    const count = categoryCounts && Number.isFinite(categoryCounts[key]) ? categoryCounts[key] : null;
    button.textContent = categoryLabel(key) + (count === null ? '' : ' (' + count + ')');
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
  }
}

function setCategory(key) {
  if (!CATEGORY_ORDER.includes(key)) return;
  activeCategory = key;
  renderCategories();
  renderCommand(commandInput?.value || '');
}

function ensureCommandDialog() {
  if (commandDialog) return;
  commandDialog = document.createElement('dialog');
  commandDialog.id = 'tacticalCommandDialog';
  commandDialog.className = 'tactical-dialog tactical-command-dialog';
  commandDialog.setAttribute('aria-labelledby', 'tacticalCommandTitle');
  commandDialog.innerHTML = `
    <div class="tactical-dialog-inner">
      <div class="tactical-dialog-head">
        <div>
          <h2 class="tactical-dialog-title" id="tacticalCommandTitle"></h2>
          <p class="tactical-dialog-subtitle" id="tacticalCommandSubtitle"></p>
        </div>
        <button class="tactical-dialog-close" type="button" data-tactical-command-close></button>
      </div>
      <label class="tactical-command-search">
        ${SEARCH_ICON}
        <input id="tacticalCommandInput" type="search" role="combobox" aria-controls="tacticalCommandResults" aria-expanded="true" aria-autocomplete="list" autocomplete="off" spellcheck="false">
      </label>
      <div class="tactical-command-categories" id="tacticalCommandCategories" role="tablist"></div>
      <div class="tactical-command-results" id="tacticalCommandResults" role="listbox"></div>
      <div class="tactical-command-foot" id="tacticalCommandFoot"></div>
    </div>`;
  document.body.appendChild(commandDialog);
  commandInput = commandDialog.querySelector('#tacticalCommandInput');
  commandResults = commandDialog.querySelector('#tacticalCommandResults');
  commandCategories = commandDialog.querySelector('#tacticalCommandCategories');
  commandEmpty = commandDialog.querySelector('.tactical-command-empty');
  commandFoot = commandDialog.querySelector('#tacticalCommandFoot');
  commandDialog.querySelector('[data-tactical-command-close]').innerHTML = CLOSE_ICON;
  commandDialog.querySelector('[data-tactical-command-close]').addEventListener('click', closeCommand);
  commandDialog.addEventListener('keydown', event => {
    if (event.ctrlKey && event.key === 'Tab') {
      event.preventDefault();
      const index = Math.max(0, CATEGORY_ORDER.indexOf(activeCategory));
      const next = (index + (event.shiftKey ? -1 : 1) + CATEGORY_ORDER.length) % CATEGORY_ORDER.length;
      setCategory(CATEGORY_ORDER[next]);
      commandCategories.querySelector(`[data-command-category="${CATEGORY_ORDER[next]}"]`)?.focus();
      return;
    }
    trapTab(commandDialog, event);
  });
  commandCategories.addEventListener('keydown', event => {
    const index = Math.max(0, CATEGORY_ORDER.indexOf(activeCategory));
    let next = null;
    if (event.key === 'ArrowRight') next = (index + 1) % CATEGORY_ORDER.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + CATEGORY_ORDER.length) % CATEGORY_ORDER.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = CATEGORY_ORDER.length - 1;
    if (next === null) return;
    event.preventDefault();
    setCategory(CATEGORY_ORDER[next]);
    commandCategories.querySelector(`[data-command-category="${CATEGORY_ORDER[next]}"]`)?.focus();
  });
  commandDialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeCommand();
  });
  closeOnBackdrop(commandDialog, closeCommand);
  commandDialog.querySelector('.tactical-dialog-close').setAttribute('aria-label', tt('close'));
  commandInput.addEventListener('input', () => renderCommand(commandInput.value));
  commandInput.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(Math.min(results.length - 1, activeResult + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(Math.max(0, activeResult - 1));
    } else if (event.key === 'Enter') {
      if (activeResult >= 0 && activeResult < results.length) {
        event.preventDefault();
        activateResult(activeResult);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeCommand();
    }
  });
  commandResults.addEventListener('click', event => {
    const button = event.target.closest('[data-tactical-result]');
    if (!button) return;
    activateResult(Number(button.getAttribute('data-tactical-result')));
  });
}

function applyCommandStaticLabels() {
  if (!commandDialog) return;
  commandDialog.querySelector('#tacticalCommandTitle').textContent = tt('searchOrJump');
  commandDialog.querySelector('#tacticalCommandSubtitle').textContent = tt('commandHint');
  commandDialog.querySelector('.tactical-dialog-close').setAttribute('aria-label', tt('close'));
  commandInput.placeholder = tt('searchPlaceholder');
  renderCategories();
  commandFoot.textContent = tt('commandFooter');
}

function groupTitle(group) {
  if (group === 'recent') return tt('recent');
  if (group === 'nav') return tt('nav');
  if (group === 'settings') return tt('settings');
  return tt('actions');
}

function renderResultLabel(container, label, query) {
  const tokens = [...new Set(String(query || '').trim().split(/\s+/).filter(Boolean).map(token => token.toLowerCase()))]
    .sort((a, b) => b.length - a.length);
  if (!tokens.length) { container.textContent = label; return; }
  const lower = label.toLowerCase();
  const ranges = [];
  for (const token of tokens) {
    let index = 0;
    while (token && (index = lower.indexOf(token, index)) !== -1) {
      ranges.push([index, index + token.length]);
      index += token.length;
    }
  }
  if (!ranges.length) { container.textContent = label; return; }
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged = [];
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  let position = 0;
  for (const [start, end] of merged) {
    if (start > position) container.append(document.createTextNode(label.slice(position, start)));
    const mark = document.createElement('mark');
    mark.textContent = label.slice(start, end);
    container.append(mark);
    position = end;
  }
  if (position < label.length) container.append(document.createTextNode(label.slice(position)));
}

function renderCommand(query = '') {
  let candidates = filterCandidates(query);
  categoryCounts = {all: candidates.length, nav: 0, settings: 0, actions: 0};
  for (const item of candidates) if (item.group === 'nav' || item.group === 'settings' || item.group === 'actions') categoryCounts[item.group] += 1;
  if (activeCategory === 'all' && !normalize(query)) {
    const recent = recentKeys().map(key => candidates.find(item => item.key === key)).filter(Boolean);
    if (recent.length) {
      const seen = new Set(recent.map(item => item.key));
      results = [...recent.map(item => ({...item, group: 'recent'})), ...candidates.filter(item => !seen.has(item.key))];
    } else results = candidates;
  } else {
    if (activeCategory !== 'all') candidates = candidates.filter(item => item.group === activeCategory);
    results = candidates;
  }
  renderCategories();
  activeResult = results.length ? 0 : -1;
  commandResults.replaceChildren();
  let currentGroup = null;
  let groupNode = null;
  results.forEach((item, index) => {
    if (item.group !== currentGroup) {
      currentGroup = item.group;
      groupNode = document.createElement('div');
      groupNode.className = 'tactical-result-group';
      groupNode.setAttribute('role', 'group');
      groupNode.setAttribute('aria-label', groupTitle(item.group));
      const title = document.createElement('div');
      title.className = 'tactical-result-group-title';
      title.textContent = groupTitle(item.group);
      groupNode.appendChild(title);
      commandResults.appendChild(groupNode);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tactical-command-result';
    button.id = 'tacticalCommandResult-' + index;
    button.setAttribute('role', 'option');
    button.setAttribute('data-tactical-result', String(index));
    button.innerHTML = item.icon + '<span class="tactical-command-result-label"></span>';
    renderResultLabel(button.querySelector('.tactical-command-result-label'), item.label, query);
    groupNode.appendChild(button);
  });
  if (!results.length) {
    const empty = document.createElement('div');
    empty.className = 'tactical-command-empty';
    empty.setAttribute('role', 'status');
    empty.textContent = tt('noMatches');
    commandResults.appendChild(empty);
    commandEmpty = empty;
    commandInput.removeAttribute('aria-activedescendant');
  } else {
    commandEmpty = null;
    setActive(0);
  }
}

function setActive(index) {
  if (!results.length) {
    activeResult = -1;
    return;
  }
  const next = Math.max(0, Math.min(results.length - 1, index));
  activeResult = next;
  commandResults.querySelectorAll('[data-tactical-result]').forEach(button => {
    const selected = Number(button.getAttribute('data-tactical-result')) === next;
    button.setAttribute('aria-selected', String(selected));
    if (selected) {
      button.scrollIntoView({block: 'nearest'});
      commandInput.setAttribute('aria-activedescendant', button.id);
    }
  });
}

function activateResult(index) {
  const item = results[index];
  if (!item) return;
  rememberRecent(item);
  closeCommand({restoreFocus: false});
  item.run();
}

function openCommand() {
  ensureCommandDialog();
  if (commandDialog.open) return;
  if (helpDialog?.open) helpDialog.close();
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  applyCommandStaticLabels();
  commandInput.value = '';
  activeCategory = 'all';
  renderCategories();
  renderCommand('');
  commandDialog.showModal();
  commandInput.focus();
}

function closeCommand({restoreFocus = true} = {}) {
  if (!commandDialog?.open) return;
  commandDialog.close();
  if (restoreFocus) {
    if (lastFocus && lastFocus.isConnected) {
      try { lastFocus.focus(); } catch {}
    }
  }
}

function ensureHelpDialog() {
  if (helpDialog) return;
  helpDialog = document.createElement('dialog');
  helpDialog.id = 'tacticalHelpDialog';
  helpDialog.className = 'tactical-dialog tactical-help-dialog';
  helpDialog.setAttribute('aria-labelledby', 'tacticalHelpTitle');
  helpDialog.innerHTML = `
    <div class="tactical-dialog-inner">
      <div class="tactical-dialog-head">
        <h2 class="tactical-dialog-title" id="tacticalHelpTitle"></h2>
        <button class="tactical-dialog-close" type="button" data-tactical-help-close></button>
      </div>
      <div class="tactical-help-body" id="tacticalHelpBody"></div>
      <div class="tactical-help-foot"><button class="btn primary" type="button" data-tactical-help-close></button></div>
    </div>`;
  document.body.appendChild(helpDialog);
  helpDialog.querySelector('[data-tactical-help-close]').innerHTML = CLOSE_ICON;
  helpDialog.addEventListener('click', event => {
    if (event.target.closest('[data-tactical-help-close]')) closeHelp();
  });
  helpDialog.addEventListener('keydown', event => trapTab(helpDialog, event));
  helpDialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeHelp();
  });
  closeOnBackdrop(helpDialog, closeHelp);
  helpDialog.querySelector('.tactical-dialog-close').setAttribute('aria-label', tt('close'));
  helpDialog.querySelectorAll('.tactical-help-foot .btn').forEach(button => button.textContent = tt('close'));
}

function renderHelp() {
  ensureHelpDialog();
  helpDialog.querySelector('#tacticalHelpTitle').textContent = tt('shortcutsTitle');
  helpDialog.querySelector('.tactical-dialog-close').setAttribute('aria-label', tt('close'));
  const body = helpDialog.querySelector('#tacticalHelpBody');
  body.replaceChildren();
  const intro = document.createElement('p');
  intro.className = 'tactical-help-intro';
  intro.textContent = tt('shortcutsIntro');
  body.appendChild(intro);
  const mod = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '') ? '⌘' : 'Ctrl';
  const rows = [
    [mod + ' + K', tt('keySearch')],
    ['Ctrl + Tab', tt('keyCommandCategories')],
    ['/', tt('keyAccountSearch')],
    ['↑ / ↓ / Home / End', tt('keyAccountList')],
    ['Space / X', tt('keyBatchSelect')],
    [mod + ' + A', tt('keyBatchSelectAll')],
    ['Shift + click / ↑↓', tt('keyBatchRange')],
    ['?', tt('keyHelp')],
    [mod + ' + [ / ]', tt('keyPrev') + ' / ' + tt('keyNext')],
    ['Esc', tt('keyEsc')],
    ['Tab / Shift+Tab', tt('keyTab')],
  ];
  for (const [keys, description] of rows) {
    const row = document.createElement('div');
    row.className = 'tactical-help-row';
    const key = document.createElement('kbd');
    key.textContent = keys;
    const copy = document.createElement('span');
    copy.textContent = description;
    row.append(key, copy);
    body.appendChild(row);
  }
  helpDialog.querySelector('.tactical-help-foot .btn').textContent = tt('close');
}

function openHelp() {
  ensureHelpDialog();
  renderHelp();
  if (helpDialog.open) return;
  if (commandDialog?.open) commandDialog.close();
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  helpDialog.showModal();
  helpDialog.querySelector('[data-tactical-help-close]')?.focus();
}

function closeHelp() {
  if (!helpDialog?.open) return;
  helpDialog.close();
  if (lastFocus && lastFocus.isConnected) {
    try { lastFocus.focus(); } catch {}
  }
}

function setupTopbarButtons() {
  const host = actionsHost();
  if (!host) return;
  const before = host.querySelector('#btnSettings');
  if (!document.getElementById('btnTacticalCommand')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'btnTacticalCommand';
    button.className = 'icon-btn tactical-command-btn';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', 'tacticalCommandDialog');
    button.setAttribute('aria-keyshortcuts', 'Control+K Meta+K');
    button.innerHTML = SEARCH_ICON;
    button.addEventListener('click', openCommand);
    host.insertBefore(button, before || null);
  }
  if (!document.getElementById('btnTacticalHelp')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'btnTacticalHelp';
    button.className = 'icon-btn tactical-help-btn';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', 'tacticalHelpDialog');
    button.setAttribute('aria-keyshortcuts', '?');
    button.innerHTML = HELP_ICON;
    button.addEventListener('click', openHelp);
    host.insertBefore(button, before || null);
  }
  updateTopbarLabels();
}

function updateTopbarLabels() {
  const command = document.getElementById('btnTacticalCommand');
  if (command) {
    command.setAttribute('aria-label', tt('searchButtonTitle'));
    command.title = tt('searchButtonTitle');
  }
  const help = document.getElementById('btnTacticalHelp');
  if (help) {
    help.setAttribute('aria-label', tt('helpButtonTitle'));
    help.title = tt('helpButtonTitle');
  }
}

function readCollapsed() {
  try {
    const raw = localStorage.getItem(GROUP_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function writeCollapsed(set) {
  try { localStorage.setItem(GROUP_KEY, JSON.stringify([...set])); } catch {}
}

function updateGroupToggleLabel(section) {
  const button = section.querySelector('.tactical-sidebar-group-toggle');
  if (!button) return;
  const heading = section.querySelector(':scope > h2');
  const name = String(heading?.textContent || '').trim();
  const collapsed = section.classList.contains('is-collapsed');
  const label = tt(collapsed ? 'groupExpand' : 'groupCollapse', {name});
  button.setAttribute('aria-label', label);
  button.title = label;
  button.setAttribute('aria-expanded', String(!collapsed));
}

function setupNavGroups() {
  const nav = document.querySelector('nav[data-sidebar-shell]');
  const scroll = nav?.querySelector('[data-sidebar-scroll]');
  if (!scroll) return;
  if (!document.getElementById('tacticalSidebarSearch')) {
    const search = document.createElement('button');
    search.type = 'button';
    search.id = 'tacticalSidebarSearch';
    search.className = 'tactical-sidebar-search';
    search.innerHTML = SEARCH_ICON + '<span class="tactical-sidebar-search-label"></span><kbd>Ctrl+K</kbd>';
    search.addEventListener('click', openCommand);
    scroll.prepend(search);
  }
  const collapsed = readCollapsed();
  let changed = false;
  for (const [index, section] of [...scroll.querySelectorAll(':scope > section[aria-labelledby]')].entries()) {
    const heading = section.querySelector(':scope > h2');
    const items = heading?.nextElementSibling;
    if (!heading || !items || !items.classList?.contains('contents')) continue;
    const key = heading.id || ('tactical-group-' + index);
    section.classList.add('tactical-sidebar-group');
    items.classList.add('tactical-group-items');
    if (!items.id) items.id = 'tactical-group-items-' + index;
    if (!section.querySelector(':scope > .tactical-sidebar-group-toggle')) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tactical-sidebar-group-toggle';
      button.setAttribute('aria-controls', items.id);
      button.innerHTML = CHEVRON_ICON;
      button.addEventListener('click', () => {
        const next = !section.classList.contains('is-collapsed');
        section.classList.toggle('is-collapsed', next);
        updateGroupToggleLabel(section);
        const stored = readCollapsed();
        if (next) stored.add(key); else stored.delete(key);
        writeCollapsed(stored);
      });
      section.appendChild(button);
    }
    if (collapsed.has(key)) section.classList.add('is-collapsed');
    // Never hide the view the user is currently on.
    if (section.querySelector('.tab[aria-current="page"], .tab.active')) section.classList.remove('is-collapsed');
    updateGroupToggleLabel(section);
  }
  updateSidebarSearchLabel();
}

function updateSidebarSearchLabel() {
  const search = document.getElementById('tacticalSidebarSearch');
  if (!search) return;
  search.setAttribute('aria-label', tt('sidebarSearchTitle'));
  search.title = tt('sidebarSearchTitle');
  const label = search.querySelector('.tactical-sidebar-search-label');
  if (label) label.textContent = tt('sidebarSearch');
  const kbd = search.querySelector('kbd');
  if (kbd) kbd.textContent = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '') ? '⌘K' : 'Ctrl+K';
}

function tabList() {
  return [...document.querySelectorAll('nav[data-sidebar-shell] [data-tab]')].filter(isVisible);
}

function switchTab(direction) {
  const tabs = tabList();
  if (tabs.length < 2) return;
  const current = tabs.findIndex(tab => tab.getAttribute('aria-current') === 'page' || tab.classList.contains('active'));
  const index = current < 0 ? 0 : Math.max(0, Math.min(tabs.length - 1, current + direction));
  if (index === current) return;
  clickNav(tabs[index]);
}

function onKeydown(event) {
  if (event.defaultPrevented || event.isComposing) return;
  const mod = event.ctrlKey || event.metaKey;
  if (mod && !event.altKey && String(event.key).toLowerCase() === 'k') {
    event.preventDefault();
    openCommand();
    return;
  }
  if (isEditable(event.target)) return;
  if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key === '?') {
    event.preventDefault();
    openHelp();
    return;
  }
  if (mod && !event.altKey && !event.shiftKey && (event.key === '[' || event.key === ']')) {
    if (settingsModalOpen() || commandDialog?.open || helpDialog?.open) return;
    event.preventDefault();
    switchTab(event.key === ']' ? 1 : -1);
  }
}

function boot() {
  if (initDone) return;
  initDone = true;
  ensureCommandDialog();
  ensureHelpDialog();
  setupTopbarButtons();
  setupNavGroups();
  document.addEventListener('keydown', onKeydown);
  window.addEventListener('zanthos:language-changed', () => {
    updateTopbarLabels();
    updateSidebarSearchLabel();
    document.querySelectorAll('.tactical-sidebar-group').forEach(updateGroupToggleLabel);
    if (commandDialog?.open) {
      applyCommandStaticLabels();
      renderCommand(commandInput.value);
    }
    if (helpDialog?.open) renderHelp();
  });
  // The native client moves the topbar buttons during DOMContentLoaded; keep
  // both hosts converging if any later shell redraw recreates the actions.
  const observer = new MutationObserver(() => {
    const host = actionsHost();
    if (host && (!document.getElementById('btnTacticalCommand') || !document.getElementById('btnTacticalHelp'))) setupTopbarButtons();
    if (!document.getElementById('tacticalSidebarSearch')) setupNavGroups();
  });
  if (document.body) observer.observe(document.body, {childList: true, subtree: true});
  // Keep the topbar affordance visible if the shell is restored late.
  setTimeout(() => { setupTopbarButtons(); setupNavGroups(); }, 700);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, {once: true});
} else {
  boot();
}
