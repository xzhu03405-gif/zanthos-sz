/** Shared desktop/mobile code entry. Values stay in memory until one POST. */
export function createVerificationCodeForm(anchor,submit){
 const form=document.createElement('form');form.className='verification-code-form';form.hidden=true;
 const label=document.createElement('label'),input=document.createElement('input'),button=document.createElement('button'),note=document.createElement('p');
 label.textContent='手机验证码';input.type='text';input.inputMode='numeric';input.autocomplete='one-time-code';input.setAttribute('aria-label','手机验证码');input.placeholder='输入手机收到的验证码';input.required=true;
 button.type='submit';button.className='btn primary';button.textContent='提交验证码';note.className='hint';note.setAttribute('role','status');
 label.append(input);form.append(label,button,note);anchor.after(form);
 let current=null,busy=false,epoch=0;
 form.onsubmit=async event=>{
  event.preventDefault();if(!current||busy)return;const code=input.value.trim();
  if(!new RegExp('^\\d{'+current.length+'}$').test(code)){note.textContent=`请输入 ${current.length} 位手机验证码`;return;}
  const id=current.id,version=epoch;busy=true;button.disabled=true;note.textContent='正在提交到当前官网验证页面…';input.value='';
  try{const result=await submit({challengeId:id,code});if(version!==epoch)return;note.textContent=result?.note||'验证码已提交，正在等待官网确认。';}
  catch(error){if(version===epoch)note.textContent=error.message||'提交暂未完成，请重试';}
  finally{if(version===epoch){busy=false;button.disabled=false;}}
 };
 return {update(descriptor){
  if(!descriptor){if(current){epoch++;input.value='';}current=null;busy=false;form.hidden=true;return;}
  if(current?.id!==descriptor.id){epoch++;input.value='';busy=false;button.disabled=false;note.textContent='在这里输入即可，无需打开后台浏览器。';}
  current=descriptor;input.maxLength=descriptor.length;input.pattern='[0-9]{'+descriptor.length+'}';form.hidden=false;
  if(descriptor.error&&!busy)note.textContent=descriptor.error;
 },destroy(){epoch++;current=null;input.value='';form.remove();}};
}
