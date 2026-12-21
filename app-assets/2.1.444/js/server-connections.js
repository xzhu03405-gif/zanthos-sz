import {api} from './api.js';
import { createPlatformLoginPanel } from './platform-login-panel.js';
import {S,platOf} from './state.js';
import {esc,fmtTime} from './util.js';
import {supportsCreatorPage} from './platform-capabilities.js';
import {workspaceGeneration,assertWorkspaceGeneration,isCustomerWorkspace} from './customer-workspace.js';

const credentialLabels={available:'服务器已保存凭据（有效性以采集结果为准）',missing:'服务器尚无凭据',unknown:'凭据状态未确认'};
const collectionLabels={ready:'最近采集成功','no-sample':'尚无成功样本','last-attempt-failed':'最近一次采集失败'};
let snapshot=null,errorText='',loadedAt=0,inflight=null,scope=null;
export function validateServerNativeStatus(value){
  if(value?.mode!=='server-native'||value?.serverNative!==true||value?.sourceOfTruth!=='server'
    ||value?.client?.displayOnly!==true||value?.client?.loginAllowed!==false
    ||value?.client?.collectionAllowed!==false||value?.client?.simulatorAllowed!==false
    ||!Number.isSafeInteger(value.observedAt)||value.observedAt<=0||!Array.isArray(value.platforms))throw Error('服务器连接状态格式不符');
  const seen=new Set();
  const platforms=value.platforms.map(row=>{
    if(!row||typeof row.platform!=='string'||!/^[a-z][a-z0-9-]{0,31}$/.test(row.platform)||seen.has(row.platform)
      ||!Number.isSafeInteger(row.enabledAccounts)||row.enabledAccounts<0
      ||!(row.lastSuccessAt===null||(Number.isSafeInteger(row.lastSuccessAt)&&row.lastSuccessAt>0))
      ||!Object.hasOwn(credentialLabels,row.credentialState)||!Object.hasOwn(collectionLabels,row.collectionState))
      throw Error('服务器平台状态格式不符');
    seen.add(row.platform);
    return {platform:row.platform,enabledAccounts:row.enabledAccounts,lastSuccessAt:row.lastSuccessAt,
      credentialState:row.credentialState,collectionState:row.collectionState};
  });
  // Public allowlist: never retain response extensions such as paths, cookies or IDs.
  return {observedAt:value.observedAt,platforms};
}
export async function loadServerConnections(onChange=()=>{},{fresh=false}={}){
  const generation=workspaceGeneration();
  if(scope!==generation){snapshot=null;errorText='';loadedAt=0;scope=generation;}
  if(inflight?.generation===generation)return inflight.promise;
  if(!fresh&&Date.now()-loadedAt<15_000)return;
  const run={generation};
  run.promise=(async()=>{
    try{
      const next=validateServerNativeStatus(await api('/api/server-native/status',{cache:'no-store',reportRecovery:false}));
      assertWorkspaceGeneration(generation);
      const changed=JSON.stringify(snapshot)!==JSON.stringify(next)||!!errorText;
      snapshot=next;errorText='';loadedAt=Date.now();
      if(changed)onChange();
    }catch(error){
      if(error?.code==='WORKSPACE_CHANGED')return;
      if(generation!==workspaceGeneration())return;
      snapshot=null;errorText='服务器连接状态暂不可用';loadedAt=Date.now();onChange();
    }finally{if(inflight===run)inflight=null;}
  })();
  inflight=run;
  return run.promise;
}
// 2026-12-02 r10（用户令）：① 卡片用平台色做明显描边；② 每卡内账号改为下拉选择，change 即挂面板。
const accountRows=()=>Array.isArray(S.accounts)?S.accounts:(Array.isArray(S.boot?.accounts)?S.boot.accounts:[]);
// r10c/r10d：全局 :where(...) 规则用 border-color:var(--z-line)!important 压制普通内联，
// 故内联必须带 !important（inline !important 优先于样式表 !important）。
const cardStyle=(color)=>'--plat-color:'+esc(color)+';border:1.5px solid '+esc(color)+' !important;'
  +'border-radius:14px;box-shadow:0 6px 18px rgba(0,0,0,.28) !important;';

