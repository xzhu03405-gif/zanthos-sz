import {workspaceCopy as copy} from './portal-workspace-copy.js';
import {localizedText,htmlLanguage} from './locales/translate.js';
import {downloadWorkflowExport} from './portal-workspace-data.js';
import {workspaceRuleText} from './portal-workspace-rules.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list=value=>Array.isArray(value)?value:[];
export function createPortalWorkspace({root,api,getLanguage=()=> 'zh'}){
 let accountId='',selectedId='',data=null,advice=null,review=null,message='',error='',busy=false,active=false,generation=0,controller=null;
 const drafts=new Map(),openSteps=new Set(['brief']);
 const language=()=>getLanguage(),t=key=>copy(language(),key),local=value=>localizedText(String(value??''),language());
 const project=()=>list(data?.projects).find(p=>p.id===selectedId)||null;
 const draft=()=>{const key=accountId+'/'+selectedId;if(!drafts.has(key))drafts.set(key,{});return drafts.get(key);};
 const value=(key,fallback='')=>Object.hasOwn(draft(),key)?draft()[key]:fallback;
 const formatTime=ts=>Number.isFinite(Number(ts))&&Number(ts)>0?new Date(Number(ts)).toLocaleString(htmlLanguage(language())):'—';
 function cancel(){active=false;generation++;controller?.abort();controller=null;busy=false;}
 function clear(){cancel();accountId='';selectedId='';data=advice=review=null;message=error='';drafts.clear();root.replaceChildren();}
 function begin(){controller?.abort();controller=new AbortController();const token=++generation,id=accountId;return {signal:controller.signal,isCurrent:()=>active&&token===generation&&id===accountId};}
 function options(request){return {...request,timeoutMs:30000};}
 async function open(id,{force=false}={}){
  if(!id){clear();return;}
  active=true;
  if(id!==accountId){controller?.abort();busy=false;accountId=id;selectedId='';data=advice=review=null;message=error='';}
  if(data&&!force){render();return;}
  if(busy&&!force)return;
  const request=begin();busy=true;error='';render();
  try{
   const query='?account='+encodeURIComponent(accountId);
   const [nextAdvice,nextData]=await Promise.all([api('/api/portal/workspace'+query,options(request)),api('/api/portal/content-workflow'+query,options(request))]);
   if(!request.isCurrent())return;
   if(nextData?.account?.id!==accountId||nextAdvice?.accountId&&nextAdvice.accountId!==accountId)throw Error(t('unavailable'));
   data=nextData;advice=nextAdvice;selectedId=list(data.projects).some(p=>p.id===selectedId)?selectedId:(data.projects[0]?.id||'');
  }catch(e){if(request.isCurrent()&&e.name!=='AbortError'&&e.status!==401)error=local(e.message)||t('unavailable');}
  finally{if(request.isCurrent()){busy=false;render();}}
 }
 async function perform(work,{reload=true}={}){
  if(!active||busy)return;
  const request=begin();busy=true;message=error='';render();
  try{const result=await work(options(request));if(!request.isCurrent())return;if(reload){message=t('saved');await open(accountId,{force:true});}else{message=result||'';}}
  catch(e){if(request.isCurrent()&&e.name!=='AbortError'&&e.status!==401)error=local(e.message)||t('unavailable');}
  finally{if(request.isCurrent()){busy=false;render();}}
 }
 const post=(path,body,request)=>api('/api/portal/content-workflow/'+path,{...request,method:'POST',body:JSON.stringify(body)});
 async function update(action,fields={}){const p=project();if(!p)return;await perform(async request=>{await post('update',{projectId:p.id,revision:p.revision,action,language:language(),...fields},request);drafts.delete(accountId+'/'+p.id);review=null;});}
 const button=(action,key,disabled=false,extra='')=>`<button type="button" class="secondary" data-pw-action="${action}" ${busy||disabled?'disabled':''} ${extra}>${esc(t(key))}</button>`;
 const field=(key,label,fallback='',{type='text',max=2000,required=false}={})=>`<label><span>${esc(t(label))}</span>${type==='textarea'?`<textarea name="${key}" maxlength="${max}" ${required?'required':''}>${esc(value(key,fallback))}</textarea>`:`<input name="${key}" type="${type}" maxlength="${max}" value="${esc(value(key,fallback))}" ${required?'required':''} ${type==='number'?'min="5" max="600" step="1"':''}>`}</label>`;
 const check=(key,label,fallback=false)=>`<label class="pw-check"><input name="${key}" type="checkbox" ${value(key,fallback)?'checked':''}><span>${esc(t(label))}</span></label>`;
 const submit=key=>`<button class="primary" type="submit" ${busy?'disabled':''}>${esc(t(key))}</button>`;
 const form=(name,body)=>`<form data-pw-form="${name}"><fieldset ${busy?'disabled':''}>${body}</fieldset></form>`;
 const step=(id,title,body)=>`<details class="card pw-step" data-pw-step="${id}" ${openSteps.has(id)?'open':''}><summary>${esc(t(title))}</summary>${body}</details>`;
 function renderAdvice(){
  const rule=value=>workspaceRuleText(value,language());
  const a=list(advice?.accounts).find(row=>row.accountId===accountId),actions=list(a?.actions);
  return `<section class="pw-advice"><div class="pw-heading"><h3>${esc(t('rule'))}</h3>${button('reload','reload')}</div><p class="hint">${esc(t('ruleNote'))}</p>${actions.length?`<div class="insight-grid">${actions.map(action=>`<article class="card"><h4>${esc(rule(action.title))}</h4><p>${esc(language()==='en'&&action.judgmentEn?action.judgmentEn:rule(action.judgment))}</p><p>${esc(language()==='en'&&action.actionEn?action.actionEn:rule(action.action))}</p>${list(action.evidence).length?`<details><summary>${esc(t('evidence'))}</summary><ul>${action.evidence.map(e=>`<li>${esc(rule(typeof e==='string'?e:e.text||e.label||e.source||''))}</li>`).join('')}</ul></details>`:''}${action.checkpoint?`<p class="hint">${esc(t('checkpoint'))}: ${esc(rule(action.checkpoint))}</p>`:''}</article>`).join('')}</div>`:`<p class="hint">${esc(t('noAdvice'))}</p>`}${a?.generatedAt?`<p class="updated">${esc(t('createdAt'))} ${esc(formatTime(a.generatedAt))}</p>`:''}</section>`;
 }
 function renderBrief(p){return step('brief','stepBrief',form('brief',`<div class="pw-grid">${field('goal','goal',p.brief?.goal,{type:'textarea',max:1200})}${field('materials','materials',p.brief?.materials,{type:'textarea',max:2000})}${field('duration','duration',p.brief?.duration||60,{type:'number'})}<label><span>${esc(t('metric'))}</span><select name="metric">${['views','likes','saves','shares','comments'].map(k=>`<option value="${k}" ${value('metric',p.brief?.metric||'views')===k?'selected':''}>${esc(t(k))}</option>`).join('')}</select></label></div>${submit('saveBrief')}`)+`<p class="evidence-note">${esc(t('importNote'))}</p>`+form('import',`<div class="pw-grid">${field('sourceUrl','sourceUrl','',{type:'url',required:true})}${field('sourceTitle','sourceTitle','',{max:300})}${field('commentText','commentText','',{type:'textarea',max:20000})}${field('srt','srt','',{type:'textarea',max:60000})}</div>${submit('import')}`)+`<ul class="pw-sources">${list(p.sources).map(s=>`<li>${esc(s.title||s.id)} <span class="hint">${esc(formatTime(s.capturedAt))} · ${list(s.comments).length} ${esc(t('comments'))}</span></li>`).join('')}</ul>`);}
 function renderTopics(p){return step('topics','stepTopics',`<p class="hint">${esc(t('rule'))}</p><div class="pw-actions">${button('topics','makeTopics')}${button('creatives','makeCreative',!p.selectedTopicId)}</div><div class="pw-grid">${list(p.topics).map(topic=>`<article class="pw-option"><h4>${esc(local(topic.title))}</h4><p>${esc(local(topic.angle))}</p><p class="hint">${esc(local(topic.why))}</p><p class="hint">${esc(local(topic.missing))}</p>${button('select-topic',p.selectedTopicId===topic.id?'chosen':'choose',p.selectedTopicId===topic.id,`data-id="${esc(topic.id)}"`)}</article>`).join('')||`<p class="hint">${esc(t('noTopics'))}</p>`}</div><div class="pw-grid">${list(p.creativeCandidates).map(row=>`<article class="pw-option"><h4>${esc(local(row.title))}</h4><p class="pw-pre">${esc(local(row.cover))}</p><p class="hint">${esc(local(row.rationale))}</p>${button('select-creative',p.selectedCreativeId===row.id?'chosen':'choose',p.selectedCreativeId===row.id,`data-id="${esc(row.id)}"`)}</article>`).join('')}</div>`);}
 function renderPlan(p){const plan=list(p.plans).at(-1);return step('plan','stepPlan',`<div class="pw-actions">${button('plan','makePlan',!p.selectedCreativeId)}${plan?button('export','export'):''}</div>${plan?`<p class="status ${p.ready?'':'warn'}">${esc(t(p.ready?'ready':'pending'))} · ${esc(t('revision'))} ${esc(plan.version)}</p>`+form('plan',`<div class="pw-grid">${field('planTitle','planTitle',plan.title,{required:true,max:300})}${field('objective','objective',plan.objective,{type:'textarea',required:true,max:2000})}</div>${list(plan.beats).map((beat,i)=>`<section class="pw-beat"><h4>${i+1} · ${esc(beat.start)}–${esc(beat.end)} s</h4><div class="pw-grid">${['shot','speech','proof','assets'].map(k=>field('beat'+i+'_'+k,k,beat[k],{type:'textarea',required:true,max:2000})).join('')}</div></section>`).join('')}${field('checklist','checklist',plan.checklist,{type:'textarea',required:true,max:4000})}${submit('savePlan')}`)+form('confirm',`${list(plan.beats).map((beat,i)=>`<div class="pw-checks"><span>${i+1} · ${esc(beat.start)}–${esc(beat.end)} s</span>${check('confirmAssets'+i,'confirmAssets',plan.confirmation?.assets?.[i]===true)}${check('confirmProof'+i,'confirmProof',plan.confirmation?.proof?.[i]===true)}</div>`).join('')}${submit('confirmPlan')}`):''}`);}
 function renderProduction(p){const plan=list(p.plans).at(-1);if(!plan)return '';return step('production','stepProduction',`<p class="hint">${esc(t('productionNote'))}</p>`+form('production',`<div class="pw-grid">${['originalDraft','aiDraft','draftDifference','actualTranscript','assets','finalVideo'].map(k=>field('production_'+k,k==='assets'?'productionAssets':k,p.production?.[k],{type:'textarea',max:({originalDraft:12000,aiDraft:12000,draftDifference:4000,actualTranscript:30000,assets:6000,finalVideo:2000})[k]})).join('')}</div><div class="pw-checks">${['facts','rights','privacy','accountFit'].map(k=>check('preflight_'+k,k,p.production?.preflight?.[k]===true)).join('')}</div>${submit('save')}`));}
 function renderReview(p){const videos=list(data.videos);const select=(name,label,selected,optional)=>`<label><span>${esc(t(label))}</span><select name="${name}" ${optional?'':'required'}><option value="">—</option>${videos.map(v=>`<option value="${esc(v.id)}" ${value(name,selected)===v.id?'selected':''}>${esc(v.title||v.id)}</option>`).join('')}</select></label>`;return step('review','stepReview',`<p class="hint">${esc(t('publicationNote'))}</p>`+form('publication',`<div class="pw-grid">${select('videoId','publishedVideo',p.publication?.videoId,false)}${select('baselineId','baseline',p.publication?.baseline?.id,true)}</div>${check('confirmedPublication','confirmPublication')}<button class="primary" type="submit" ${busy||!p.ready||!p.productionReady?'disabled':''}>${esc(t('link'))}</button>`)+`<div class="pw-actions">${button('review24','review24',!p.publication)}${button('review168','review168',!p.publication)}</div>${review?`<p class="evidence-note">${esc(t(review.state==='observed'?'observed':review.state==='not-published'?'notPublished':'awaitingWindow'))}</p>${list(review.rows).length?`<div class="pw-table-wrap"><table><thead><tr>${['metric','current','baseline','delta'].map(k=>`<th>${esc(t(k))}</th>`).join('')}</tr></thead><tbody>${review.rows.map(row=>`<tr><th>${esc(t(row.key))}</th><td>${esc(row.value??t('unknown'))}</td><td>${esc(row.baseline??t('unknown'))}</td><td>${esc(row.delta??t('unknown'))}</td></tr>`).join('')}</tbody></table></div>`:''}${review.state==='observed'&&list(review.rows).length?form('review-note',`${field('changedFactor','changedFactor',p.reviewNote?.changedFactor,{type:'textarea',max:1200,required:true})}${field('conclusion','conclusion',p.reviewNote?.conclusion,{type:'textarea',max:2000,required:true})}${field('nextAction','nextAction',p.reviewNote?.nextAction,{type:'textarea',max:1200,required:true})}${check('confirmReview','confirmReview')}${submit('saveReview')}`):''}`:''}${p.reviewNote?`<blockquote class="evidence-note">${esc(p.reviewNote.conclusion)}</blockquote>`:''}`);}
 function render(){
  if(!active)return;
  root.setAttribute('aria-busy',String(busy));
  if(!data){root.innerHTML=`<div class="card" role="status"><p>${esc(error||t('loading'))}</p>${error?button('reload','reload'):''}</div>`;return;}
  const p=project();
  const migration=data.ownershipMigration?.required?({'zh':'旧内容记录待管理员核验归属后迁移。','zh-TW':'舊內容記錄待管理員核驗歸屬後遷移。',en:'Legacy content records await administrator ownership verification before migration.',vi:'Hồ sơ nội dung cũ cần quản trị viên xác minh chủ sở hữu trước khi chuyển.'}[language()]):'';
  root.innerHTML=`${renderAdvice()}<section class="pw-workflow"><div class="pw-heading"><div><h3>${esc(t('title'))}</h3><p class="hint">${esc(t('intro'))}</p></div>${data.capabilities?.contentWorkflow===true?button('create','newProject'):''}</div>${migration?`<p class="evidence-note">${esc(migration)}</p>`:''}<p class="pw-message ${error?'error':''}" role="status">${esc(error||message||(busy?t('busy'):''))}</p>${list(data.projects).length?`<label class="pw-project-select"><span>${esc(t('project'))}</span><select data-pw-project ${busy?'disabled':''}>${data.projects.map((row,i)=>`<option value="${esc(row.id)}" ${row.id===selectedId?'selected':''}>${esc(row.plans?.at(-1)?.title||row.brief?.goal||t('project')+' '+(i+1))} · ${esc(t('revision'))} ${esc(row.revision)}</option>`).join('')}</select></label>`:`<p class="hint">${esc(t('noProject'))}</p>`}${p?`${p.job?.state==='running'?button('cancel','cancel'):''}${renderBrief(p)}${renderTopics(p)}${renderPlan(p)}${renderProduction(p)}${renderReview(p)}`:''}</section>`;
  root.querySelectorAll('[data-pw-step]').forEach(details=>details.addEventListener('toggle',()=>{if(details.open)openSteps.add(details.dataset.pwStep);else openSteps.delete(details.dataset.pwStep);}));
 }
 root.addEventListener('input',event=>{const field=event.target;if(field.name&&field.closest('[data-pw-form]'))draft()[field.name]=field.type==='checkbox'?field.checked:field.value;});
 root.addEventListener('change',event=>{if(event.target.matches('[data-pw-project]')){selectedId=event.target.value;review=null;error=message='';render();}});
 root.addEventListener('click',event=>{
  const target=event.target.closest('[data-pw-action]');if(!target||target.disabled||!root.contains(target))return;const action=target.dataset.pwAction,p=project();
  if(action==='reload'){void open(accountId,{force:true});return;}
  if(action==='create'){void perform(async request=>{const created=await post('create',{accountId},request);if(request.isCurrent())selectedId=created.id;});return;}
  if(!p)return;
  if(action==='select-topic'){void update('select',{topicId:target.dataset.id});return;}
  if(action==='select-creative'){void update('select-creative',{creativeId:target.dataset.id});return;}
  if(action==='creatives'){openSteps.add('topics');void update('creatives');return;}
  if(action==='topics'||action==='plan'){openSteps.add(action);void perform(async request=>{await post('generate',{projectId:p.id,revision:p.revision,mode:'local',kind:action,language:language()},request);drafts.delete(accountId+'/'+p.id);review=null;});return;}
  if(action==='cancel'){void perform(request=>post('cancel',{projectId:p.id},request));return;}
  if(action==='export'){void perform(async request=>{const result=await post('export',{projectId:p.id,language:language()},request);if(request.isCurrent())downloadWorkflowExport(result);return t('saved');},{reload:false});return;}
  if(action==='review24'||action==='review168'){void perform(async request=>{const result=await api('/api/portal/content-workflow/review?project='+encodeURIComponent(p.id)+'&age='+(action==='review24'?24:168),request);if(request.isCurrent())review=result;return '';},{reload:false});}
 });
 root.addEventListener('submit',event=>{
  const form=event.target.closest('[data-pw-form]'),p=project();if(!form||!p)return;event.preventDefault();if(busy)return;
  const read=name=>form.elements.namedItem(name)?.value||'',checked=name=>form.elements.namedItem(name)?.checked===true;
  const name=form.dataset.pwForm,plan=list(p.plans).at(-1);
  if(name==='brief'){void update('brief',{brief:{goal:read('goal'),materials:read('materials'),duration:Number(read('duration')),metric:read('metric')}});return;}
  if(name==='import'){void update('import',{url:read('sourceUrl'),title:read('sourceTitle'),comments:read('commentText'),srt:read('srt')});return;}
  if(name==='plan'&&plan){const next={...plan,title:read('planTitle'),objective:read('objective'),checklist:read('checklist'),beats:plan.beats.map((beat,i)=>({...beat,...Object.fromEntries(['shot','speech','proof','assets'].map(k=>[k,read('beat'+i+'_'+k)]))}))};void update('save-plan',{plan:next});return;}
  if(name==='confirm'&&plan){void update('confirm-plan',{planId:plan.id,assets:plan.beats.map((_,i)=>checked('confirmAssets'+i)),proof:plan.beats.map((_,i)=>checked('confirmProof'+i))});return;}
  if(name==='production'&&plan){void update('production',{production:{planId:plan.id,...Object.fromEntries(['originalDraft','aiDraft','draftDifference','actualTranscript','assets','finalVideo'].map(k=>[k,read('production_'+k)])),preflight:Object.fromEntries(['facts','rights','privacy','accountFit'].map(k=>[k,checked('preflight_'+k)]))}});return;}
  if(name==='publication'){void update('publish',{videoId:read('videoId'),baselineId:read('baselineId'),confirmed:checked('confirmedPublication')});return;}
  if(name==='review-note'&&review){void update('review-note',{ageHours:review.ageHours,changedFactor:read('changedFactor'),conclusion:read('conclusion'),nextAction:read('nextAction'),confirmed:checked('confirmReview')});}
 });
 return {open,render,cancel,clear};
}
