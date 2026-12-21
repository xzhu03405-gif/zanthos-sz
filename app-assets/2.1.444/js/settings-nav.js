/* Settings modal navigation: a left section list + independently scrolling
   right content. Existing settings sections and their fields are not rewritten;
   the module only moves them into the two-pane layout and adds anchors/nav. */
import {tt} from './tactical-ux-i18n.js';

const DIALOG_ID = 'settingsModal';
const BODY_ID = 'settingsBody';
const LAYOUT_CLASS = 'tactical-settings-layout';
const CONTENT_ID = 'tacticalSettingsContent';
const NAV_ID = 'tacticalSettingsNav';
const BODY_READY = 'tactical-settings-ready';
const DIALOG_READY = 'tactical-settings-layout-ready';
const TARGET_ATTR = 'data-tactical-settings-target';

const dialog = () => document.getElementById(DIALOG_ID);
const body = () => document.getElementById(BODY_ID);
const content = () => document.getElementById(CONTENT_ID);
const nav = () => document.getElementById(NAV_ID);
const reduceMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

let activeSection = null;
let navSignature = '';
let syncing = false;
let contentObserver = null;
let syncScheduled = false;
let scrollRaf = 0;

function directSections(host) {
  if (!host) return [];
  return [...host.children].filter(el => el.classList?.contains('section'));
}

function allSections() {
  const c = content();
  const inContent = c ? directSections(c) : [];
  return inContent.length ? inContent : directSections(body());
}

function titleOf(section) {
  const heading = section?.querySelector('h2,h3,h4');
  return String(
    heading?.innerText || heading?.textContent || section?.getAttribute('aria-label') || ''
  ).replace(/\s+/g, ' ').trim();
}

function ensureSectionId(section, index) {
  if (!section.id) section.id = 'tacticalSettingsSection-' + index;
  section.dataset.tacticalSettingsSection = section.id;
  return section.id;
}

function updateNavLabel() {
  const n = nav();
  if (n) n.setAttribute('aria-label', tt('settingsSections'));
  const c = content();
  if (c) c.setAttribute('aria-label', tt('settingsSections'));
}

function setActive(section) {
  if (!section) return;
  activeSection = section;
  const n = nav();
  if (!n) return;
  let activeButton = null;
  for (const button of n.querySelectorAll('[' + TARGET_ATTR + ']')) {
    const on = button.getAttribute(TARGET_ATTR) === section.id;
    if (on) {
      button.setAttribute('aria-current', 'location');
      activeButton = button;
    } else {
      button.removeAttribute('aria-current');
    }
  }
  if (activeButton) {
    try { activeButton.scrollIntoView({block: 'nearest', inline: 'nearest'}); } catch {}
  }
}

function updateActiveFromScroll() {
  const c = content();
  if (!c) return;
  const sections = directSections(c).filter(section => titleOf(section));
  if (!sections.length) return;
  let current = sections[0];
  const top = c.scrollTop;
  for (const section of sections) {
    const sectionTop = section.getBoundingClientRect().top - c.getBoundingClientRect().top + top;
    if (sectionTop <= top + 12) current = section;
    else break;
  }
  if (c.scrollTop + c.clientHeight >= c.scrollHeight - 2) current = sections[sections.length - 1];
  if (current !== activeSection) setActive(current);
}

function scheduleActiveUpdate() {
  if (scrollRaf) return;
  scrollRaf = globalThis.requestAnimationFrame(() => {
    scrollRaf = 0;
    updateActiveFromScroll();
  });
}

function selectSection(section, behavior) {
  const c = content();
  if (!c || !section) return;
  setActive(section);
  const off = section.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - 8;
  const top = Math.max(0, off);
  const mode = behavior || (reduceMotion() ? 'auto' : 'smooth');
  if (typeof c.scrollTo === 'function') c.scrollTo({top, behavior: mode});
  else c.scrollTop = top;
}