export function serverConnectionView(platform=null){
  if(scope!==workspaceGeneration()){snapshot=null;errorText='';loadedAt=0;}
  const rows=(snapshot?.platforms||[]).filter(row=>!platform||row.platform===platform);
  const accounts=accountRows().filter(a=>!platform||a.platform===platform);
  const byPlatform=new Map();
  for(const a of accounts){const key=a.platform||'unknown';if(!byPlatform.has(key))byPlatform.set(key,[]);byPlatform.get(key).push(a);}
  // 2026-12-02 SZ：固定 7 个平台卡（含小红书），无账号的平台也展示入口。
  const PLATFORM_ORDER=['douyin','bilibili','kuaishou','youtube','weibo','tiktok','xiaohongshu','facebook','instagram'];
  const ordered=[...PLATFORM_ORDER].map((key)=>[key, byPlatform.get(key)||[]]);
  for(const [key,list] of byPlatform) if(!PLATFORM_ORDER.includes(key)) ordered.push([key,list]);
  const cards=ordered.map(([key,list])=>{
    const label=platOf(key).label||key;
    // r10b：抖音主品牌色是 #111111（深色底描边隐形）⇒ 边框改用辅助色 #25F4EE；其余平台仍用品牌色。
    // r10c：品牌色以本表为准（platOf().color 对部分平台是占位 #888）。
    const CLIENT_ONLY=new Set(['xiaohongshu','kuaishou']);
    const PLAT_COLORS={douyin:'#25F4EE',bilibili:'#FB7299',kuaishou:'#FF6A00',youtube:'#FF0033',xiaohongshu:'#FF2442',weibo:'#E6162D',tiktok:'#25F4EE'};
    const BRIGHTEN={douyin:'#25F4EE'};
    const color=platOf(key).color||'var(--accent)';
    const borderColor=BRIGHTEN[key]||PLAT_COLORS[key]||color;
    const status=rows.find(r=>r.platform===key);
    const badge=status?('启用 '+status.enabledAccounts+' · '+(status.lastSuccessAt===null?'尚无成功':'最近成功 '+esc(fmtTime(status.lastSuccessAt,false)))):('账号 '+list.length);
    const options=list.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name||a.platformId||a.id)+'</option>').join('')
      || '<option value="">（暂无账号，请先在账号页添加）</option>';
    return '<article class="acc-card" data-creator-platform="'+esc(key)+'" style="'+cardStyle(borderColor)+'">'
      +'<div class="acc-top"><b>'+esc(label)+' 创作者登录</b><span class="badge">'+badge+'</span></div>'
      +'<p class="hint">'+esc(label)+' 创作者登录：扫码/验证/原密码登录均可，状态原文直接展示；凭据只保存在服务端与本机凭据库，采集时自动复用。</p>'
      +(!list.length?'<p class="hint" data-no-account>该平台暂无账号，添加后可在此登录。</p>':'')
      +'<label class="field"><span>选择账号</span><select data-acc-select="'+esc(key)+'" class="field-select" aria-label="选择'+esc(label)+'账号">'+options+'</select></label>'
      +'<div class="row-actions"><button class="mini-btn primary" type="button" data-login-start="'+esc(key)+'">开始登录</button>'
      +(typeof globalThis.zanthosClient?.openExternal==='function'
        ?'<button class="mini-btn" type="button" data-open-page="'+esc(key)+'">打开创作者平台网页</button>'
        :'<button class="mini-btn" type="button" disabled title="当前客户端未开放外部浏览器能力">打开创作者平台网页</button>')
      +'</div>'
      +(typeof globalThis.zanthosClient?.openExternal==='function'?'':'<p class="hint" data-open-page-unavailable>当前客户端暂不支持打开外部浏览器，请在系统浏览器手动打开创作者平台。</p>')
      +'<p class="hint" data-role="card-feedback" hidden></p>'
      +'<div data-panel-host="'+esc(key)+'"></div>'
      +'</article>';
  }).join('');
  if(platform)return cards;
  return '<section class="section" id="creatorLoginPanel" data-creator-login-page>'
    +'<h3>创作者 / 高级登录</h3>'
    +'<p class="desc">以下平台均可在服务端采集时复用登录态；选择账号后点「开始登录」，凭据只保存在服务端与本机凭据库。</p>'
    +(snapshot?'<p class="hint">状态读取于 '+esc(fmtTime(snapshot.observedAt,false))+'</p>':'<p class="hint" role="status">'+esc(errorText||'正在读取服务器状态…')+'</p>')
    +'<style>#creatorLoginPanel .creator-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}'
    +'@media (max-width:640px){#creatorLoginPanel .creator-grid{grid-template-columns:1fr}}</style>'
    +(cards?'<div class="creator-grid">'+cards+'</div>':'<p class="hint">（暂无账号）</p>')
    +'</section>';
}

