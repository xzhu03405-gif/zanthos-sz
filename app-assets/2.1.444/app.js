import {isMobileClient} from './js/ui-preferences.js';
// 2026-12-02 SZ：渲染进程内存自检（heap/DOM/timers，60s 一次 + beforeunload）。
import {startHeapProbe} from './js/heap-probe.js';

/**
 * 多平台账号监控台 —— 前端入口。
 *
 * 职责：组装各模块、绑定全局事件（tab 切换、弹窗关闭、顶部刷新）、启动应用。
 * 视图渲染、数据加载、弹窗等已拆分到 public/js/ 下各自模块。
 */

import { api } from './js/api.js';
import { S } from './js/state.js';
import { $, $$, $n, toast } from './js/util.js';
import { loadAll, applyTheme, renderSyncLine, setOnDataChanged } from './js/data.js';
import {allowCollectRefresh} from './js/refresh-throttle.js';
import {saveAccount,syncSourceFields,syncAccountRoleFields} from './js/modals.js';
import { bindGroupModal } from './js/groups.js';
import { startRuntimeRecovery, isRecoveryError } from './js/runtime-recovery.js';
import { transitionView } from './js/view-motion.js';
import {initializeCustomerWorkspace,applyCustomerWorkspaceControls,customerWorkspaceExpired,showWorkspaceStartupFailure,isCustomerWorkspace,expireCustomerWorkspace} from './js/customer-workspace.js';

startHeapProbe();

// Resolve the signed-in identity before content-review reads any local draft.
// The A workstation shell remains the only host; B's identity boundary is an
// additive privacy layer and does not choose a different renderer by role.
try{await initializeCustomerWorkspace();}catch(error){showWorkspaceStartupFailure(error);throw error;}
const [{render,openSettings},{refreshCollectionFreshness}]=await Promise.all([
  import('./js/bindings.js'),import('./js/views.js'),
]);

function syncNavigationState(tab){
  $$('.tab').forEach(item=>{
    const active=item.dataset.tab===tab;
    item.classList.toggle('active',active);
    if(active)item.setAttribute('aria-current','page');
    else item.removeAttribute('aria-current');
  });
}

function hasEnabledTab(tab){
  return $$('.tab:not(:disabled)').some(item=>item.dataset.tab===tab);
}

bindGroupModal();
const mobileWorkspaceQuery=typeof window!=='undefined'&&typeof window.matchMedia==='function'?window.matchMedia('(max-width: 700px)'):null;
function syncMobileWorkspace(){
  if(isMobileClient||mobileWorkspaceQuery?.matches)document.documentElement.classList.add('mobile-workspace');
  else document.documentElement.classList.remove('mobile-workspace');
}
syncMobileWorkspace();
mobileWorkspaceQuery?.addEventListener?.('change',syncMobileWorkspace);
const initialTab=new URL(location.href).searchParams.get('tab');
if(hasEnabledTab(initialTab)){
  S.tab=initialTab;syncNavigationState(initialTab);
}
let navigationDepth=Number(history.state?.zanthosDepth)||0;
history.replaceState({...(history.state||{}),zanthosTab:S.tab,zanthosDepth:navigationDepth},'',location.href);
const tabScrollPositions=new Map([[S.tab,Math.max(0,window.scrollY||0)]]);
const SILENT_HOME_REFRESH_MIN_MS=4000;
let lastSilentHomeRefreshAt=0;
function restoreTabScroll(tab){
  const top=tabScrollPositions.get(tab)||0;
  requestAnimationFrame(()=>window.scrollTo({top,behavior:'auto'}));
}
function refreshHomeSilently(){
  const now=Date.now();
  if(now-lastSilentHomeRefreshAt<SILENT_HOME_REFRESH_MIN_MS)return;
  lastSilentHomeRefreshAt=now;
  void loadAll({fresh:true}).catch(error=>{
    if(!isRecoveryError(error)){console.error('首页静默刷新失败',error);toast('后台刷新未完成，当前数据已保留');}
  });
}

