import {openDouyinOwnerVerification} from './douyin-owner-verification.js';
import {loadServerConnections} from './server-connections.js';
import {isMobileClient,t} from './ui-preferences.js';
import {allowCollectRefresh} from './refresh-throttle.js';
import {mountSettingsSessionLinks} from './session-ui.js';
/**
 * 视图控制与事件绑定 —— render() 重绘当前标签页，bindView()/bindSettings() 绑定交互。
 */

import { api } from './api.js';
import { S, platOf } from './state.js';
import { $, $$, $n, toast } from './util.js';
import { loadAll, loadPlatform, refreshAllAfterMutation } from './data.js';
import { viewOverview, viewSelf, viewSelfDisabled, viewAccounts, viewBenchmarks, viewCopywriting, viewSettings } from './views.js';
import { mountCreatorLoginPage } from './server-connections.js';
import {openAccountModal,syncAccountRoleFields,renderPlatformChips,syncForm} from './modals.js';
import {confirmAction} from './confirmation.js';
import { openGroupModal } from './groups.js';
import {notifyStalledAccounts} from './stall-notify.js';
import {viewVideoCenter,loadVideoCenter,bindVideoCenter,viewBenchmarkInsights,bindBenchmarkInsights} from './video-center.js';
import {transitionView} from './view-motion.js';
import {mountCustomerSettings} from './customer-settings.js';
import {prepareUnionView} from './customer-union-features.js';
import {availabilityAvailable} from './availability.js';
import {isCustomerWorkspace,workspaceGeneration,assertWorkspaceGeneration} from './customer-workspace.js';

// Numeric abbreviations are generated from the current language, not translated text.
window.addEventListener('zanthos:language-changed',()=>{if(S.boot&&['overview','accounts','benchmarks','videos','self','copywriting'].includes(S.tab))render();});
const refreshingAccounts = new Set();
const accountMutationPath=id=>`${isCustomerWorkspace()?'/api/portal/accounts':'/api/accounts'}${id?'/'+encodeURIComponent(id):''}`;
let renderedKey = '', renderedHtml = '';
function sameDomShape(current,next){
  if(current.nodeType!==next.nodeType)return false;
  if(current.nodeType===Node.TEXT_NODE)return true;
  if(current.nodeType!==Node.ELEMENT_NODE)return current.nodeName===next.nodeName;
  if(current.tagName!==next.tagName||current.childNodes.length!==next.childNodes.length)return false;
  for(let index=0;index<current.childNodes.length;index++)if(!sameDomShape(current.childNodes[index],next.childNodes[index]))return false;
  return true;
}
function patchSameDom(current,next){
  if(current.nodeType===Node.TEXT_NODE){if(current.data!==next.data)current.data=next.data;return;}
  if(current.nodeType!==Node.ELEMENT_NODE)return;
  for(const attribute of [...current.attributes])if(!next.hasAttribute(attribute.name))current.removeAttribute(attribute.name);
  for(const attribute of [...next.attributes])if(current.getAttribute(attribute.name)!==attribute.value)current.setAttribute(attribute.name,attribute.value);
  for(let index=0;index<current.childNodes.length;index++)patchSameDom(current.childNodes[index],next.childNodes[index]);
}
function patchViewWithoutReload(root,html){
  const template=document.createElement('template');template.innerHTML=html;
  if(root.childNodes.length!==template.content.childNodes.length)return false;
  for(let index=0;index<root.childNodes.length;index++)if(!sameDomShape(root.childNodes[index],template.content.childNodes[index]))return false;
  for(let index=0;index<root.childNodes.length;index++)patchSameDom(root.childNodes[index],template.content.childNodes[index]);
  return true;
}
function refreshButtons(root=$n('view')) {
  const setBusy=(button,busy)=>{
    if(button.disabled!==busy)button.disabled=busy;
    if(button.getAttribute('aria-busy')!==String(busy))button.setAttribute('aria-busy',String(busy));
  };
  root.querySelectorAll('[data-act="del"]').forEach(b=>setBusy(b,refreshingAccounts.has('delete:'+b.dataset.id)));
  root.querySelectorAll('[data-act="refresh"]').forEach(b => {
    setBusy(b,refreshingAccounts.has(b.dataset.id));
    const label=b.disabled?'获取中…':S.tab==='accounts'?'采集':'刷新';
    if(b.textContent!==label&&b.textContent!==t(label))b.textContent=label;
  });

}

