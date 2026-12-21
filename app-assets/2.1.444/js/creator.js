import {isMobileClient,getLanguage,getClientTheme} from './ui-preferences.js';
import {api} from './api.js';
import {S} from './state.js';
import {esc,fmtTime,toast} from './util.js';
import {openAccountModal,renderPlatformChips,syncForm} from './modals.js';
let active=null,last=0,loadedTargets=null,queued=null;
const targetKey=()=>JSON.stringify((S.boot?.accounts||[]).filter(a=>a.platform==='youtube').map(a=>[a.id,a.uid]));
export function loadCreators(render,force=false){
  if(isMobileClient)return;
  if(active){
    if(force&&!queued)queued=active.then(()=>{queued=null;return loadCreators(render,true);});
    return queued||active;
  }
  const targets=targetKey();if(!force&&targets===loadedTargets&&Date.now()-last<15000)return;
  loadedTargets=targets;
  // Publish the in-flight promise before rendering, since render calls this loader again.
  active=Promise.resolve().then(async()=>{
    S.creatorsLoading=true;S.creatorsError='';if(S.tab==='self')render();
    try{
      const d=await api('/api/creator/status');
      if(targets!==targetKey()){loadedTargets=null;return;}
      if(!d?.platforms||typeof d.platforms!=='object'||Array.isArray(d.platforms))throw Error('Invalid creator status');
      S.creators=d.platforms;
    }catch{
      if(targets===targetKey())S.creatorsError='创作者登录状态读取失败，已有登录不会退出。';else loadedTargets=null;
    }finally{last=Date.now();S.creatorsLoading=false;}
  }).finally(()=>{active=null;if(S.tab==='self')render();});return active;
}
export function creatorCards(){
  const loading=S.creatorsLoading||(!S.creators&&!S.creatorsError);
  const states={verified:'本人身份已核对',saved:'已保存创作者登录',pending:'等待官网身份结果',verification:'需要本人安全验证','not-connected':'未接入创作者后台',checking:loading?'正在读取登录状态…':'登录状态待核验'};
  const notice=S.creatorsError?`<div class="hint" role="alert"><p>${esc(S.creatorsError)}</p><button class="mini-btn" data-creators-retry>重新读取</button></div>`:loading?'<p class="hint" role="status">正在读取创作者登录状态…</p>':'';
  return `<section class="section" id="creatorLoginPanel"><h3>创作者账号登录</h3><p class="desc">频道会员、作品与收益数据以平台授权为准。</p>${notice}<div class="creator-grid">${(S.boot?.platforms||[]).map(p=>{
    const c=S.creators?.[p.key]||{};
    if(p.key==='youtube'){
      const channels=(S.boot?.accounts||[]).filter(a=>a.platform==='youtube').map(a=>{
        const saved=(c.channels||[]).find(ch=>ch.accountId===a.id&&ch.uid===a.uid);
        return {...saved,accountId:a.id,name:a.name||a.uid,state:S.creatorsError?'checking':saved?.state||'checking'};
      });
      return `<article class="acc-card" data-creator-platform="youtube" style="--plat-color:${p.color}"><div class="acc-top"><b>YouTube 创作者登录</b><span class="badge">频道授权</span></div><p class="hint">频道会员和后台指标使用创作者或获授权编辑的登录资料。</p>${channels.map(ch=>`<section class="section"><b translate="no">${esc(ch.name)}</b><p class="hint">${states[ch.state]||'待核验'}${ch.note?' · '+esc(ch.note):''}${ch.checkedAt?' · '+fmtTime(ch.checkedAt):''}</p><button class="mini-btn" data-youtube-creator="${esc(ch.accountId)}">登录 / 检查此频道后台</button></section>`).join('')||'<p class="hint">先在监测账号中添加频道，再在此管理创作者授权。</p><button class="mini-btn" data-creator-add-youtube>添加频道</button>'}</article>`;
    }
    return `<article class="acc-card" data-creator-platform="${p.key}" style="--plat-color:${p.color}"><div class="acc-top"><b>${esc(p.label)}</b><span class="badge">${states[S.creatorsError?'checking':c.state||'checking']||'待检查'}</span></div>
      ${c.identity?`<p><span translate="no">${esc(c.identity.nickname||'本人账号')}</span> · ${esc(c.identity.uid)}</p>`:''}
      ${c.note?`<p class="hint">${esc(c.note)}</p>`:''}
      <button class="mini-btn" data-creator-open="${p.key}">${['pending','verification','verified'].includes(c.state)?'查看已打开后台':'打开创作者后台'}</button>
      <details class="compact-help" data-ui-key="creator-fields:${p.key}"><summary>可用后台数据</summary><p>${(c.fields||[]).map(esc).join(' · ')||'正在读取平台分类…'}</p>${p.key==='channels'?`<p>微信扫码可从本页普通登录区进入；授权绑定所选视频号，未返回的作品和收益字段保持未知。</p>`:''}</details>
    </article>`;
  }).join('')}</div></section>`;
}
export function bindCreators(render){
  document.querySelector('[data-creators-retry]')?.addEventListener('click',e=>{e.currentTarget.disabled=true;void loadCreators(render,true);});
  document.querySelector('[data-creator-add-youtube]')?.addEventListener('click',()=>{
    window.__zanthosOpenTab?.('accounts');openAccountModal();S.editingPlatform='youtube';renderPlatformChips();syncForm();
  });
  // 点击后不再打开站内对话框，直接把官方浏览器窗口显示到屏幕中央。
  document.querySelectorAll('[data-creator-open], [data-youtube-creator]').forEach(b=>b.addEventListener('click',()=>{
    const accountId=b.dataset.youtubeCreator,platform=accountId?'youtube':b.dataset.creatorOpen;
    if(!platform)return;
    b.disabled=true;
    const path='/api/creator/'+(platform==='youtube'?'youtube/'+encodeURIComponent(accountId):encodeURIComponent(platform))+'/page';
    void api(path,{method:'POST',body:JSON.stringify({theme:getClientTheme(),language:getLanguage()})})
      .then(()=>toast('已把官网窗口显示到屏幕中央，请在其中完成登录或验证。'))
      .catch(e=>toast(e.message))
      .finally(()=>{if(b.isConnected)b.disabled=false;});
  }));
  window.oncreatorsVerificationClosed=()=>void loadCreators(render,true);
}
window.addEventListener('creators-verification-closed',()=>window.oncreatorsVerificationClosed?.());
// unref：轮询只为刷新页面，不应阻止 Node 进程退出。
setInterval(()=>{if(S.tab==='self'&&Object.values(S.creators||{}).some(c=>['pending','verification','verified'].includes(c.state)||(c.channels||[]).some(ch=>['pending','verified'].includes(ch.state))))void loadCreators(()=>window.dispatchEvent(new Event('creators-updated')),true);},10000).unref?.();