function buildNav() {
  const n = nav();
  const c = content();
  if (!n || !c) return;
  const sections = directSections(c);
  const entries = sections.map((section, index) => {
    const id = ensureSectionId(section, index);
    return {section, id, title: titleOf(section)};
  }).filter(entry => entry.title);
  const signature = entries.map(entry => entry.id + '|' + entry.title).join('\n');
  updateNavLabel();
  if (signature === navSignature) {
    if (!activeSection || !c.contains(activeSection)) activeSection = entries[0]?.section || null;
    if (activeSection) setActive(activeSection);
    return;
  }
  navSignature = signature;
  n.replaceChildren();
  if (!entries.length) {
    activeSection = null;
    return;
  }
  const list = document.createElement('div');
  list.className = 'tactical-settings-nav-list';
  for (const entry of entries) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tactical-settings-nav-item';
    button.textContent = entry.title;
    button.setAttribute(TARGET_ATTR, entry.id);
    button.setAttribute('aria-controls', entry.id);
    button.addEventListener('click', () => selectSection(entry.section));
    list.appendChild(button);
  }
  n.appendChild(list);
  if (!activeSection || !c.contains(activeSection)) activeSection = entries[0].section;
  setActive(activeSection);
}

function bindContent(c) {
  if (contentObserver) contentObserver.disconnect();
  contentObserver = new MutationObserver(() => {
    navSignature = '';
    scheduleSync();
  });
  contentObserver.observe(c, {childList: true});
  c.addEventListener('scroll', scheduleActiveUpdate, {passive: true});
}

function scheduleSync() {
  if (syncScheduled) return;
  syncScheduled = true;
  globalThis.requestAnimationFrame(() => {
    syncScheduled = false;
    syncLayout();
  });
}

function syncLayout() {
  if (syncing) return;
  syncing = true;
  try {
    const d = dialog();
    const b = body();
    if (!d || !b) return;
    let c = content();
    const looseSections = directSections(b);
    if (!c) {
      if (!looseSections.length) return;
      const layout = document.createElement('div');
      layout.className = LAYOUT_CLASS;
      layout.id = 'tacticalSettingsLayout';
      const n = document.createElement('nav');
      n.id = NAV_ID;
      n.className = 'tactical-settings-nav';
      n.setAttribute('aria-label', tt('settingsSections'));
      c = document.createElement('div');
      c.id = CONTENT_ID;
      c.className = 'tactical-settings-content';
      c.setAttribute('role', 'region');
      c.setAttribute('aria-label', tt('settingsSections'));
      layout.append(n, c);
      for (const section of looseSections) c.appendChild(section);
      b.appendChild(layout);
      d.classList.add(DIALOG_READY);
      b.classList.add(BODY_READY);
      navSignature = '';
      bindContent(c);
      buildNav();
    } else {
      for (const section of looseSections) c.appendChild(section);
      d.classList.add(DIALOG_READY);
      b.classList.add(BODY_READY);
      if (!contentObserver) bindContent(c);
      buildNav();
    }
  } finally {
    syncing = false;
  }
}

function onNavKeydown(event) {
  const n = nav();
  if (!n) return;
  const buttons = [...n.querySelectorAll('[' + TARGET_ATTR + ']')];
  const index = buttons.indexOf(document.activeElement);
  if (index < 0) return;
  let next = -1;
  if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = index + 1;
  else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = index - 1;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = buttons.length - 1;
  if (next < 0) return;
  event.preventDefault();
  const button = buttons[Math.max(0, Math.min(buttons.length - 1, next))];
  button.focus();
  button.click();
}

function boot() {
  const d = dialog();
  if (!d) return;
  new MutationObserver(scheduleSync).observe(body(), {childList: true});
  d.addEventListener('close', () => {
    activeSection = null;
    navSignature = '';
    const c = content();
    if (c) c.scrollTop = 0;
    scheduleSync();
  });
  window.addEventListener('zanthos:settings-section-jump', event => {
    const section = event?.detail?.section;
    const c = content();
    if (section && c?.contains(section)) setActive(section);
  });
  window.addEventListener('zanthos:language-changed', () => {
    updateNavLabel();
    globalThis.setTimeout(() => scheduleSync(), 40);
    globalThis.setTimeout(() => scheduleSync(), 260);
  });
  // Nav is created later; delegate one keydown listener on the dialog.
  d.addEventListener('keydown', event => {
    if (event.target instanceof Element && event.target.closest('#' + NAV_ID)) onNavKeydown(event);
  });
  syncLayout();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, {once: true});
} else {
  boot();
}