function bindUpdatedSection(section) {
  bindTraffic(section,{warm:false});
  bindCardActions(section);
  refreshButtons(section);
}

function updateSection(current, next) {
  if(current){
    const open=new Set([...current.querySelectorAll('details[open][data-ui-key]')].map(el=>el.dataset.uiKey));
    for(const el of next.querySelectorAll('details[data-ui-key]'))if(open.has(el.dataset.uiKey))el.open=true;
    if(sameDomShape(current,next)){
      patchSameDom(current,next);
      bindUpdatedSection(current);
      return current;
    }
    const focused=current.contains(document.activeElement)?document.activeElement:null;
    current.replaceWith(next);
    if(focused?.dataset.act){
      const name=CSS.escape(focused.dataset.act);
      (next.querySelector(`[data-act="${name}"]`)||
        next.querySelector('[data-act="refresh"],[data-act="edit"]'))?.focus({preventScroll:true});
    }
  }
  bindUpdatedSection(next);
  return next;
}

function updateGridPlatform(grid, nextGrid, platform) {
  const current=new Map([...grid.children].filter(el=>el.dataset.accountId).map(el=>[el.dataset.accountId,el]));
  const next=[...nextGrid.children].filter(el=>el.dataset.accountId);
  const targetIds=new Set(next.filter(el=>el.dataset.accountPlatform===platform).map(el=>el.dataset.accountId));
  for(const [id,el] of current){
    if(el.dataset.accountPlatform===platform&&!targetIds.has(id)){el.remove();current.delete(id);}
  }
  let anchor=null;
  for(const el of next.reverse()){
    const id=el.dataset.accountId;
    const previous=current.get(id);
    if(el.dataset.accountPlatform===platform){
      if(!previous)grid.insertBefore(el,anchor);
      anchor=updateSection(previous,el);
    }else if(previous)anchor=previous;
  }
  const empty=grid.querySelector(':scope > .empty'),replacement=nextGrid.querySelector(':scope > .empty');
  if(empty&&!replacement)empty.remove();
  if(!empty&&replacement){
    grid.append(replacement);
    replacement.querySelector('[data-filter]')?.addEventListener('click',()=>{S.filter='all';render();});
  }
}

function renderPlatform(view, platform) {
  const template=document.createElement('template');
  if(S.tab==='self'){
    template.innerHTML=viewSelfDisabled(platform);
    const previous=view.querySelector(`[data-self-platform="${CSS.escape(platform)}"]`);
    if(previous&&template.content.firstElementChild)updateSection(previous,template.content.firstElementChild);
  }else if(S.tab==='accounts'||S.tab==='benchmarks'){
    template.innerHTML=S.tab==='accounts'?viewAccounts():viewBenchmarks();
    const grid=view.querySelector('.account-management-grid'),next=template.content.querySelector('.account-management-grid');
    if(grid&&next)updateGridPlatform(grid,next,platform);
  }else if(S.tab==='overview'&&S.groupId){
    template.innerHTML=viewOverview();
    const selector=`[data-group-platform="${CSS.escape(platform)}"]`;
    const previous=view.querySelector(selector),next=template.content.querySelector(selector);
    const empty=view.querySelector(':scope > .empty'),replacement=template.content.querySelector(':scope > .empty');
    const nextHero=template.content.querySelector('.ip-hero'),hero=view.querySelector('.ip-hero');
    if(hero&&nextHero)updateSection(hero,nextHero);
    if(previous&&!next)previous.remove();
    if(!previous&&next){
      const following=next.nextElementSibling?.dataset.groupPlatform;
      const anchor=following?view.querySelector(`[data-group-platform="${CSS.escape(following)}"]`):null;
      view.insertBefore(next,anchor);
    }
    if(next)updateSection(previous,next);
    if(empty&&!replacement)empty.remove();
    if(!empty&&replacement)view.append(replacement);
  }
}

