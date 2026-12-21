import {api} from './api.js';
import {loadPlatform} from './data.js';
import {workspaceGeneration} from './customer-workspace.js';
import {esc,toast} from './util.js';
import {isMobileClient} from './ui-preferences.js';
import {platOf} from './state.js';
let dialog;
export function openBrowserLogin(platform){
 if(isMobileClient||dialog?.open)return;
 dialog=document.createElement('dialog');dialog.className='settings-dialog';dialog.id='browserLoginDialog';
 dialog.innerHTML=`<div class="modal-head"><h2>${esc(platOf(platform).label)} · 读取浏览器登录</h2><button class="icon-btn" data-close aria-label="关闭">×</button></div><form><div class="modal-body"><p>读取本机 Edge 或 Chrome 当前使用配置中的平台登录，官网核验成功后保存。</p><label for="browserLoginSource">浏览器</label><select id="browserLoginSource"><option value="auto">自动选择</option><option value="Edge" translate="no">Edge</option><option value="Chrome" translate="no">Chrome</option></select><p class="hint">读取失败保留现有登录；监测目标和历史数据保持不变。</p><p role="status" aria-live="polite" data-status></p></div><div class="modal-foot"><button type="button" class="btn ghost" data-cancel>取消</button><button class="btn primary" type="submit">读取并核验</button></div></form>`;
 document.body.append(dialog);const current=dialog;let controller,completed=false;
 const close=()=>{controller?.abort();current.close();current.remove();if(dialog===current)dialog=null;};
 current.querySelector('[data-close]').onclick=close;current.querySelector('[data-cancel]').onclick=close;current.addEventListener('cancel',e=>{e.preventDefault();close();});
 current.querySelector('form').onsubmit=async e=>{
  const generation=workspaceGeneration();
  e.preventDefault();if(completed){close();return;}if(controller)return;controller=new AbortController();const submit=current.querySelector('[type=submit]'),select=current.querySelector('select'),status=current.querySelector('[data-status]');submit.disabled=true;select.disabled=true;status.textContent='正在读取并核验浏览器登录…';
  try{const result=await api(`/api/credentials/${platform}/browser`,{method:'POST',body:JSON.stringify({browser:select.value}),signal:controller.signal,timeoutMs:50000});if(!current.open)return;if(result.ok!==true||!result.credential?.hasCookie||!result.credential.uid)throw Error('官网尚未确认登录身份，未替换现有登录。');completed=true;submit.textContent='完成';current.querySelector('[data-cancel]').hidden=true;status.innerHTML=`<span>已核验并保存浏览器登录</span> · <b translate="no">${esc(result.credential.nickname||result.credential.uid)}</b> · <span translate="no">${esc(result.browser)}</span>`;void loadPlatform(platform,{generation}).catch(()=>{});toast('已核验并保存浏览器登录');}
  catch(error){if(current.open&&!controller.signal.aborted)status.textContent=error.message;}
  finally{controller=null;submit.disabled=false;select.disabled=completed;}
 };
 current.showModal();
}
