/* Guard navigation clicks until the app has rendered its first real view.
   The boot module binds tab handlers before loadAll() fills S.boot. A click in
   that window reaches view code while S.boot is null. The initial #view holds
   the .runtime-loading-shell placeholder until render() replaces it, so that
   DOM change is a more reliable gate than the readiness promise alone (which
   can resolve after a superseded/failed load while S.boot is still empty).
   This classic script runs before the boot module, holds only .tab clicks,
   and replays the latest one after the view is rendered. */
(function () {
  'use strict';
  if (window.__zanthosBootTabGuard) return;
  window.__zanthosBootTabGuard = true;
  let ready = false;
  let queuedTab = null;
  let pollTimer = null;
  let releaseTimer = null;

  function dataReady() {
    const view = document.getElementById('view');
    return Boolean(view && view.children.length && !view.querySelector('.runtime-loading-shell'));
  }

  function replay() {
    const tab = queuedTab;
    queuedTab = null;
    if (tab && tab.isConnected) tab.click();
  }

  function settle() {
    if (ready) return;
    ready = true;
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = null; }
    replay();
  }

  function check() {
    if (dataReady()) settle();
  }

  document.addEventListener('click', function (event) {
    if (ready) return;
    const target = event.target;
    const tab = target && target.closest ? target.closest('.tab') : null;
    if (!tab || !tab.dataset || !tab.dataset.tab) return;
    event.preventDefault();
    event.stopPropagation();
    queuedTab = tab;
    if (dataReady()) { settle(); return; }
    check();
    if (!pollTimer) pollTimer = setInterval(check, 50);
    if (!releaseTimer) {
      releaseTimer = setTimeout(function () {
        if (ready) return;
        ready = true;
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
        replay();
      }, 30000);
    }
  }, true);

  check();
  if (!ready) pollTimer = setInterval(check, 50);
})();