/** 重绘当前标签页，并绑定视图内交互 */
let unmountPlatformPanels = null;
export function render({platform}={}) {
  const v = $n('view');
  const key = `${S.tab}:${S.groupId || ''}`;
  if(platform){
    if(key===renderedKey){renderPlatform(v,platform);renderedHtml='';}
    return;
  }
  // 「卡住没人管」的本机出口：卡片上的「已卡 N 小时」要求用户先打开应用才看得到，
  // 这里补一条不必打开应用的系统通知（内部有 30 秒节流与 6 小时冷却）。
  notifyStalledAccounts();
  prepareUnionView(S.tab);
  document.getElementById('app').classList.toggle('ip-detail', S.tab === 'overview' && !!(S.boot?.groups || []).find(g => g.id === S.groupId));
  const sameView = key === renderedKey;
  const detailKey = (el, i) => el.dataset.uiKey || el.id || `${i}:${el.querySelector('summary')?.textContent}`;
  const expanded = new Map(sameView ? [...v.querySelectorAll('details')].map((el,i)=>[detailKey(el,i),el.open]) : []);
  const focused = sameView && v.contains(document.activeElement) ? document.activeElement : null;
  const selection=focused&&typeof focused.selectionStart==='number'?[focused.selectionStart,focused.selectionEnd,focused.selectionDirection]:null;
  const focusKey = focused?.id ? `#${CSS.escape(focused.id)}` : focused?.closest('details[data-ui-key]') && focused.tagName === 'SUMMARY'
    ? `details[data-ui-key="${CSS.escape(focused.parentElement.dataset.uiKey)}"] > summary`
    : focused?.dataset.act && focused?.dataset.id ? `[data-act="${CSS.escape(focused.dataset.act)}"][data-id="${CSS.escape(focused.dataset.id)}"]` : null;
  const html = S.tab === 'self' ? viewSelf() : S.tab === 'accounts' ? viewAccounts()
    : S.tab === 'videos' ? viewVideoCenter()
    : S.tab === 'benchmarks' ? viewBenchmarks()+viewBenchmarkInsights()
    : S.tab === 'copywriting' ? viewCopywriting() : viewOverview();
  if (html !== renderedHtml || !sameView) {
    const patched=sameView&&patchViewWithoutReload(v,html);
    if(!patched)v.innerHTML = html;
    [...v.querySelectorAll('details')].forEach((el,i)=>{if(expanded.has(detailKey(el,i)))el.open=expanded.get(detailKey(el,i));});
    if(!patched)bindView();
    if (focusKey){const target=v.querySelector(focusKey);target?.focus({preventScroll:true});if(selection&&target?.setSelectionRange)try{target.setSelectionRange(...selection);}catch{}}
    renderedHtml = html; renderedKey = key;
  }
  refreshButtons();
  $$('.tab').forEach(tab=>tab.setAttribute('aria-current',tab.dataset.tab===S.tab?'page':'false'));
  if(S.tab!=='self'){unmountPlatformPanels?.();unmountPlatformPanels=null;}
  if(S.tab==='self'){
    void loadServerConnections(()=>render());
    unmountPlatformPanels=mountCreatorLoginPage(v);
  }
  if (S.tab === 'videos'||S.tab === 'benchmarks') void loadVideoCenter(render);
}

