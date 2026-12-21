/** Manual interaction with the person's current official verification page. */
export function createOfficialVerification(anchor,submit,{label='平台',autoFit=true,directInput=true,onAction=()=>{}}={}){
 const box=document.createElement('section'),stage=document.createElement('div'),image=document.createElement('img'),keyboard=document.createElement('textarea'),toolbar=document.createElement('div'),openKeyboard=document.createElement('button'),note=document.createElement('p');
 box.className='official-verification';box.hidden=true;box.setAttribute('aria-label',label+'官方安全验证');
 stage.className='official-verification-stage';stage.style.cssText='position:relative;width:100%;height:min(55vh,620px);min-height:140px;overflow:hidden;background:#080f1b;border-radius:10px;';
 image.alt='当前'+label+'官方验证页面，点击输入框后可输入文字，也可点击、拖动或滚动';image.draggable=false;
 image.style.cssText='display:block;width:100%;height:100%;object-fit:contain;touch-action:none;user-select:none;cursor:pointer;';
 keyboard.className='official-verification-keyboard';keyboard.setAttribute('aria-label','官网验证键盘输入');keyboard.setAttribute('autocomplete','off');keyboard.setAttribute('autocapitalize','off');keyboard.spellcheck=false;keyboard.tabIndex=-1;
 keyboard.style.cssText='position:absolute;left:0;bottom:0;width:1px;height:1px;min-height:0;padding:0;border:0;opacity:0;pointer-events:none;font:16px system-ui;resize:none;';
 toolbar.className='official-verification-toolbar';openKeyboard.type='button';openKeyboard.className='mini-btn';openKeyboard.textContent='键盘输入';
 note.className='hint';note.setAttribute('role','status');const help='点击官网输入框后可输入中文、粘贴和编辑；滚轮滚动，Ctrl＋滚轮缩放官网。';note.textContent=help;
 const zoomOut=document.createElement('button'),zoomIn=document.createElement('button'),zoomFit=document.createElement('button'),zoomLabel=document.createElement('span');
 for(const [button,text,aria]of [[zoomOut,'−','缩小官网字体'],[zoomIn,'＋','放大官网字体'],[zoomFit,'适配字号','使官网字体适配当前窗口']]){button.type='button';button.className='mini-btn';button.textContent=text;button.setAttribute('aria-label',aria);}
 zoomLabel.className='official-zoom-label';
 stage.append(image,keyboard);toolbar.append(openKeyboard,zoomOut,zoomLabel,zoomIn,zoomFit,note);box.append(stage,toolbar);anchor.after(box);
 let current=null,points=null,started=0,busy=false,lastAt=0,pending=null,epoch=0,timer=null,queue=[],composing=false,compositionCommit=null,focused=false;
 let fittedDocument=null,mouseButton='left',clickCount=1,lastClick=null;
 const available=()=>!!current&&!box.hidden&&Date.now()-lastAt<=5000;
 function geometry(){const r=image.getBoundingClientRect(),scale=Math.min(r.width/current.width,r.height/current.height);return {x:r.x+(r.width-current.width*scale)/2,y:r.y+(r.height-current.height*scale)/2,width:current.width*scale,height:current.height*scale,scale};}
 function point(e,clamp=true){const r=geometry(),x=(e.clientX-r.x)/r.scale,y=(e.clientY-r.y)/r.scale;if(!clamp&&(x<0||y<0||x>=current.width||y>=current.height))return null;return {x:Math.max(0,Math.min(current.width-1,x)),y:Math.max(0,Math.min(current.height-1,y)),t:Math.min(8000,Math.round(performance.now()-started))};}
 function focusKeyboard(){if(!available())return;focused=true;keyboard.focus({preventScroll:true});stage.classList.add('keyboard-active');note.textContent=help;}
 openKeyboard.onclick=focusKeyboard;
 function zoom(value){if(!available()||!current.zoomSupported||busy||points)return;enqueue({action:'zoom',zoom:Math.round(Math.max(.75,Math.min(3,value))*100)/100});}
 function fitFont(){if(!available()||!current.zoomSupported)return;const target=parseFloat(getComputedStyle(anchor).fontSize)||14;zoom(target/((current.fontSize||16)*geometry().scale));}
 zoomOut.onclick=()=>zoom((current?.zoom||1)-.1);zoomIn.onclick=()=>zoom((current?.zoom||1)+.1);zoomFit.onclick=fitFont;
 keyboard.onblur=()=>{focused=false;keyboard.value='';composing=false;stage.classList.remove('keyboard-active');};
 async function drain(){
  if(busy||!queue.length)return;busy=true;const version=epoch;
  try{
   while(queue.length&&version===epoch){
    if(!available())throw Error('画面连接已中断，请等待官网画面更新后重新输入');
    const next=queue.shift();await submit(next);if(version===epoch)onAction();
   }
   if(version===epoch)note.textContent='已同步操作，请查看官网下一步提示。';
  }catch(error){if(version===epoch){queue=[];note.textContent=error.message||'操作暂未完成，请重试';}}
  finally{if(version===epoch){busy=false;if(pending){const next=pending;pending=null;update(next);}if(queue.length)void drain();}}
 }
 function enqueue(value){
  if(!available())return;const action={viewId:current.id,...value},last=queue.at(-1);
  if(last?.action==='text'&&action.action==='text'&&last.viewId===action.viewId&&last.text.length+action.text.length<=4096)last.text+=action.text;
  else if(last?.action==='mouse'&&action.action==='mouse'&&last.phase==='move'&&action.phase==='move'&&last.viewId===action.viewId)queue[queue.length-1]=action;
  else if(queue.length<100)queue.push(action);else{note.textContent='输入较快，请稍候再继续。';return;}
  void drain();
 }
 const flushText=()=>{if(composing)return;const text=keyboard.value;keyboard.value='';if(text)for(let i=0;i<text.length;i+=4096)enqueue({action:'text',text:text.slice(i,i+4096)});};
 keyboard.addEventListener('compositionstart',()=>{composing=true;compositionCommit=null;});
 keyboard.addEventListener('compositionend',e=>{composing=false;const text=typeof e.data==='string'?e.data:keyboard.value;keyboard.value='';compositionCommit=text;if(text)enqueue({action:'text',text});setTimeout(()=>{compositionCommit=null;},0);});
 keyboard.oninput=e=>{if(e.isTrusted&&!e.isComposing&&!composing){if(compositionCommit&&keyboard.value===compositionCommit){keyboard.value='';return;}flushText();}};
 keyboard.onpaste=e=>{if(!e.isTrusted)return;e.preventDefault();const text=e.clipboardData?.getData('text/plain');keyboard.value='';if(text)for(let i=0;i<text.length;i+=4096)enqueue({action:'text',text:text.slice(i,i+4096)});};
 keyboard.onkeydown=e=>{
  if(!e.isTrusted)return;e.stopPropagation();
  if(e.isComposing||composing||!available())return;
  let key=e.key;const edit=['Backspace','Delete','Tab','Enter','Escape','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'];
  if((e.ctrlKey||e.metaKey)&&key.toLowerCase()==='a')key='Control+A';
  else if(edit.includes(key)&&!e.altKey){if(e.ctrlKey||e.metaKey)key='Control+'+(e.shiftKey?'Shift+':'')+key;else if(e.shiftKey)key='Shift+'+key;}
  else {if((e.ctrlKey||e.metaKey)&&!['v','c','x'].includes(key.toLowerCase()))e.preventDefault();return;}
  e.preventDefault();flushText();enqueue({action:'key',key});
 };
 image.onpointerdown=e=>{
  if(!e.isTrusted||!available()||points||!(directInput?[0,1,2].includes(e.button):e.button===0))return;
  started=performance.now();const p=point(e,false);if(!p)return;
  e.preventDefault();points=[{...p,t:0}];image.setPointerCapture(e.pointerId);
  mouseButton=['left','middle','right'][e.button];clickCount=lastClick&&started-lastClick.at<450&&Math.hypot(p.x-lastClick.x,p.y-lastClick.y)<6&&lastClick.button===mouseButton?2:1;
  if(directInput&&current.mouseSupported)enqueue({action:'mouse',phase:'down',button:mouseButton,clickCount,x:p.x,y:p.y});
  const r=stage.getBoundingClientRect();keyboard.style.left=Math.max(0,e.clientX-r.x)+'px';keyboard.style.top=Math.max(0,e.clientY-r.y)+'px';keyboard.style.bottom='auto';focusKeyboard();
 };
 image.onpointermove=e=>{if(!points||!available())return;e.preventDefault();const p=point(e);if(p.t-points.at(-1).t>=30){if(directInput&&current.mouseSupported){points=[p];enqueue({action:'mouse',phase:'move',button:mouseButton,clickCount,x:p.x,y:p.y});}else if(points.length<79)points.push(p);}};
 function releasePointer(e){if(!points||!current)return;e?.preventDefault();const gesture=points,p=e?point(e):gesture.at(-1);points=null;
  if(directInput&&current.mouseSupported)enqueue({action:'mouse',phase:'up',button:mouseButton,clickCount,x:p.x,y:p.y});else{gesture.push(p);enqueue({points:gesture});}
  lastClick={...p,at:performance.now(),button:mouseButton};if(clickCount===2)lastClick=null;
 }
 image.onpointercancel=()=>releasePointer();image.onpointerup=releasePointer;image.onlostpointercapture=()=>releasePointer();
 image.oncontextmenu=e=>e.preventDefault();
 image.addEventListener('wheel',e=>{if(!e.isTrusted||!available()||points)return;const p=point(e,false);if(!p)return;e.preventDefault();if(e.ctrlKey||e.metaKey){zoom((current.zoom||1)+(e.deltaY<0?.1:-.1));return;}const unit=e.deltaMode===1?16:e.deltaMode===2?stage.clientHeight:1;enqueue({action:'wheel',x:p.x,y:p.y,deltaX:Math.max(-1600,Math.min(1600,e.deltaX*unit)),deltaY:Math.max(-1600,Math.min(1600,e.deltaY*unit))});},{passive:false});
 function fit(){if(box.hidden)return;const height=window.visualViewport?.height||innerHeight;stage.style.height=Math.max(140,Math.min(700,height*.58))+'px';stage.closest('.modal-card,dialog')?.style.setProperty('--verification-height',height+'px');}
 window.addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit);
 function update(value){
  clearTimeout(timer);timer=null;
  if(!value){epoch++;current=null;points=null;pending=null;busy=false;queue=[];keyboard.value='';keyboard.blur();composing=false;fittedDocument=null;box.hidden=true;image.removeAttribute('src');return;}
  lastAt=Date.now();timer=setTimeout(()=>{image.hidden=true;image.style.visibility='hidden';queue=[];keyboard.value='';note.textContent='正在重新连接官网验证页面，请稍候。';},5000);
  if((busy||points)&&(!directInput||!value.mouseSupported||current?.id!==value.id)){pending=value;return;}
  if(current?.id!==value.id){epoch++;queue=[];keyboard.value='';composing=false;note.textContent=help;}
  current=value;box.hidden=false;image.hidden=false;image.style.visibility='visible';if(image.getAttribute('src')!==value.image)image.src=value.image;
  for(const el of [zoomOut,zoomIn,zoomLabel,zoomFit])el.hidden=!value.zoomSupported;zoomLabel.textContent=Math.round((value.zoom||1)*100)+'%';
  fit();if(focused&&document.activeElement!==keyboard)keyboard.focus({preventScroll:true});
  if(autoFit&&value.zoomSupported&&fittedDocument!==value.documentId){fittedDocument=value.documentId;requestAnimationFrame(()=>{if(current?.documentId===fittedDocument)fitFont();});}
 }
 return {update,destroy(){update(null);window.removeEventListener('resize',fit);window.visualViewport?.removeEventListener('resize',fit);box.remove();}};
}
