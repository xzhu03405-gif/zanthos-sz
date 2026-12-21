import {confirmAction} from './confirmation.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy={title:['材料审核','Material review','Đánh giá tài liệu'],content:['文案审核','Content review','Đánh giá nội dung'],rules:['功能规则审核','Review supplied rules','Đánh giá quy tắc'],source:['授权源码审核','Review supplied source','Đánh giá mã được cấp quyền'],text:['待审核材料','Material to review','Tài liệu cần đánh giá'],start:['开始审核','Start review','Bắt đầu'],check:['本地文字检查','Local text check','Kiểm tra văn bản tại máy chủ'],cancel:['取消本轮','Cancel review','Hủy đánh giá'],reload:['刷新状态','Refresh status','Làm mới'],clear:['清空草稿','Clear draft','Xóa bản nháp'],export:['导出 Word','Export Word','Xuất Word'],history:['历史报告','Review history','Lịch sử'],evidence:['审核依据','Evidence','Bằng chứng'],library:['个人审核词库与流程','Private review library and workflow','Từ điển và quy trình riêng'],word:['词语','Term','Từ'],category:['分类','Category','Danh mục'],add:['添加词语','Add term','Thêm từ'],remove:['移除自定义词语','Remove custom term','Xóa từ riêng'],workflow:['审核流程','Review workflow','Quy trình'],save:['保存流程','Save workflow','Lưu quy trình'],wordsFile:['导入词库 JSON','Import library JSON','Nhập JSON'],promptFile:['导入流程文本','Import workflow text','Nhập quy trình'],url:['导入词库网址','Import word-list URL','Nhập URL từ điển'],importUrl:['导入网址','Import URL','Nhập URL'],upload:['导入文档 / 图片 / 音视频','Import document / image / media','Nhập tài liệu / ảnh / âm thanh'],cancelMedia:['取消文件处理','Cancel file processing','Hủy xử lý tệp'],download:['下载完整提取文本','Download extracted text','Tải văn bản trích xuất'],authorized:['我确认有权提交这段源码供审核','I am authorized to submit this source for review','Tôi có quyền gửi mã này để đánh giá'],sourceNote:['仅审核你提交的材料，不读取服务器源码或登录资料。','Reviews only your supplied material, without server source or sign-in data.','Chỉ đánh giá tài liệu bạn gửi, không đọc mã máy chủ hay dữ liệu đăng nhập.'],draftNote:['草稿自动保存在当前浏览器，刷新可恢复；退出、会话过期或切换账号／市场后清除，不会自动送审。','Drafts save automatically in this browser and survive refresh. Signing out, session expiry, or changing account/market clears them. They are not submitted automatically.','Bản nháp tự lưu trong trình duyệt và khôi phục khi tải lại. Đăng xuất, hết phiên hoặc đổi tài khoản/thị trường sẽ xóa bản nháp. Không tự gửi.'],mediaNote:['文件在服务器处理；提取内容需核对。只在开始审核后向已授权模型提交文字。','Files are processed on the server. Check the extracted text; model review starts only when you submit it.','Tệp được xử lý trên máy chủ. Kiểm tra văn bản trước khi gửi mô hình.'],loading:['正在读取…','Loading…','Đang tải…'],noReport:['尚无完成的审核报告。','No completed review yet.','Chưa có báo cáo hoàn tất.'],clearAsk:['清空当前账号的审核草稿？已完成的报告保留。','Clear this account’s draft? Completed reports are retained.','Xóa bản nháp của tài khoản này? Báo cáo đã xong vẫn được giữ.'],saving:['正在保存…','Saving…','Đang lưu…'],confirmed:['已保存','Saved','Đã lưu'],failure:['操作未完成，请重试。','The operation did not finish. Please retry.','Thao tác chưa hoàn tất, vui lòng thử lại.'],tooLong:['文本须为1至20000字；完整提取文本可下载后分段审核。','Use 1–20,000 characters; download longer text and review it in sections.','Dùng 1–20.000 ký tự; tải văn bản dài rồi chia phần để đánh giá.'],inputFile:['导入文字稿','Import text draft','Nhập bản thảo'],libraryLoad:['管理个人词库','Manage private library','Quản lý từ điển riêng'],hits:['本地命中线索（需结合上下文复核）','Local matches (review in context)','Kết quả cục bộ (cần xét ngữ cảnh)'],uncertainties:['待核实事项','Uncertainties','Điểm cần xác minh'],model:['审核模型','Review model','Mô hình đánh giá']};
export function createPortalAudit({root,api,getLanguage=()=> 'zh'}){
 let accountId='',data=null,result=null,local=null,library=null,media=null,error='',message='',text='',kind='content',sourceAuthorized=false,busy=false,active=false,generation=0,controller=null,timer=null,mediaBusy=false;
 let libraryFields={word:'',category:'custom',url:''};
 const traditional={title:'材料審核',content:'文案審核',rules:'功能規則審核',source:'授權原始碼審核',text:'待審核材料',start:'開始審核',check:'本機文字檢查',cancel:'取消本輪',reload:'重新整理狀態',clear:'清空草稿',export:'匯出 Word',history:'歷史報告',evidence:'審核依據',library:'個人審核詞庫與流程',word:'詞語',category:'分類',add:'新增詞語',remove:'移除自訂詞語',workflow:'審核流程',save:'儲存流程',wordsFile:'匯入詞庫 JSON',promptFile:'匯入流程文字',url:'匯入詞庫網址',importUrl:'匯入網址',upload:'匯入文件 / 圖片 / 音訊視訊',cancelMedia:'取消檔案處理',download:'下載完整擷取文字',authorized:'我確認有權提交這段原始碼供審核',sourceNote:'只審核你提交的材料，不讀取伺服器原始碼或登入資料。',draftNote:'草稿自動儲存在目前瀏覽器，重新整理可恢復；登出、工作階段到期或切換帳號／市場後清除，不會自動送審。',mediaNote:'檔案在伺服器處理；擷取內容需要核對。開始審核後才向已授權模型提交文字。',loading:'正在讀取…',noReport:'尚無完成的審核報告。',clearAsk:'清空目前帳號的審核草稿？已完成報告將保留。',saving:'儲存中…',confirmed:'已儲存',failure:'操作未完成，請重試。',tooLong:'文字須為1至20000字；完整擷取文字可下載後分段審核。',inputFile:'匯入文字稿',libraryLoad:'管理個人詞庫',hits:'本機命中線索（需結合上下文複核）',uncertainties:'待核實事項',model:'審核模型'};
 const t=key=>{const lang=getLanguage();return lang==='zh-TW'&&traditional[key]||copy[key]?.[lang==='en'?1:lang==='vi'?2:0]||key;};
 const legacyPrefixes=['zanthos-portal-audit-v1:'],contentDraftPrefix='zanthos-content-draft-v1:',scopedContentDraftPrefix=contentDraftPrefix+'customer:';
 const draftPrefix='zanthos-portal-audit-local-v2:',sessionKey='zanthos-portal-audit-session-v2',revocationKey='zanthos-portal-audit-revocation-v2';
 const scopedContentDraftKey=key=>typeof key==='string'&&key.startsWith(scopedContentDraftPrefix);
 const legacyKey=key=>typeof key==='string'&&(legacyPrefixes.some(prefix=>key.startsWith(prefix))||key.startsWith(contentDraftPrefix)&&!scopedContentDraftKey(key));
 const draftKey=key=>typeof key==='string'&&(legacyKey(key)||scopedContentDraftKey(key)||key.startsWith(draftPrefix));
 let session=null,identity=null,lastAccountId='',revoked=false,verifiedEpoch='',cleanupQueue=Promise.resolve();
 const validId=value=>typeof value==='string'&&value.length>0&&value.length<=256;
 const sessionOf=value=>value&&validId(value.userId)&&validId(value.sessionId)&&['global','vn'].includes(value.market)?{userId:value.userId,sessionId:value.sessionId,market:value.market}:null;
 const sameSession=(a,b)=>!!a&&!!b&&a.userId===b.userId&&a.sessionId===b.sessionId&&a.market===b.market;
 const sameIdentity=(a,b)=>sameSession(a,b)&&a.accountId===b.accountId&&a.scope===b.scope;
 const storageKey=value=>draftPrefix+encodeURIComponent(value.userId)+':'+value.market+':'+encodeURIComponent(value.accountId);
 const parse=value=>{try{return JSON.parse(value);}catch{return null;}};
 const epoch=()=>{try{return localStorage.getItem(revocationKey)||'';}catch{return '';}};
 function broadcast(){try{localStorage.setItem(revocationKey,crypto.randomUUID());}catch{}}
 async function eraseStores({legacyOnly=false,local=true}={}){
  const matches=legacyOnly?legacyKey:draftKey;
  for(const name of local?['localStorage','sessionStorage']:['sessionStorage']){const storage=window[name];for(const key of Object.keys(storage))if(matches(key))storage.removeItem(key);}
  // Empty all records, retaining only schema metadata. deleteDatabase can stay
  // blocked by another tab and deadlock every subsequent open/cleanup request.
  const task=cleanupQueue.catch(()=>{}).then(async()=>{try{for(const meta of await indexedDB.databases())if(matches(meta.name)){
   const db=await new Promise((resolve,reject)=>{const request=indexedDB.open(meta.name);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
   try{const names=[...db.objectStoreNames];if(names.length)await new Promise((resolve,reject)=>{const tx=db.transaction(names,'readwrite');for(const name of names)tx.objectStore(name).clear();tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);});}finally{db.close();}
  }}catch(e){throw Error(t('failure'),{cause:e});}});cleanupQueue=task;return task;
 }
 function clearStored({notify=true}={}){const done=eraseStores();try{localStorage.removeItem(sessionKey);}catch(e){return Promise.reject(e);}if(notify)broadcast();return done;}
 function setSession(value){
  const next=sessionOf(value);if(!next)return clear();
  let stored=null,mismatch=false;try{stored=parse(localStorage.getItem(sessionKey));for(const key of Object.keys(localStorage))if((key.startsWith(draftPrefix)||scopedContentDraftKey(key))&&!sameSession(parse(localStorage.getItem(key)),next))mismatch=true;}catch{}
  let cleanup=Promise.resolve();if(session&&!sameSession(session,next)||stored&&!sameSession(stored,next)||mismatch){reset();identity=null;lastAccountId='';cleanup=clearStored();}
  session=next;try{localStorage.setItem(sessionKey,JSON.stringify(next));}catch{}
  return Promise.all([cleanup,eraseStores({legacyOnly:true})]);
 }
 function savedAccountId(allowedIds){
  if(!session||revoked||!Array.isArray(allowedIds))return '';
  try{const matches=Object.keys(localStorage).filter(key=>key.startsWith(draftPrefix)).map(key=>({key,value:parse(localStorage.getItem(key))})).filter(({key,value})=>sameSession(value,session)&&value.version===2&&validId(value.accountId)&&allowedIds.includes(value.accountId)&&key===storageKey(value)&&/^[a-f0-9]{64}$/.test(value.scope)&&typeof value.text==='string'&&value.text.length<=20000&&['content','rules','source'].includes(value.kind));return matches.length===1?matches[0].value.accountId:'';}catch{return '';}
 }
 const path=suffix=>'/api/portal/ai-audit'+suffix+(suffix.includes('?')?'&':'?')+'account='+encodeURIComponent(accountId);
 function persist(){if(!active||revoked||!identity||!sameSession(identity,session))return;message=t('saving');error='';try{if((localStorage.getItem(revocationKey)||'')!==verifiedEpoch){reset();session=identity=null;revoked=true;return;}const key=storageKey(identity);if(text)localStorage.setItem(key,JSON.stringify({version:2,...identity,text,kind}));else localStorage.removeItem(key);message=t('confirmed');}catch{message='';error=t('failure');}}
 function reset(){
  active=false;generation++;controller?.abort();controller=null;clearTimeout(timer);timer=null;busy=false;mediaBusy=false;
  accountId='';data=result=local=library=media=null;error=message=text='';kind='content';sourceAuthorized=false;libraryFields={word:'',category:'custom',url:''};root.replaceChildren();
 }
 function pause(){reset();}
 function clear({notify=true}={}){reset();session=identity=null;lastAccountId='';revoked=true;return clearStored({notify});}
 function revokeLocal(){
  reset();session=identity=null;lastAccountId='';revoked=true;
  // The initiating tab clears shared stores. A delayed observer must not erase
  // drafts already saved by the next identity in localStorage or IndexedDB.
  try{for(const key of Object.keys(sessionStorage))if(draftKey(key))sessionStorage.removeItem(key);sessionStorage.removeItem(sessionKey);return Promise.resolve();}catch(error){return Promise.reject(error);}
 }
 window.addEventListener('zanthos-session-expired',()=>{void clear().catch(()=>{});});
 window.addEventListener('storage',event=>{if(event.key===revocationKey)void revokeLocal().catch(()=>{});});
 void eraseStores({legacyOnly:true}).catch(()=>{});
 function request(){controller?.abort();controller=new AbortController();const token=++generation,id=accountId;const r={epoch:epoch(),signal:controller.signal,isCurrent:()=>active&&token===generation&&id===accountId&&r.epoch===epoch()};return r;}
 const options=r=>({signal:r.signal,isCurrent:r.isCurrent});
 async function load(r){
  const next=await api(path(''),options(r));if(!r.isCurrent())return;
  const verified=sessionOf(next.draftIdentity),nextIdentity=verified&&validId(next.draftIdentity.accountId)&&next.draftIdentity.accountId===accountId&&/^[a-f0-9]{64}$/.test(next.scope)?{...verified,accountId,scope:next.scope}:null;
  if(!nextIdentity)throw Error(t('failure'));
  let mismatch=identity&&!sameIdentity(identity,nextIdentity)||session&&!sameSession(session,nextIdentity);
  try{for(const key of Object.keys(localStorage))if(key.startsWith(draftPrefix)){const saved=parse(localStorage.getItem(key));if(key!==storageKey(nextIdentity)||!sameIdentity(saved,nextIdentity)||saved.version!==2)mismatch=true;}}catch{}
  if(mismatch){text='';kind='content';sourceAuthorized=false;result=local=library=media=null;message='';const cleanup=clearStored();r.epoch=epoch();await cleanup;if(!r.isCurrent())return;}
  await eraseStores({local:false});if(!r.isCurrent())return;
  session=verified;identity=nextIdentity;lastAccountId=accountId;revoked=false;verifiedEpoch=localStorage.getItem(revocationKey)||'';
  try{localStorage.setItem(sessionKey,JSON.stringify(session));}catch{}
  data=next;if(!result||next.latest?.id===result.id||next.current?.state==='completed')result=next.latest;
 }
 function schedule(){clearTimeout(timer);if(active&&(data?.current?.state==='running'||['queued','running'].includes(media?.state)))timer=setTimeout(()=>void poll(),3000);}
 async function poll(){if(!active||busy)return schedule();const r=request();try{await load(r);if(media&&['queued','running'].includes(media.state)){const next=await api(path('/media/'+encodeURIComponent(media.id)),options(r));if(r.isCurrent()){media=next;acceptMedia();}}if(r.isCurrent()){render();schedule();}}catch(e){if(r.isCurrent()){error=e.message||t('failure');render();}}}
 async function perform(fn,{reload=true}={}){if(!active||busy)return;busy=true;error=message='';clearTimeout(timer);const r=request();render();try{await fn(r);if(r.isCurrent()&&reload)await load(r);}catch(e){if(r.isCurrent())error=e.message||t('failure');}finally{if(r.isCurrent()){busy=false;mediaBusy=false;render();schedule();}}}
 async function open(id,{draftText}={}){
  const switched=lastAccountId&&lastAccountId!==id;reset();const cleanup=switched?clearStored():cleanupQueue;if(switched)identity=null;accountId=id;active=true;const r=request();render();
  try{await cleanup;await eraseStores({legacyOnly:true});if(!r.isCurrent())return;await load(r);if(!r.isCurrent())return;
   try{const saved=parse(localStorage.getItem(storageKey(identity)));if(sameIdentity(saved,identity)&&saved.version===2&&typeof saved.text==='string'&&saved.text.length<=20000&&['content','rules','source'].includes(saved.kind)){text=saved.text;kind=saved.kind;}}catch{}sourceAuthorized=false;
   if(draftText!==undefined){text=String(draftText);kind='content';persist();if(text.length>20000)error=t('tooLong');}render();schedule();
  }catch(e){if(r.isCurrent()){error=e.message||t('failure');render();}}
 }
 function download(content,type,name){const href=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=href;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(href),10000);}
 function acceptMedia(){if(media?.state==='completed'&&media.reviewable&&media.result?.text&&media.result.text.length<=20000){text=media.result.text;local=null;persist();}}
 const btn=(action,label,disabled=false)=>`<button type="button" class="secondary" data-pa="${action}" ${disabled||busy?'disabled':''}>${esc(t(label))}</button>`;
 function report(){if(!result)return `<p class="hint">${esc(t('noReport'))}</p>`;const r=result.result;return `<article class="card"><h3>${esc(r.summary)}</h3><p class="hint">${esc(t('model'))}: ${esc(result.providerName)} · ${esc(result.model)} · ${esc(new Date(result.completedAt).toLocaleString())}</p>${btn('export','export')}${r.reportText?`<pre class="pw-pre" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(r.reportText)}</pre>`:''}${(r.findings||[]).map(f=>`<section><h4>${esc(f.title)}</h4><p>${esc(f.reason)}</p><p>${esc(f.fix)}</p><p>${esc(f.validation)}</p><small>${esc(f.severity)} · ${esc(f.certainty)} · ${esc(f.evidenceIds.join(', '))}</small></section>`).join('')}${r.uncertainties?.length?`<details><summary>${esc(t('uncertainties'))}</summary>${r.uncertainties.map(x=>`<p>${esc(x)}</p>`).join('')}</details>`:''}<details><summary>${esc(t('evidence'))}</summary>${(result.evidence||[]).map(e=>`<h4>${esc(e.id)} · ${esc(e.title)}</h4><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(e.text)}</pre>`).join('')}</details></article>`;}
 function libraryView(){return library?`<details open><summary>${esc(t('library'))}</summary><label>${esc(t('workflow'))}<textarea data-pa-field="workflow" rows="8" maxlength="50000">${esc(library.workflow)}</textarea></label><label>${esc(t('promptFile'))}<input data-pa-file="workflow" type="file" accept=".txt,.md"></label>${btn('save-workflow','save')}<div class="pw-grid"><label>${esc(t('word'))}<input data-pa-field="word" maxlength="200"></label><label>${esc(t('category'))}<select data-pa-field="category">${(library.categories||[]).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label></div>${btn('add-word','add')}${btn('remove-word','remove')}<p class="hint">${esc(JSON.stringify(library.custom||{}))}</p><label>${esc(t('wordsFile'))}<input data-pa-file="words" type="file" accept=".json"></label><label>${esc(t('url'))}<input type="url" data-pa-field="url"></label>${btn('import-url','importUrl')}</details>`:'';}
 function render(){
  if(!active)return;const focused=root.contains(document.activeElement)?document.activeElement:null,field=focused?.dataset.paField,start=focused?.selectionStart,end=focused?.selectionEnd;
  if(!data){root.innerHTML=`<section class="card"><h2>${esc(t('title'))}</h2><p role="status">${esc(error||t('loading'))}</p>${btn('reload','reload')}</section>`;return;}
  const running=data.current?.state==='running',cap=data.capabilities?.[kind]||{},disabled=running||mediaBusy;
  root.innerHTML=`<section class="card portal-audit"><div class="pw-heading"><h2>${esc(t('title'))}</h2>${btn('reload','reload')}</div><p>${esc(data.privacy||t('sourceNote'))}</p><label><select data-pa-field="kind" ${disabled||busy?'disabled':''}>${['content','rules','source'].map(k=>`<option value="${k}" ${kind===k?'selected':''}>${esc(t(k))}</option>`).join('')}</select></label><label>${esc(t('text'))}<textarea data-pa-field="text" rows="12" maxlength="20000" ${disabled?'disabled':''}>${esc(text)}</textarea></label><p class="hint">${esc(t('draftNote'))}</p><label>${esc(t('inputFile'))}<input type="file" data-pa-file="text" accept=".txt,.md" ${disabled||busy?'disabled':''}></label><label>${esc(t('upload'))}<input type="file" data-pa-file="media" accept=".docx,.pdf,.png,.jpg,.jpeg,.webp,.wav,.mp3,.m4a,.mp4,.mov,.webm,.flac,.ogg" ${disabled||busy?'disabled':''}></label><p class="hint">${esc(t('mediaNote'))}</p>${media?`<p role="status">${esc(media.name)} · ${esc(media.state)} · ${esc(media.progress??0)}% ${esc(media.error||'')}</p>${['queued','running'].includes(media.state)?btn('cancel-media','cancelMedia'):''}${media.result?btn('download-media','download'):''}${media.reviewable===false?`<p>${esc(t('tooLong'))}</p>`:''}`:''}${kind==='source'?`<label class="check"><input type="checkbox" data-pa-field="sourceAuthorized" ${sourceAuthorized?'checked':''}>${esc(t('authorized'))}</label><p class="hint">${esc(t('sourceNote'))}</p>`:''}<div class="pw-actions">${btn('start','start',disabled||!cap.enabled||!text.trim()||text.length>20000||kind==='source'&&!sourceAuthorized)}${btn('check','check',disabled||!text.trim()||text.length>20000)}${btn('clear-draft','clear',disabled)}${running?btn('cancel','cancel'):''}${btn('library','libraryLoad')}</div>${!cap.enabled?`<p class="hint" role="status">${esc(cap.message||'模型审核尚未授权。')}</p>`:''}<p role="status" aria-live="polite">${esc(error||message||data.current?.note||'')}</p>${local?`<details open><summary>${esc(t('hits'))}</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify(local.hits,null,2))}</pre></details>`:''}${libraryView()}<label>${esc(t('history'))}<select data-pa-field="history"><option value="">—</option>${(data.history||[]).map(r=>`<option value="${esc(r.id)}" ${result?.id===r.id?'selected':''}>${esc(new Date(r.completedAt).toLocaleString())} · ${esc(r.summary)}</option>`).join('')}</select></label>${report()}</section>`;
  if(busy)root.querySelector('[data-pa-field="text"]').disabled=true;
  for(const [name,value]of Object.entries(libraryFields)){const control=root.querySelector('[data-pa-field="'+name+'"]');if(control)control.value=value;}
  if(field){const replacement=root.querySelector('[data-pa-field="'+field+'"]');replacement?.focus({preventScroll:true});if(typeof start==='number')try{replacement.setSelectionRange(start,end);}catch{}}
 }
 const field=name=>root.querySelector('[data-pa-field="'+name+'"]')?.value||'';
 const post=(suffix,body,r)=>api(path(suffix),{...options(r),method:'POST',body:JSON.stringify({accountId,...body})});
 root.addEventListener('input',e=>{const name=e.target.dataset.paField;if(name==='text'){text=e.target.value;local=null;persist();render();}if(name==='workflow'&&library)library.workflow=e.target.value;if(Object.hasOwn(libraryFields,name))libraryFields[name]=e.target.value;});
 root.addEventListener('change',e=>{
  const f=e.target.dataset.paField;if(f==='kind'){kind=e.target.value;persist();render();}if(f==='sourceAuthorized'){sourceAuthorized=e.target.checked;render();}
  if(f==='history'&&e.target.value)void perform(async r=>{const next=await api(path('/results/'+encodeURIComponent(e.target.value)),options(r));if(r.isCurrent())result=next;},{reload:false});
  const type=e.target.dataset.paFile,file=e.target.files?.[0];if(!type||!file)return;
  if(type==='media'){if(file.size>256*1024*1024){error='文件不能超过 256 MB';render();return;}void perform(async r=>{mediaBusy=true;const next=await api(path('/media?name='+encodeURIComponent(file.name)),{...options(r),method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file,timeoutMs:180000});if(r.isCurrent()){media=next;acceptMedia();}mediaBusy=false;});return;}
  void perform(async r=>{if(file.size>(type==='words'?500000:200000))throw Error('文件大小超过限制');const contents=(await file.text()).replace(/^\uFEFF/,'');if(!r.isCurrent())return;if(type==='text'){if(!contents.trim()||contents.length>20000)throw Error(t('tooLong'));text=contents;local=null;persist();}else if(type==='workflow'){library.workflow=contents;}else{const next=await post('/content-library',{action:'import',data:JSON.parse(contents),category:field('category')||'custom'},r);if(r.isCurrent())library=next.library;}},{reload:false});
 });
 root.addEventListener('click',e=>{const action=e.target.closest('[data-pa]')?.dataset.pa;if(!action||busy)return;
  if(action==='reload'){void perform(async()=>{});return;}
  if(action==='clear-draft'){void(async()=>{const original=data?.scope,token=generation;if(await confirmAction(t('clearAsk'),{title:t('title'),confirmLabel:t('clear')})&&active&&data?.scope===original&&generation===token){text='';local=null;sourceAuthorized=false;persist();render();}})();return;}
  if(action==='download-media'){download(media.result.text+(media.result.rawText?'\n\n--- Original ---\n'+media.result.rawText:''),'text/plain;charset=utf-8','ZANTHOS-text.txt');return;}
  void perform(async r=>{
   if(action==='start'){await post('/start',{kind,text,sourceAuthorized,...(media?.state==='completed'&&media.result?.text===text?{mediaId:media.id}:{})},r);}
   else if(action==='check'){const next=await post('/content-check',{text},r);if(r.isCurrent())local=next;}
   else if(action==='cancel')await post('/cancel',{jobId:data.current.id},r);
   else if(action==='export'){const next=await post('/export',{id:result.id},r);if(r.isCurrent())download(Uint8Array.from(atob(next.base64),c=>c.charCodeAt(0)),next.type,next.filename);}
   else if(action==='cancel-media'){const next=await api(path('/media/'+encodeURIComponent(media.id)),{...options(r),method:'DELETE'});if(r.isCurrent())media=next;}
   else if(action==='library'){const next=await api(path('/content-library'),options(r));if(r.isCurrent())library=next;}
   else if(['save-workflow','add-word','remove-word','import-url'].includes(action)){const next=await post('/content-library',{action:({'save-workflow':'workflow','add-word':'add','remove-word':'remove','import-url':'url'})[action],text:library?.workflow,word:field('word'),category:field('category'),url:field('url')},r);if(r.isCurrent()){library=next.library;message=t('confirmed');}}
  });
 });
 return {open,render,pause,clear,revokeLocal,setSession,savedAccountId};
}