import {bindTraffic,clearTrafficCache} from './traffic.js';
export function bindView() {
  bindTraffic();
  document.querySelector('[data-empty-add]')?.addEventListener('click',()=>{window.__zanthosOpenTab?.('accounts');openAccountModal();});
  if(S.tab==='videos')bindVideoCenter(render);
  if(S.tab==='benchmarks')bindBenchmarkInsights(render);
  $n('btnNewGroup')?.addEventListener('click', () => openGroupModal());
  $$('#view [data-edit-group]').forEach(button => button.addEventListener('click', () => openGroupModal(button.dataset.editGroup)));
  $n('btnGroupBack')?.addEventListener('click', () => transitionView(()=>{ S.groupId = null; render(); window.scrollTo(0, 0); },{direction:'back'}));
  $$('#view [data-open-group]').forEach(button => button.addEventListener('click', () => transitionView(()=>{ S.groupId = button.dataset.openGroup; S.groupFilter = 'all'; render(); window.scrollTo(0, 0); },{direction:'forward'})));
  $$('#view [data-group-filter]').forEach(button => button.addEventListener('click', () => { S.groupFilter = button.dataset.groupFilter; render(); }));
  $$('#view [data-filter]').forEach((b) =>
    b.addEventListener('click', () => {
      S.filter = b.dataset.filter;
      render();
    }),
  );
  const openAccounts=filter=>{S.filter=filter;window.__zanthosOpenTab?.('accounts');};
  $n('view').querySelector('[data-review-attention]')?.addEventListener('click',()=>openAccounts('attention'));
  $n('view').querySelector('[data-open-accounts]')?.addEventListener('click',()=>{const empty=!(S.boot?.accounts||[]).some(a=>a.role!=='benchmark');openAccounts('all');if(empty)openAccountModal();});

  bindCardActions($n('view'));
  const add = $n('btnAdd');
  if (add) add.addEventListener('click', () => openAccountModal(null));
  // 对标账号池的「添加」复用同一个弹窗，只是把角色预置为对标。
  const addBenchmark = $n('btnAddBenchmark');
  if (addBenchmark) addBenchmark.addEventListener('click', () => { openAccountModal(null); $n('f_role').value = 'benchmark'; syncAccountRoleFields(); });
}