// 数据变化后的重绘流水线（数据层不感知渲染细节）
setOnDataChanged(({platform}={}) => {
  if(Array.isArray(S.boot?.accounts)){const d=document.getElementById('runtimeRecovery');if(d?.open)try{d.close()}catch(_){}}
  if(platform){render({platform});return;}
  applyTheme();
  render();
  renderSyncLine();
  applyCustomerWorkspaceControls();
});

/* ----------------------------- tab 切换 ----------------------------- */

function openTab(next,{historyMode='push'}={}){
  if(!hasEnabledTab(next)||S.tab===next)return false;
  tabScrollPositions.set(S.tab,Math.max(0,window.scrollY||0));
  if(historyMode==='push'){
    navigationDepth+=1;
    history.pushState({zanthosTab:next,zanthosDepth:navigationDepth},'',location.href);
  }
  transitionView(()=>{
    syncNavigationState(next);
    S.tab=next;
    if(S.tab==='overview')S.groupId=null;
    render();
    applyCustomerWorkspaceControls();
    restoreTabScroll(next);
  });
  if(next==='overview')refreshHomeSilently();
  syncExitButton();
  return true;
}
window.__zanthosOpenTab=(next)=>openTab(next);
/* ★ 2026-12-04 18:16 SZ：子页面退出标识，与设置/刷新同排常驻顶栏。
   显示条件：导航栈有历史（navigationDepth>0）或当前不在 overview。
   点击行为：有历史则 back()，无历史则回 overview。 */
function syncExitButton(){
  const btn=document.getElementById('exitSubpage');
  if(!btn)return;
  // ★ 2026-12-04 19:28 SZ：只用 S.tab 判定。
  //   navigationDepth 只增不减（back() 只是 -1，不会归零），
  //   用它判定会导致回概览后按钮仍显示。
  const inSub = S.tab !== 'overview';
  btn.hidden = !inSub;
}

// ★ 2026-12-04 22:37 SZ（用户令）：账号卡片「查看原因和处理方法」展开后点「不再显示这个提醒」。
//   持久化在 localStorage（warning:<accountId>），下次渲染不再显示。
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dismiss-warn]');
  if (!b) return;
  e.preventDefault();
  const accountId = b.getAttribute('data-dismiss-warn');
  try {
    const KEY = 'zanthos.warnDismissed.v1';
    const s = new Set(JSON.parse(localStorage.getItem(KEY) || '[]'));
    s.add(String(accountId || ''));
    localStorage.setItem(KEY, JSON.stringify([...s]));
  } catch (_) {}
  const d = b.closest('details');
  if (d) d.remove();
});

document.getElementById('exitSubpage')?.addEventListener('click',()=>{
  if(navigationDepth>0){history.back();}
  else{openTab('overview');}
});

$$('.tab').forEach(t=>t.addEventListener('click',()=>openTab(t.dataset.tab)));
window.addEventListener('popstate',event=>{
  navigationDepth=Number(event.state?.zanthosDepth)||0;
  const target=event.state?.zanthosTab;
  openTab(hasEnabledTab(target)?target:'overview',{historyMode:'none'});
  // ★ 2026-12-04 19:26 SZ：back() 后 navigationDepth 可能仍>0，需重新判定退出按钮可见性
  syncExitButton();
});

/* ----------------------------- 弹窗关闭 ----------------------------- */

$$('[data-close]').forEach((b) =>
  b.addEventListener('click', async () => {
    const id = b.dataset.close;
    $n(id).classList.remove('open');
  }),
);
$$('.modal').forEach((m) =>
  m.addEventListener('click', async (e) => {
    if (e.target === m) {
      m.classList.remove('open');
    }
  }),
);

/* ----------------------------- 顶部刷新 ----------------------------- */

