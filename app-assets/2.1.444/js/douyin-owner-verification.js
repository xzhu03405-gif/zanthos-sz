import {api} from './api.js';
import {workspaceGeneration,assertWorkspaceGeneration} from './customer-workspace.js';

/** Owner status is a separate protocol; do not poll/commit these IDs as QR sessions. */
export function createDouyinOwnerVerificationUi({request=api,doc=document,
  generation=workspaceGeneration,assertGeneration=assertWorkspaceGeneration,
  setTimer=setTimeout,clearTimer=clearTimeout}={}){
  let active=null;
  return async function openOwnerVerification(accountId){
    if(active){if(active.accountId===accountId){if(!active.dialog.open)active.dialog.showModal();return;}await active.stop();if(active)throw Error('请先结束原本人验证事务。');}
    const epoch=generation(),dialog=doc.createElement('dialog');dialog.className='account-authorization-dialog';
    const head=doc.createElement('div');head.className='modal-head';
    const title=doc.createElement('h2');title.textContent='验证该目标本人';head.append(title);
    const body=doc.createElement('div');body.className='modal-body';
    const explanation=doc.createElement('p');explanation.textContent='此操作核验所选目标本人。共享平台读取者登录态与此验证分开。';
    const status=doc.createElement('p');status.setAttribute('role','status');status.textContent='正在建立本人验证事务…';
    const error=doc.createElement('p');error.setAttribute('role','alert');body.append(explanation,status,error);
    const foot=doc.createElement('div');foot.className='modal-foot';
    const stopButton=doc.createElement('button');stopButton.type='button';stopButton.className='btn ghost';stopButton.textContent='停止本次验证并关闭';foot.append(stopButton);
    dialog.append(head,body,foot);doc.body.append(dialog);dialog.showModal();
    const endpoint='/api/accounts/'+encodeURIComponent(accountId)+'/douyin-owner-verification';
    let timer=null,closed=false,busy=false,starting=null;
    const current=()=>{assertGeneration(epoch);return !closed;};
    const destroy=()=>{closed=true;clearTimer(timer);dialog.close();dialog.remove();if(active?.dialog===dialog)active=null;};
    const render=value=>{
      if(value?.kind!=='douyin-owner-verification')throw Error('本人验证状态协议不匹配。');
      status.textContent=value.note||'本次验证尚未完成。';
      if(value.target)title.textContent='验证该目标本人 · '+value.target.name;
      if(value.reason)error.textContent='原因：'+value.reason;
      return !['not-started','cancelled','verification-stopped','retry-unverified','ended-unverified','identity-ready-data-unverified','owner-commit-unbound','release-unconfirmed','owner-stored-readback'].includes(value.state);
    };
    async function stop(){
      if(busy||closed)return;busy=true;stopButton.disabled=true;clearTimer(timer);
      try{current();await starting?.catch(()=>{});await request(endpoint,{method:'DELETE'});current();destroy();}
      catch(problem){if(problem.code==='WORKSPACE_CHANGED'){destroy();return;}error.textContent=problem.message||'停止尚未确认，请重试。';}
      finally{busy=false;stopButton.disabled=false;}
    }
    async function poll(){
      if(closed||busy)return;
      try{current();const value=await request(endpoint);if(current()&&render(value))timer=setTimer(()=>void poll(),1500);}
      catch(problem){error.textContent=problem.message||'状态读取失败，请重新打开。';}
    }
    active={accountId,dialog,stop};stopButton.addEventListener('click',()=>void stop());
    dialog.addEventListener('cancel',event=>{event.preventDefault();void stop();});
    try{starting=request(endpoint,{method:'POST'});const value=await starting;if(current()&&!busy&&render(value))timer=setTimer(()=>void poll(),500);}
    catch(problem){error.textContent=problem.message||'本人验证未能开始。';}
  };
}
export const openDouyinOwnerVerification=createDouyinOwnerVerificationUi();