const boundCardActions=new WeakSet();
function bindCardActions(root){
  root.querySelectorAll('[data-act]').forEach(b=>{
    if(boundCardActions.has(b))return;boundCardActions.add(b);
    b.addEventListener('click',async e=>{
      e.stopPropagation();const {act,id}=b.dataset;
      if(act==='creator-page'){
        const platform=b.dataset.platform;
        if(!platform||b.disabled||isCustomerWorkspace())return;
        b.disabled=true;
        try{
          await api('/api/creator/'+encodeURIComponent(platform)+'/page',{method:'POST',body:JSON.stringify({
            theme:document.documentElement.dataset.theme==='light'?'light':'dark',language:document.documentElement.lang||'zh-CN',
          })});
          toast('已打开官方创作者平台');
        }catch(error){toast(error.message||'创作者平台暂未打开');}
        finally{b.disabled=false;}
        return;
      }
      if(act==='douyin-verify-target'){
        if(!id||b.disabled||isCustomerWorkspace())return;
        const account=S.boot?.accounts?.find(a=>a.id===id);
        if(!account||account.platform!=='douyin'||account.enabled===false)return;
        const key='owner:'+id;if(refreshingAccounts.has(key))return;
        refreshingAccounts.add(key);b.disabled=true;
        try{await openDouyinOwnerVerification(id);}
        catch(error){toast(error.message||'本人验证未能打开');}
        finally{refreshingAccounts.delete(key);b.disabled=false;}
        return;
      }
      if(act==='edit'){openAccountModal(id);return;}
      if(act==='add-plat'){openAccountModal(null);S.editingPlatform=b.dataset.plat;renderPlatformChips();syncForm();return;}
      if(!['del','refresh'].includes(act)||b.disabled)return;
      const generation=workspaceGeneration(),key=act==='del'?'delete:'+id:id;
      if(refreshingAccounts.has(key))return;
      const account=S.boot?.accounts?.find(a=>a.id===id);if(!account)return;
      refreshingAccounts.add(key);refreshButtons(root);
      try{
        if(act==='del'){
          if(!await confirmAction('确定删除「'+(account.name||account.uid)+'」？历史数据会保留在文件中。',{title:'删除账号',confirmLabel:'删除'}))return;
          assertWorkspaceGeneration(generation);
          await api(accountMutationPath(id),{method:'DELETE'});assertWorkspaceGeneration(generation);clearTrafficCache();
          await refreshAllAfterMutation({generation,successMessage:'账号已删除'});
        }else{
          const result=await Promise.race([
            api(accountMutationPath(id)+'/refresh',{method:'POST'}),
            new Promise((_,reject)=>setTimeout(()=>reject(Object.assign(Error('采集超时，请重试'),{code:'REFRESH_TIMEOUT'})),30000)),
          ]);
          assertWorkspaceGeneration(generation);clearTrafficCache();
          const snapshot=result?.snapshot;
          const memberCode=String(snapshot?.errorCode||snapshot?.memberStatus||'');
          const successMessage=snapshot?.ok===false
            ?(/DOUYIN|抖音/i.test(memberCode)?'抖音会话已降级，需重新扫码':(snapshot?.warn||'服务器本轮未取得有效数据'))
            :'服务器数据已刷新';
          await refreshAllAfterMutation({generation,successMessage});
        }
      }catch(error){if(error?.code!=='WORKSPACE_CHANGED')toast(error?.code==='REFRESH_TIMEOUT'?'采集超时：网络或后台较慢，请稍后重试':(error.message||'操作未完成，请重试'));}
      finally{refreshingAccounts.delete(key);refreshButtons();}
    });
  });
}

export function openSettings() {
  if (!S.boot) return toast('正在加载设置，请稍后再试');
  const dialog = $n('settingsModal');
  if (dialog.open) return;
  $n('settingsBody').innerHTML = viewSettings();
  bindSettings();
  dialog.showModal();
  $n('settingsBody').scrollTop = 0;
  document.body.classList.add('settings-open');
  $n('btnSettings')?.setAttribute('aria-expanded', 'true');
}

function connectionDisplayOrigin(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.origin : '';
  } catch { return ''; }
}

const connectionBindings=new WeakMap();
export function bindConnectionSettings({root=document,client=window.zanthosClient,pageOrigin=location.origin}={}) {
  const connection=root.getElementById('btnConnectionSettings'),details=root.getElementById('connectionInfo');
  const status=root.getElementById('connectionInfoStatus'),address=root.getElementById('connectionInfoOrigin');
  const close=root.getElementById('btnCloseConnectionInfo');
  if (!connection || !details || !status || !address || !close) return;
  connectionBindings.get(connection)?.();
  const controller=new AbortController(),signal=controller.signal,fallback=connectionDisplayOrigin(pageOrigin)||'未获取到';
  let generation=0,pending=false;
  const dispose=()=>{generation++;pending=false;controller.abort();};
  connectionBindings.set(connection,dispose);
  const refresh=async()=>{
    const current=++generation;pending=true;
    address.textContent=fallback;status.textContent='正在读取连接状态…';
    let value=null,failed=false;
    try { if (typeof client?.status==='function') value=await client.status(); } catch { failed=true; }
    if (current!==generation || !status.isConnected || !address.isConnected) return;
    pending=false;
    status.textContent=failed?(fallback==='未获取到'?'暂时无法读取客户端连接状态，也未获取服务器地址。':'暂时无法读取客户端连接状态，已显示当前页面地址。'):value
      ?(value.connected===true?'客户端已连接。':'客户端当前未连接。')
      :'正在使用当前页面的服务器连接。';
    address.textContent=connectionDisplayOrigin(value?.server)||fallback;
  };
  const hide=()=>{generation++;pending=false;details.hidden=true;connection.setAttribute('aria-expanded','false');connection.focus({preventScroll:true});};
  close.addEventListener('click',event=>{event.preventDefault();hide();},{signal});
  connection.addEventListener('click',event=>{
    event.preventDefault();
    if (!details.hidden) { hide(); return; }
    details.hidden=false;connection.setAttribute('aria-expanded','true');
    if(!pending)void refresh();
  },{signal});
  void refresh();
  return dispose;
}