// 挂载：卡片上的「开始登录」直接展开面板并立即开始；「打开创作者平台网页」走 IPC（不需要账号）。
export function mountCreatorLoginPage(root,{create=createPlatformLoginPanel}={}){
  if(!root)return ()=>{};
  const page=root.querySelector('#creatorLoginPanel')||root;
  const panels=new Map();
  const feedback=(platformKey,text)=>{
    const card=page.querySelector('[data-creator-platform="'+platformKey+'"]');
    const el=card&&card.querySelector('[data-role="card-feedback"]');
    if(!el)return;
    el.hidden=!text; el.textContent=text||'';
  };
  function mountFor(platformKey,{autoStart=false}={}){
    const host=page.querySelector('[data-panel-host="'+platformKey+'"]');
    const select=page.querySelector('[data-acc-select="'+platformKey+'"]');
    if(!host||!select){feedback(platformKey,'页面缺少面板容器（请重开「创作者登录」页）');return null;}
    const account=accountRows().find(a=>a.id===select.value)||null;
    if(!account){feedback(platformKey,'未找到该平台账号，请先在「账号」页添加后再登录。');return null;}
    feedback(platformKey,'');
    const prev=panels.get(platformKey);
    if(prev){prev.destroy();panels.delete(platformKey);}
    host.replaceChildren();
    let panel=null;
    try{ panel=create({account,platform:account.platform}); }
    catch(error){ feedback(platformKey,'登录面板初始化失败：'+(error&&error.message||error)); return null; }
    host.replaceChildren(panel.element);
    panels.set(platformKey,panel);
    if(autoStart){
      const start=panel.element.querySelector('[data-role="start"]');
      if(start)start.click(); else feedback(platformKey,'面板缺少「开始登录」按钮');
    }
    return panel;
  }
  const onStart=(event)=>{
    const b=event.target?.closest?.('[data-login-start]');
    if(!b||!page.contains(b))return;
    mountFor(b.dataset.loginStart,{autoStart:true});
  };
  const onOpen=(event)=>{
    const b=event.target?.closest?.('[data-open-page]');
    if(!b||!page.contains(b))return;
    const platform=b.dataset.openPage;
    const api=globalThis.zanthosClient?.platformLogin;
    // 2026-12-02 SZ：优先走服务端路由（已实测 6/7 平台 200，托管窗口），IPC 仅作降级。
    const ipcFallback=()=>{
      if(typeof api?.openCreatorPage!=='function'){feedback(platform,'当前客户端不支持打开外部页面');return;}
      Promise.resolve(api.openCreatorPage({platform})).then((r)=>{
        feedback(platform, r&&r.ok===false?('打开失败：'+(r.message||r.error||r.detail||r.code||'UNKNOWN')):'');
      }).catch((error)=>{feedback(platform,'打开失败：'+(error&&error.message||error));});
    };
    feedback(platform,'正在打开官方创作者窗口…');
    fetch('/api/creator/'+encodeURIComponent(platform)+'/page',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({theme:'dark',language:'zh'}),credentials:'same-origin',
    }).then(async (response)=>{
      let data=null; try{data=await response.json();}catch(handledError){data=null;}
      if(response.ok&&data&&!data.code){
        const state=String(data.state||'');
        feedback(platform,state?('已打开官方创作者窗口（状态：'+state+'）'):'已打开官方创作者窗口');
        return;
      }
      if(data&&data.code==='CREATOR_PAGE_UNAVAILABLE'){feedback(platform,'该平台没有可用的官方创作者平台入口');return;}
      ipcFallback();
    }).catch(()=>ipcFallback());
  };
  page.addEventListener('click',onStart);
  page.addEventListener('click',onOpen);
  return ()=>{
    page.removeEventListener('click',onStart);
    page.removeEventListener('click',onOpen);
    for(const p of panels.values())p.destroy();
    panels.clear();
  };
}
