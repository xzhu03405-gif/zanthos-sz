import {esc,toast} from './util.js';
import {getLanguage,t} from './ui-preferences.js';
import {confirmAction} from './confirmation.js';
const L=(zh,en)=>getLanguage()==='en'?en:t(zh);
const field=(id,zh,en,value,rows=2)=>'<label class="cw-field">'+L(zh,en)+'<textarea id="'+id+'" rows="'+rows+'" translate="no" maxlength="2000">'+esc(value||'')+'</textarea></label>';
const button=(id,zh,en,disabled=false)=>'<button type="button" class="btn ghost" id="'+id+'" '+(disabled?'disabled':'')+'>'+L(zh,en)+'</button>';
export const metricName=k=>({views:L('播放','Views'),saves:L('收藏','Saves'),shares:L('转发','Shares'),comments:L('评论','Comments'),likes:L('点赞','Likes'),followers:L('粉丝','Followers'),coins:L('投币','Coins')}[k]||k);
function contextText(e){
 if(e.kind==='account-observation'){try{const o=JSON.parse(e.text);return metricName(o.metric)+' · '+({up:L('上升','Up'),down:L('下降','Down'),flat:L('持平','Unchanged'),unknown:L('数据不足，尚不能判断趋势','Insufficient data to assess a trend')}[o.direction]||o.direction)+(o.delta!==null?' · '+o.delta:'');}catch{return L('请核对已记录数据','Review the recorded data');}}
 return (e.kind==='prior-diagnostic'?L('此前诊断（待验证判断）：','Earlier diagnosis (an inference): '):'')+e.text.slice(0,400);
}
export function briefView(p,data,d,busy){
 const context=p.context||data.context;
 if(!d.briefDirty)d.brief=null;
 d.brief||={...{goal:'',materials:'',duration:60,metric:'views'},...p.brief};
 return '<details class="cw-step" open><summary>'+L('本次创作依据','Inputs for this content')+'</summary>'+
 '<p class="hint">'+L('自动使用已保存的 IP 画像与本账号历史。以下选项可留用默认值；修改并保存后需重新选题。','Uses your saved IP profile and this account’s history. Defaults are available; saving changes requires new topics.')+'</p>'+
 '<details><summary>'+L('查看账号资料与历史依据','View account profile and history')+'</summary>'+
 (context?.evidence||[]).map(e=>'<p class="cw-evidence" translate="no">'+esc(contextText(e))+(e.capturedAt?' · '+esc(new Date(e.capturedAt).toLocaleString()):'')+'</p>').join('')+
 (context?.missing.profile?'<p class="hint">'+L('尚无 IP 画像；不会猜测你的经历或目标。','No IP profile is saved. Your experience and goals will not be invented.')+'</p>':'')+
 (context?.missing.history?'<p class="hint">'+L('尚无本账号作品历史，不能据此判断题材表现。','No video history is available for this account, so topic performance cannot be assessed.')+'</p>':'')+'</details>'+
 field('cwGoal','本次目标（留空沿用 IP 目标）','Goal (leave blank to use the IP goal)',d.brief.goal)+
 field('cwMaterials','现有材料（说明可用的录屏、案例或来源）','Available materials (recordings, examples or sources)',d.brief.materials)+
 '<div class="cw-actions"><label>'+L('生成时长（秒）','Duration to generate (seconds)')+'<input id="cwTargetDuration" type="number" min="5" max="600" value="'+d.brief.duration+'"></label><label>'+L('重点验证指标','Metric to test')+'<select id="cwTargetMetric">'+['views','saves','shares','comments','likes'].map(k=>'<option value="'+k+'" '+(d.brief.metric===k?'selected':'')+'>'+metricName(k)+'</option>').join('')+'</select></label>'+button('cwSaveBrief','保存创作条件','Save content inputs',busy)+'</div>'+
 '<p class="hint">'+L('填写材料表示计划使用，完成方案后还需逐项确认已准备并核对。','Listing materials records your intent; confirm that they are ready and checked after completing the plan.')+'</p></details>';
}
export function readinessView(p,d,busy){
 const plan=p.plans.at(-1);if(!plan)return '';
 return '<div class="cw-readiness"><h4>'+L('当前版本材料确认','Readiness for this version')+'</h4><p class="hint">'+
 (p.ready?L('此版本已人工确认，保存新版本后需要重新确认。','This version has been confirmed. A new version requires a new confirmation.'):L('方案可先保存或导出。填写具体材料与依据后，逐项确认才能登记发布。','You can save or export a draft. Specify the materials and evidence, then confirm each item before linking publication.'))+
 '</p>'+plan.beats.map((b,i)=>'<div class="cw-actions"><b>'+L('镜头 ','Shot ')+(i+1)+'</b><label class="cw-check"><input type="checkbox" data-cw-ready="assets:'+i+'" '+(plan.confirmation?.assets?.[i]?'checked':'')+'>'+L('材料已准备','Assets ready')+'</label><label class="cw-check"><input type="checkbox" data-cw-ready="proof:'+i+'" '+(plan.confirmation?.proof?.[i]?'checked':'')+'>'+L('演示和结论已核对','Demonstration and claims checked')+'</label></div>').join('')+
 (p.pendingFields?.length?'<p class="audit-warning">'+L('仍有“待准备／待核对”或空白项，请补成实际材料及依据并保存新版本。','Some fields are blank or marked TO PREPARE / TO VERIFY. Replace them with actual materials and evidence, then save a new version.')+'</p>':'')+
 button('cwConfirmPlan','确认当前已保存版本','Confirm the saved version',busy||!!p.pendingFields?.length||!!plan.missingFields?.length)+'</div>';
}
export function methodsView(p,data,d,busy){
 d.methodEdits||={};
 return '<details class="cw-step"><summary>'+L('可复用的表达方法','Reusable approaches')+'</summary><p class="hint">'+L('只保存有同龄对比且已确认复盘的方法。一次结果只算候选方法，不保证下次有效。','Save approaches after confirming a matched-age comparison. One result makes a candidate approach, not a guarantee.')+'</p>'+
 '<label>'+L('这次采用的方法','Approach to use this time')+'<select id="cwMethod"><option value="">'+L('不采用','None')+'</option>'+
 data.methods.map(m=>'<option value="'+m.id+'" '+(p.methodId===m.id?'selected':'')+'>'+esc(m.title)+'</option>').join('')+'</select></label>'+
 data.methods.map(m=>{
  const v=d.methodEdits[m.id]||m;
  return '<details><summary translate="no">'+esc(m.title)+'</summary><p class="hint">'+L('候选方法 · 来源作品','Candidate approach · Source video')+' <a target="_blank" rel="noopener noreferrer" href="'+esc(m.review.publication.url)+'">'+L('查看','Open')+'</a> · '+m.review.comparison.ageHours+' h</p>'+(m.editedAfterReview?'<p class="hint">'+L('复盘后已修改，请再次验证新表达。','Edited after the review; verify the revised approach again.')+'</p>':'')+
  [['title','方法名称','Name'],['applicability','适用题材与条件','Applicable topics and conditions'],['expression','表达方式','Expression technique'],['proof','需要的证据','Required evidence'],['failure','不适用或失败条件','Limitations and failure conditions']].map(([k,zh,en])=>'<label class="cw-field">'+L(zh,en)+'<textarea rows="2" data-cw-method-field="'+m.id+':'+k+'" translate="no" maxlength="'+(k==='title'?180:k==='expression'?2000:1200)+'">'+esc(v[k])+'</textarea></label>').join('')+
  '<button class="btn ghost" data-cw-method-save="'+m.id+'" '+(busy?'disabled':'')+'>'+L('保存修改','Save changes')+'</button> <button class="btn ghost" data-cw-method-delete="'+m.id+'" '+(busy?'disabled':'')+'>'+L('删除方法','Delete approach')+'</button></details>';
 }).join('')+'</details>';
}
export function reviewNoteView(p,d,busy){
 if(!p.publication)return '';
 d.reviewDraft||={changedFactor:p.reviewNote?.changedFactor||'',conclusion:p.reviewNote?.conclusion||'',nextAction:p.reviewNote?.nextAction||''};
 d.newMethod||={title:'',applicability:'',expression:'',proof:'',failure:''};
 return '<details open><summary>'+L('确认复盘与下一次行动','Confirm the review and next action')+'</summary>'+
 field('cwChangedFactor','这次实际改变了什么','What you actually changed',d.reviewDraft.changedFactor)+
 field('cwConclusion','结合上方同龄数据的结论与局限','Conclusion and limitations based on matched-age data',d.reviewDraft.conclusion)+
 field('cwNextAction','下次只改变一个主要因素','One main factor to change next time',d.reviewDraft.nextAction)+
 button('cwSaveReview','确认并保存复盘','Confirm and save review',busy)+
 (p.reviewNote?'<p class="hint">'+L('已保存复盘；数据变化不能单独证明因果或收入增长。','Review saved. Metric changes alone do not establish causation or revenue growth.')+'</p>':'')+
 '<details><summary>'+L('从本次复盘保存候选方法','Save a candidate approach from this review')+'</summary>'+
 [['title','方法名称','Name'],['applicability','适用题材与条件','Applicable topics and conditions'],['expression','表达方式','Expression technique'],['proof','需要的证据','Required evidence'],['failure','不适用或失败条件','Limitations and failure conditions']].map(([k,zh,en])=>field('cwNewMethod_'+k,zh,en,d.newMethod[k])).join('')+
 button('cwSaveMethod','保存为可复用候选方法','Save reusable candidate',busy||!p.reviewNote?.comparison.rows.some(r=>r.comparable))+'</details></details>';
}
export function bindEnhancements({root,p,data,d,busy,update,age,render}){
 const run=fn=>async()=>{try{await fn();}catch(e){toast(e.message);}};
 const on=(id,event,fn)=>root.querySelector('#'+id)?.addEventListener(event,fn);
 for(const [id,key]of [['cwGoal','goal'],['cwMaterials','materials'],['cwTargetDuration','duration'],['cwTargetMetric','metric']])on(id,'input',e=>{d.brief[key]=key==='duration'?Number(e.target.value):e.target.value;d.briefDirty=true;});
 on('cwSaveBrief','click',run(async()=>{await update({action:'brief',brief:d.brief});d.briefDirty=false;}));
 on('cwMethod','change',run(()=>update({action:'use-method',methodId:root.querySelector('#cwMethod').value})));
 on('cwConfirmPlan','click',run(async()=>{
  if(d.planDirty)throw Error(L('请先保存方案修改，再确认新版本。','Save your edits before confirming the new version.'));
  const flags=k=>Array.from(root.querySelectorAll('[data-cw-ready^="'+k+':"]')).map(e=>e.checked);
  await update({action:'confirm-plan',planId:p.plans.at(-1).id,assets:flags('assets'),proof:flags('proof')});
 }));
 for(const [id,key]of [['cwChangedFactor','changedFactor'],['cwConclusion','conclusion'],['cwNextAction','nextAction']])on(id,'input',e=>{d.reviewDraft[key]=e.target.value;});
 on('cwSaveReview','click',run(async()=>{await update({action:'review-note',ageHours:age,...d.reviewDraft,confirmed:true});}));
 for(const k of ['title','applicability','expression','proof','failure'])on('cwNewMethod_'+k,'input',e=>{d.newMethod[k]=e.target.value;});
 on('cwSaveMethod','click',run(()=>update({action:'save-method',...d.newMethod})));
 root.querySelectorAll('[data-cw-method-field]').forEach(el=>el.addEventListener('input',()=>{const [id,key]=el.dataset.cwMethodField.split(':');d.methodEdits[id]||={...data.methods.find(m=>m.id===id)};d.methodEdits[id][key]=el.value;}));
 root.querySelectorAll('[data-cw-method-save]').forEach(el=>el.addEventListener('click',run(()=>{const m=data.methods.find(m=>m.id===el.dataset.cwMethodSave);return update({action:'edit-method',...(d.methodEdits[m.id]||m),methodId:m.id,methodRevision:m.revision});})));
 root.querySelectorAll('[data-cw-method-delete]').forEach(el=>el.addEventListener('click',run(async()=>{const m=data.methods.find(m=>m.id===el.dataset.cwMethodDelete);if(await confirmAction(L('删除这个候选方法？历史方案会保留原引用。','Delete this candidate? Previous plans will retain their original references.')))await update({action:'delete-method',methodId:m.id,methodRevision:m.revision});})));
 root.querySelectorAll('[data-cw-use-breakdown]').forEach(el=>el.addEventListener('change',run(()=>update({action:'use-breakdown',sourceId:el.dataset.cwUseBreakdown,selected:el.checked}))));
}