$n('btnSettings').addEventListener('click', openSettings);
document.getElementById('sidebarSettings')?.addEventListener('click',openSettings);
const settingsModal = $n('settingsModal');
$$('[data-settings-close]').forEach((button) => button.addEventListener('click', () => settingsModal.close()));
settingsModal.addEventListener('close', () => {
  document.body.classList.remove('settings-open');
  $n('btnSettings').setAttribute('aria-expanded', 'false');
  document.body.appendChild($n('toast'));
});
settingsModal.addEventListener('click', (event) => {
  if (event.target !== settingsModal) return;
  const bounds = settingsModal.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right
    || event.clientY < bounds.top || event.clientY > bounds.bottom) settingsModal.close();
});

window.__zanthosNavigateBack=async()=>{
  if(settingsModal.open){settingsModal.close();return true;}
  const openModal=$$('.modal.open').at(-1);
  if(openModal){
    openModal.classList.remove('open');
    return true;
  }
  if(S.groupId){S.groupId=null;render();return true;}
  if(navigationDepth>0){history.back();return true;}
  return false;
};

$n('btnRefresh').addEventListener('click', async () => {
  if (!allowCollectRefresh()) return;
  const b = $n('btnRefresh');
  b.disabled = true;
  b.setAttribute('aria-busy', 'true');
  toast('正在刷新数据，请稍候…');
  try {
    const result = await api('/api/poll', { method: 'POST' });
    await loadAll();
    toast(result.skipped ? '后台正在采集，已更新当前显示的数据' : `刷新完成：已采集 ${result.count ?? 0} 个账号`);
  } catch (e) {
    if (!isRecoveryError(e)) {
      console.error('刷新数据失败', e);
      toast(e.message || '刷新失败，请稍后重试');
    }
  } finally {
    b.disabled = false;
    b.removeAttribute('aria-busy');
  }
});

/* ----------------------------- 静态表单绑定 ----------------------------- */

$n('f_source').addEventListener('change', syncSourceFields);
$n('f_role').addEventListener('change', syncAccountRoleFields);
$n('btnSaveAccount').addEventListener('click', saveAccount);

document.addEventListener('keydown', async event => {
  if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
  // Native dialogs and the official verification keyboard handle their own Escape.
  if (document.querySelector('dialog:modal')) return;
  if ($n('accountModal').classList.contains('open')) {
    event.preventDefault();
    $n('accountModal').classList.remove('open');
  }
});

/* ----------------------------- Service Worker ----------------------------- */

if ('serviceWorker' in navigator && location.pathname!=='/workspace.html') {
  let reloadingForNewWorker=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(reloadingForNewWorker)return;
    reloadingForNewWorker=true;
    location.reload();
  });
  window.addEventListener('load',async()=>{
    try{
      const registration=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'});
      await registration.update();
    }catch{}
  });
}

/* ----------------------------- 启动 ----------------------------- */

if(location.pathname==='/workspace.html')await (await import('./js/device-workspace-ui.js')).mountDeviceWorkspace();
let firstDataDone;window.zanthosWorkstationReady=new Promise(resolve=>{firstDataDone=resolve;});
startRuntimeRecovery(async()=>{if(customerWorkspaceExpired()){firstDataDone?.({ok:false});firstDataDone=null;return;}try{await loadAll();firstDataDone?.({ok:true});}catch(error){firstDataDone?.({ok:false});if(!customerWorkspaceExpired())throw error;}finally{firstDataDone=null;}},{onSessionRequired:()=>{if(location.pathname!=='/workspace.html')void expireCustomerWorkspace();}});
setInterval(renderSyncLine, 1000); // 只更新倒计时，不另开数据轮询
setInterval(() => {
  if (document.visibilityState !== 'hidden') refreshCollectionFreshness();
}, 30_000);
setInterval(()=>{
  if(S.tab==='self'&&document.visibilityState!=='hidden')void import('./js/server-connections.js')
    .then(({loadServerConnections})=>loadServerConnections(()=>render(),{fresh:true}));
},60_000);
