/* Settings search over the existing dynamic settings sections. It adds a
   search/filter UI only; it never rewrites field ids, values, or save logic. */
import {tt} from './tactical-ux-i18n.js';

const BAR_ID = 'tacticalSettingsSearch';
const INPUT_ID = 'tacticalSettingsQuery';
const RESULTS_ID = 'tacticalSettingsResults';
let activeIndex = -1;
let matches = [];
let pendingFocus = false;

const reduceMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
const normalize = value => String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

function modal() {
  return document.getElementById('settingsModal');
}

function body() {
  return document.getElementById('settingsBody');
}

function sections() {
  const contentHost = document.getElementById('tacticalSettingsContent');
  const host = contentHost && contentHost.querySelector(':scope > .section') ? contentHost : body();
  if (!host) return [];
  return [...host.children]
    .filter(el => el.classList?.contains('section'))
    .map(section => {
      const heading = section.querySelector('h2,h3,h4');
      const title = String(heading?.innerText || heading?.textContent || section.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
      if (!title) return null;
      return {
        section,
        heading,
        title,
        haystack: normalize(title + ' ' + (section.innerText || '')),
      };
    })
    .filter(Boolean);
}

function bar() {
  return document.getElementById(BAR_ID);
}

function input() {
  return document.getElementById(INPUT_ID);
}

function resultsList() {
  return document.getElementById(RESULTS_ID);
}

function buildBar() {
  const node = document.createElement('div');
  node.id = BAR_ID;
  node.className = 'tactical-settings-search';
  node.setAttribute('role', 'search');
  node.setAttribute('translate', 'no');
  node.innerHTML = `
    <label class="tactical-settings-search-field">
      <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>
      <input id="${INPUT_ID}" type="search" autocomplete="off" spellcheck="false" aria-controls="${RESULTS_ID}" aria-expanded="false">
    </label>
    <div class="tactical-settings-results" id="${RESULTS_ID}" role="listbox" hidden></div>`;
  return node;
}

function updateLabels() {
  const control = input();
  if (!control) return;
  const title = tt('settingsResults');
  control.setAttribute('aria-label', title);
  control.placeholder = tt('settingsPlaceholder');
  const list = resultsList();
  if (list) list.setAttribute('aria-label', title);
}

function hideResults() {
  activeIndex = -1;
  matches = [];
  const list = resultsList();
  const control = input();
  if (list) {
    list.hidden = true;
    list.replaceChildren();
  }
  control?.setAttribute('aria-expanded', 'false');
  control?.removeAttribute('aria-activedescendant');
}

function updateActive(index) {
  if (!matches.length) {
    activeIndex = -1;
    input()?.removeAttribute('aria-activedescendant');
    return;
  }
  activeIndex = Math.max(0, Math.min(matches.length - 1, index));
  const list = resultsList();
  list?.querySelectorAll('[data-settings-result]').forEach(button => {
    const selected = Number(button.getAttribute('data-settings-result')) === activeIndex;
    button.setAttribute('aria-selected', String(selected));
    if (selected) {
      button.scrollIntoView({block: 'nearest'});
      input()?.setAttribute('aria-activedescendant', button.id);
    }
  });
}

function jump(item) {
  if (!item) return;
  const control = input();
  if (control) control.value = '';
  hideResults();
  item.section.scrollIntoView({behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start'});
  window.dispatchEvent(new CustomEvent('zanthos:settings-section-jump', {detail: {section: item.section}}));
  item.section.classList.add('tactical-section-hit');
  setTimeout(() => item.section.classList.remove('tactical-section-hit'), 1800);
  if (item.heading) {
    if (!item.heading.hasAttribute('tabindex')) item.heading.setAttribute('tabindex', '-1');
    try { item.heading.focus({preventScroll: true}); } catch {}
  }
}

function renderResults(query, {open = false} = {}) {
  const list = resultsList();
  const control = input();
  if (!list || !control) return;
  const needle = normalize(query);
  const all = sections();
  matches = all.filter(item => !needle || item.haystack.includes(needle));
  if (!matches.length) {
    list.hidden = !open;
    list.replaceChildren();
    if (open) {
      const empty = document.createElement('div');
      empty.className = 'tactical-settings-empty';
      empty.setAttribute('role', 'status');
      empty.textContent = tt('settingsNoMatches');
      list.appendChild(empty);
    }
    input()?.setAttribute('aria-expanded', String(open));
    activeIndex = -1;
    input()?.removeAttribute('aria-activedescendant');
    return;
  }
  list.hidden = !open;
  list.replaceChildren();
  const title = document.createElement('div');
  title.className = 'tactical-settings-results-title';
  title.textContent = needle ? tt('settingsResults') : tt('allSettings');
  list.appendChild(title);
  matches.forEach((item, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'tacticalSettingsResult-' + index;
    button.className = 'tactical-settings-result';
    button.tabIndex = -1;
    button.setAttribute('role', 'option');
    button.setAttribute('data-settings-result', String(index));
    const label = document.createElement('span');
    label.className = 'tactical-settings-result-label';
    label.textContent = item.title;
    button.appendChild(label);
    list.appendChild(button);
  });
  list.hidden = !open;
  control.setAttribute('aria-expanded', String(open));
  if (open) {
    activeIndex = 0;
    updateActive(0);
  } else {
    activeIndex = -1;
    control.removeAttribute('aria-activedescendant');
  }
}

function bindBar(node) {
  const control = node.querySelector('#' + INPUT_ID);
  const list = node.querySelector('#' + RESULTS_ID);
  if (!control || !list) return;
  control.addEventListener('focus', () => {
    renderResults(control.value, {open: true});
  });
  control.addEventListener('input', () => {
    renderResults(control.value, {open: true});
  });
  control.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      renderResults(control.value, {open: true});
      updateActive(Math.min(matches.length - 1, activeIndex + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      renderResults(control.value, {open: true});
      updateActive(Math.max(0, activeIndex - 1));
    } else if (event.key === 'Enter') {
      if (activeIndex >= 0 && activeIndex < matches.length) {
        event.preventDefault();
        jump(matches[activeIndex]);
      }
    } else if (event.key === 'Escape' && control.value) {
      event.preventDefault();
      event.stopPropagation();
      control.value = '';
      renderResults('', {open: false});
    }
  });
  list.addEventListener('pointerdown', event => event.preventDefault());
  list.addEventListener('click', event => {
    const button = event.target.closest('[data-settings-result]');
    if (!button) return;
    jump(matches[Number(button.getAttribute('data-settings-result'))]);
  });
  control.addEventListener('blur', () => {
    if (!control.value) renderResults('', {open: false});
  });
  list.addEventListener('focusout', event => {
    const next = event.relatedTarget;
    const root = bar();
    if (next && root?.contains(next)) return;
    if (!control.value) renderResults('', {open: false});
  });
}

function focusSearch() {
  const node = bar();
  const control = input();
  if (!node || !control) return false;
  control.focus();
  try { control.select(); } catch {}
  pendingFocus = false;
  return true;
}

function ensureBar() {
  const host = body();
  if (!host) return false;
  const hasSections = sections().length > 0;
  if (!hasSections) return false;
  let node = bar();
  if (!node) {
    node = buildBar();
    bindBar(node);
  }
  if (node.parentElement !== host || host.firstElementChild !== node) host.prepend(node);
  updateLabels();
  if (pendingFocus) {
    if (!focusSearch()) setTimeout(() => { if (pendingFocus) focusSearch(); }, 80);
  }
  return true;
}

function onOpenChange() {
  const dialog = modal();
  if (!dialog) return;
  if (dialog.open) {
    ensureBar();
    if (pendingFocus) {
      setTimeout(() => focusSearch(), 80);
      setTimeout(() => focusSearch(), 240);
    }
  } else {
    pendingFocus = false;
    hideResults();
    const control = input();
    if (control) control.value = '';
  }
}

function boot() {
  const dialog = modal();
  const host = body();
  if (!dialog || !host) return;
  ensureBar();
  new MutationObserver(() => {
    ensureBar();
    if (bar()?.querySelector('#' + INPUT_ID)?.value) renderResults(input().value, {open: true});
  }).observe(host, {childList: true});
  new MutationObserver(onOpenChange).observe(dialog, {attributes: true, attributeFilter: ['open']});
  dialog.addEventListener('close', onOpenChange);
  window.addEventListener('zanthos:language-changed', () => {
    updateLabels();
    if (input()?.value) renderResults(input().value, {open: true});
  });
  window.addEventListener('zanthos:tactical-focus-settings-search', () => {
    pendingFocus = true;
    if (ensureBar()) focusSearch();
    else {
      setTimeout(() => { if (pendingFocus) { ensureBar(); focusSearch(); } }, 100);
      setTimeout(() => { if (pendingFocus) { ensureBar(); focusSearch(); } }, 300);
    }
  });
  setTimeout(() => { ensureBar(); if (pendingFocus) focusSearch(); }, 500);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, {once: true});
} else {
  boot();
}