export function bindSettings() {
  mountCustomerSettings({api,toast});
  mountSettingsSessionLinks();
  bindConnectionSettings();
  const save = async (settings) => {
    try {
      await api('/api/settings', { method: 'PUT', body: JSON.stringify(settings) });
      await loadAll();
      toast('设置已保存');
    } catch (error) {
      console.error('设置保存失败', error);
      toast('设置保存失败，请检查后台服务后重试');
    }
  };
  const bind = (id, key, transform = (v) => v) => {
    const el = $n(id);
    if (!el) return;
    const handler = async () => {
      const value = el.type === 'checkbox' ? el.checked : el.value;
      await save({ [key]: transform(value) });
    };
    el.addEventListener('change', handler);
  };
  bind('s_interval', 'intervalSeconds', Number);
  bind('s_demo', 'demoMode');

  bind('s_webhookType', 'webhookType');
  bind('n_statusChange', 'notify', (v) => ({ statusChange: v }));
  bind('n_statusAbnormal', 'notify', (v) => ({ statusAbnormal: v }));
  bind('n_desktopPopup', 'notify', (v) => ({ desktopPopup: v }));
  bind('n_followerDrop', 'notify', (v) => ({ followerDrop: Number(v) || 0 }));
  bind('n_paidDrop', 'notify', (v) => ({ paidDrop: Number(v) || 0 }));
  bind('n_fetchFail', 'notify', (v) => ({ fetchFail: v }));

  const url = $n('s_webhookUrl');
  if (url)
    url.addEventListener('blur', async () => {
      await save({ webhookUrl: url.value.trim() });
    });

  const ret = $n('s_retention');
  if (ret)
    ret.addEventListener('change', async () => {
      await save({ retentionDays: Number(ret.value) || 365 });
    });

  const poll = $n('btnPollNow');
  if (poll)
    poll.addEventListener('click', async () => {
      if (!allowCollectRefresh()) return;
      poll.disabled = true;
      poll.textContent = '采集中…';
      try {
        const r = await api('/api/poll', { method: 'POST' });
        toast(r.skipped ? '后台正在采集，请稍候查看结果' : `采集完成：${r.count ?? 0} 个账号`);
        await loadAll();
      } catch (e) {
        console.error('设置中立即采集失败', e);
        toast('采集失败，请检查后台服务后重试');
      } finally {
        poll.disabled = false;
        poll.textContent = '立即采集一轮';
      }
    });

  const test = $n('btnTestNotify');
  if (test)
    test.addEventListener('click', async () => {
      try {
        await api('/api/settings', { method: 'PUT', body: JSON.stringify({ webhookUrl: $n('s_webhookUrl').value.trim() }) });
        const r = await api('/api/test-notify', { method: 'POST' });
        toast(r.ok ? '测试通知已发送' : '发送失败：' + (r.error || '未知'));
      } catch (e) {
        toast(e.message);
      }
    });

  const integrationPayload=rotateSecret=>({
    enabled:$n('i_webhookEnabled')?.checked===true,
    endpoint:$n('i_webhookEndpoint')?.value.trim()||'',
    eventTypes:[...document.querySelectorAll('#i_eventTypes input:checked')].map(input=>input.value),
    rotateSecret,
  });
  const showIntegrationSecret=value=>{
    const box=$n('integrationSecret');if(!box||!value)return;
    box.hidden=false;box.textContent=value;
    box.title='请立即复制并安全保存；关闭后不再显示';
  };
  const saveIntegration=async rotateSecret=>{
    const result=await api('/api/integrations/webhook',{method:'PUT',body:JSON.stringify(integrationPayload(rotateSecret))});
    if(result.connector?.signingSecret)showIntegrationSecret(result.connector.signingSecret);
    if(S.boot){const {signingSecret:_,...safeConnector}=result.connector||{};S.boot.integrations={...(S.boot.integrations||{}),connector:safeConnector};}
    toast(rotateSecret?'新签名密钥已生成，请立即保存':'自动化连接已保存');
    return result;
  };
  const integrationSave=$n('btnSaveIntegration');
  if(integrationSave)integrationSave.addEventListener('click',async()=>{try{await saveIntegration(false);}catch(error){toast(error.message||'保存自动化连接失败');}});
  const integrationRotate=$n('btnRotateIntegrationSecret');
  if(integrationRotate)integrationRotate.addEventListener('click',async()=>{
    if(!await confirmAction('旧签名密钥会立即失效，确定生成新密钥？',{title:'更新签名密钥',confirmLabel:'生成'}))return;
    try{await saveIntegration(true);}catch(error){toast(error.message||'生成签名密钥失败');}
  });
  const integrationTest=$n('btnTestIntegration');
  if(integrationTest)integrationTest.addEventListener('click',async()=>{
    integrationTest.disabled=true;
    try{await saveIntegration(false);const result=await api('/api/integrations/webhook/test',{method:'POST'});toast(result.ok?'测试事件已送达':'测试事件发送失败');}
    catch(error){toast(error.message||'测试事件发送失败');}
    finally{integrationTest.disabled=false;}
  });
  const analyticsSync=$n('btnSyncAnalytics');
  if(analyticsSync)analyticsSync.addEventListener('click',async()=>{
    analyticsSync.disabled=true;
    try{const result=await api('/api/integrations/analytics/sync',{method:'POST'});if(S.boot)S.boot.analytics=result;
      const counts=result.counts||{};$n('analyticsStatus').textContent=`账号 ${counts.accounts||0} 个 · 快照 ${counts.snapshots||0} 条 · 作品观测 ${counts.videos||0} 条`;toast('分析数据已同步');}
    catch(error){toast(error.message||'分析数据同步失败');}finally{analyticsSync.disabled=false;}
  });
  const analyticsDownload=$n('btnDownloadAnalytics');
  if(analyticsDownload)analyticsDownload.addEventListener('click',()=>{location.href='/api/integrations/analytics/download';});
  const saveMatomo=async()=>{
    const result=await api('/api/integrations/matomo',{method:'PUT',body:JSON.stringify({enabled:$n('i_matomoEnabled')?.checked===true,
      endpoint:$n('i_matomoEndpoint')?.value.trim()||'',siteId:$n('i_matomoSiteId')?.value.trim()||''})});
    if(S.boot)S.boot.matomo=result;toast('Matomo 连接已保存');return result;
  };
  const matomoSave=$n('btnSaveMatomo');if(matomoSave)matomoSave.addEventListener('click',async()=>{try{await saveMatomo();}catch(error){toast(error.message||'保存 Matomo 连接失败');}});
  const matomoTest=$n('btnTestMatomo');if(matomoTest)matomoTest.addEventListener('click',async()=>{matomoTest.disabled=true;try{await saveMatomo();const result=await api('/api/integrations/matomo/test',{method:'POST'});toast(result.ok?'Matomo 测试事件已送达':'Matomo 测试事件发送失败');}catch(error){toast(error.message||'Matomo 测试事件发送失败');}finally{matomoTest.disabled=false;}});
  const saveCustomerOps=async()=>{const result=await api('/api/integrations/customer-ops',{method:'PUT',body:JSON.stringify({
    espocrm:{enabled:$n('i_espoEnabled')?.checked===true,endpoint:$n('i_espoEndpoint')?.value.trim()||'',apiKey:$n('i_espoKey')?.value||''},
    chatwoot:{enabled:$n('i_chatwootEnabled')?.checked===true,endpoint:$n('i_chatwootEndpoint')?.value.trim()||'',accountId:$n('i_chatwootAccount')?.value.trim()||'',token:$n('i_chatwootToken')?.value||''},
  })});if(S.boot)S.boot.customerOps=result;for(const id of ['i_espoKey','i_chatwootToken'])if($n(id))$n(id).value='';toast('客户运营连接已保存');return result;};
  const customerSave=$n('btnSaveCustomerOps');if(customerSave)customerSave.addEventListener('click',async()=>{try{await saveCustomerOps();}catch(error){toast(error.message||'保存客户运营连接失败');}});
  const bindCustomerTest=(id,name,label)=>{const button=$n(id);if(button)button.addEventListener('click',async()=>{button.disabled=true;try{await saveCustomerOps();const result=await api(`/api/integrations/customer-ops/${name}/test`,{method:'POST'});toast(result.ok?`${label} 连接正常`:`${label} 连接失败`);}catch(error){toast(error.message||`${label} 连接失败`);}finally{button.disabled=false;}});};
  bindCustomerTest('btnTestEspo','espocrm','EspoCRM');bindCustomerTest('btnTestChatwoot','chatwoot','Chatwoot');
  const customerSync=$n('btnSyncCustomerOps');if(customerSync)customerSync.addEventListener('click',async()=>{customerSync.disabled=true;try{await saveCustomerOps();const result=await api('/api/integrations/customer-ops/sync',{method:'POST'});toast(result.ok?'网页用户已同步':'部分用户同步失败，请检查连接');}catch(error){toast(error.message||'客户资料同步失败');}finally{customerSync.disabled=false;}});
  const saveStrapi=async()=>{const result=await api('/api/integrations/strapi',{method:'PUT',body:JSON.stringify({enabled:$n('i_strapiEnabled')?.checked===true,
    endpoint:$n('i_strapiEndpoint')?.value.trim()||'',collection:$n('i_strapiCollection')?.value.trim()||'',titleField:$n('i_strapiTitleField')?.value.trim()||'',bodyField:$n('i_strapiBodyField')?.value.trim()||'',token:$n('i_strapiToken')?.value||''})});
    if(S.boot)S.boot.strapi=result;if($n('i_strapiToken'))$n('i_strapiToken').value='';window.dispatchEvent(new Event('operations-updated'));toast('Strapi 连接已保存');return result;};
  const strapiSave=$n('btnSaveStrapi');if(strapiSave)strapiSave.addEventListener('click',async()=>{try{await saveStrapi();}catch(error){toast(error.message||'保存 Strapi 连接失败');}});
  const strapiTest=$n('btnTestStrapi');if(strapiTest)strapiTest.addEventListener('click',async()=>{strapiTest.disabled=true;try{await saveStrapi();const result=await api('/api/integrations/strapi/test',{method:'POST'});toast(result.ok?'Strapi 连接正常':'Strapi 连接失败');}catch(error){toast(error.message||'Strapi 连接失败');}finally{strapiTest.disabled=false;}});

  const ex = $n('btnExport');
  if (ex) ex.addEventListener('click', () => void import('./device-workspace-ui.js').then(m=>m.exportWorkstation(24)).catch(e=>toast(e.message)));
  const ex7 = $n('btnExport7');
  if (ex7) ex7.addEventListener('click', () => void import('./device-workspace-ui.js').then(m=>m.exportWorkstation(168)).catch(e=>toast(e.message)));
}
