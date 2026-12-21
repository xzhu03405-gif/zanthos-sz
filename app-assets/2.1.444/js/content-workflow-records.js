import {esc,toast} from './util.js';
import {getLanguage,t} from './ui-preferences.js';
import {confirmAction} from './confirmation.js';

const L=(zh,en)=>getLanguage()==='en'?en:t(zh);
const field=(id,zh,en,value,rows=2,max=3000)=>`<label class="cw-field">${L(zh,en)}<textarea id="${id}" rows="${rows}" translate="no" maxlength="${max}">${esc(value||'')}</textarea></label>`;
const button=(id,zh,en,disabled=false,primary=false)=>`<button type="button" class="btn ${primary?'primary':'ghost'}" id="${id}" ${disabled?'disabled':''}>${L(zh,en)}</button>`;
const localDate=value=>{const d=new Date(value||Date.now());return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
const kindName=k=>({comment:L('真实评论问题','Real comment question'),competitor:L('对标账号','Benchmark account'),trend:L('平台趋势','Platform trend'),search:L('公开搜索','Public search'),policy:L('平台规则','Platform policy'),news:L('行业信息','Industry news'),other:L('其他公开来源','Other public source')}[k]||k);
const relevanceName=k=>({high:L('高相关','High'),medium:L('中相关','Medium'),low:L('低相关','Low'),unreviewed:L('待核对','Unreviewed')}[k]||k);

function initSignal(d){
 d.signal||={url:'',title:'',sourceKind:'trend',observedAt:localDate(),change:'',accountRelevance:'unreviewed',relevanceReason:'',question:'',evidence:''};
 return d.signal;
}
export function signalsView(p,d,busy){
 const s=initSignal(d);
 return `<details class="cw-step" open><summary>${L('公开信号收件箱','Public signal inbox')} · ${(p.signals||[]).length}</summary>
 <p class="hint">${L('每条信号保留公开来源、首次与最近出现时间、变化、账号相关性和真实问题。相同来源与问题会合并观测，不重复放大需求。','Each signal retains its public source, first and latest occurrence, change, account relevance and real question. Repeated observations of the same source and question are merged rather than inflating demand.')}</p>
 <div class="cw-signal-grid">
 ${field('cwSignalUrl','公开来源网址','Public source URL',s.url,1,2000)}${field('cwSignalTitle','信号标题','Signal title',s.title,1,300)}
 <label>${L('来源类型','Source type')}<select id="cwSignalKind">${['comment','competitor','trend','search','policy','news','other'].map(k=>`<option value="${k}" ${s.sourceKind===k?'selected':''}>${kindName(k)}</option>`).join('')}</select></label>
 <label>${L('本次观察时间','Observed at')}<input id="cwSignalObservedAt" type="datetime-local" value="${esc(s.observedAt)}"></label>
 <label>${L('与本账号相关性','Relevance to this account')}<select id="cwSignalRelevance">${['unreviewed','high','medium','low'].map(k=>`<option value="${k}" ${s.accountRelevance===k?'selected':''}>${relevanceName(k)}</option>`).join('')}</select></label>
 ${field('cwSignalReason','相关性依据（标记相关时必填）','Reason for relevance (required when rated)',s.relevanceReason,2,1200)}
 </div>
 ${field('cwSignalQuestion','真实评论问题（如有，保留原意）','Real comment question (if any; preserve its meaning)',s.question,2,1500)}
 ${field('cwSignalChange','与上次相比发生了什么','What changed since the previous observation',s.change,2,1200)}
 ${field('cwSignalEvidence','本次看到的具体证据','Specific evidence observed',s.evidence,3,3000)}
 ${button('cwSaveSignal','保存或合并观测','Save or merge observation',busy,true)}
 ${(p.signals||[]).map(row=>`<article class="cw-signal"><div class="cw-signal-head"><strong translate="no">${esc(row.title)}</strong><span>${kindName(row.sourceKind)} · ${relevanceName(row.accountRelevance)}</span></div><p><a href="${esc(row.url)}" target="_blank" rel="noopener noreferrer">${L('查看公开来源','Open public source')}</a> · ${L('首次：','First: ')}${esc(new Date(row.firstSeenAt).toLocaleString())} · ${L('最近：','Latest: ')}${esc(new Date(row.lastSeenAt).toLocaleString())} · ${row.occurrences} ${L('次观测','observations')}</p>${row.change?`<p><b>${L('变化：','Change: ')}</b><span translate="no">${esc(row.change)}</span></p>`:''}${row.question?`<p><b>${L('真实问题：','Real question: ')}</b><span translate="no">${esc(row.question)}</span></p>`:''}<p translate="no">${esc(row.evidence)}</p>${row.relevanceReason?`<p class="hint" translate="no">${esc(row.relevanceReason)}</p>`:''}<button type="button" class="mini-btn" data-cw-remove-signal="${esc(row.id)}" ${busy?'disabled':''}>${L('删除','Delete')}</button></article>`).join('')||`<p class="hint">${L('还没有公开信号。也可从下方已导入评论旁直接加入。','No public signals yet. You can also add one directly beside an imported comment below.')}</p>`}
 </details>`;
}

export function creativeView(p,busy,evidenceView,account){
 const selected=p.creativeCandidates?.find(c=>c.id===p.selectedCreativeId);
 return `<details class="cw-step" ${p.selectedTopicId?'open':''}><summary>3 · ${L('标题与封面方向','Title and cover directions')}</summary>
 <p class="hint">${L('围绕当前账号和已选选题生成 3 个候选。选择一个方向后才能生成封面 PNG 并进入方案；候选不把通用公式冒充账号证据。','Generate three candidates from this account and the selected topic. Choose one direction before generating a cover PNG or planning; generic formulas are not presented as account evidence.')}</p>
 <div class="cw-actions">${button('cwCreatives',p.creativeCandidates?.length?'重新生成 3 个候选':'生成 3 个候选',p.creativeCandidates?.length?'Regenerate 3 candidates':'Generate 3 candidates',busy||!p.selectedTopicId,true)}</div>
 <div class="cw-creative-grid">${(p.creativeCandidates||[]).map(c=>`<article class="audit-finding cw-creative ${c.id===p.selectedCreativeId?'selected':''}"><span class="cw-rank">${c.rank}</span><h4 translate="no">${esc(c.title)}</h4><div class="cw-cover-copy" translate="no">${esc(c.cover).replace(/\n/g,'<br>')}</div><p><b>${L('钩子公式：','Hook formula: ')}</b><span translate="no">${esc(c.hookFormula)}</span></p><p><b>${L('画幅：','Aspect ratio: ')}</b>${esc(c.aspectRatio)}</p><p class="hint" translate="no">${esc(c.rationale)}</p>${evidenceView(p,c.evidenceIds)}<button type="button" class="btn ${c.id===p.selectedCreativeId?'primary':'ghost'}" data-cw-creative="${esc(c.id)}" ${busy?'disabled':''}>${c.id===p.selectedCreativeId?L('已选择','Selected'):L('选择此方向','Choose this direction')}</button></article>`).join('')}</div>
 ${selected?`<section class="cw-cover-generator"><div class="cw-actions">${button('cwGenerateCover','按已选方向生成封面 PNG','Generate cover PNG from selection',busy,true)}<button type="button" class="btn ghost" id="cwDownloadCover" hidden>${L('下载封面 PNG','Download cover PNG')}</button></div><canvas id="cwCoverCanvas" class="cw-cover-preview" hidden role="img" aria-label="${L('已生成封面预览','Generated cover preview')}"></canvas><p class="hint">${L('封面只使用已确认的标题、文案、画幅和当前账号名称；下载后可把实际文件位置写入生产实录。','The cover uses only the confirmed title, copy, aspect ratio and current account name. After downloading, record its actual location in the production record.')}</p></section>`:''}</details>`;
}

const palette=platform=>({douyin:['#090b14','#342071','#58f0df'],bilibili:['#071723','#174f70','#fb7299'],xiaohongshu:['#17080b','#741d2a','#ff465b'],kuaishou:['#120b05','#743a12','#ff8b28'],youtube:['#130609','#72111f','#ff304f']}[platform]||['#090d18','#1f3f67','#62d7ff']);
function wrapText(ctx,text,maxWidth){
 const lines=[];for(const paragraph of String(text||'').split(/\n+/)){
  let line='';for(const ch of Array.from(paragraph.trim())){const next=line+ch;if(line&&ctx.measureText(next).width>maxWidth){lines.push(line);line=ch;}else line=next;}if(line)lines.push(line);
 }return lines;
}
function generateCover(root,selected,account){
 const canvas=root.querySelector('#cwCoverCanvas'),download=root.querySelector('#cwDownloadCover');if(!canvas||!selected)return;
 const portrait=selected.aspectRatio!=='16:9',width=portrait?1080:1920,height=portrait?1920:1080,[dark,mid,accent]=palette(account?.platform),ctx=canvas.getContext('2d');
 canvas.width=width;canvas.height=height;
 const gradient=ctx.createLinearGradient(0,0,width,height);gradient.addColorStop(0,dark);gradient.addColorStop(.62,mid);gradient.addColorStop(1,dark);ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
 ctx.globalAlpha=.18;ctx.fillStyle=accent;for(let i=0;i<6;i++){ctx.beginPath();ctx.arc(width*(.12+i*.19),height*(.12+(i%3)*.31),Math.min(width,height)*(.16+i*.018),0,Math.PI*2);ctx.fill();}
 ctx.globalAlpha=1;ctx.fillStyle=accent;ctx.fillRect(width*.07,height*.09,width*.16,Math.max(12,height*.012));
 ctx.fillStyle='#fff';ctx.font=`600 ${Math.round(height*.026)}px "Microsoft YaHei",sans-serif`;ctx.fillText(String(account?.name||L('当前账号','Current account')).slice(0,40),width*.07,height*.075);
 const main=String(selected.cover||selected.title),maxWidth=width*.83;ctx.font=`800 ${Math.round(height*(portrait?.066:.078))}px "Microsoft YaHei",sans-serif`;const lines=wrapText(ctx,main,maxWidth).slice(0,portrait?5:3),lineHeight=height*(portrait?.082:.105),start=height*.28;
 ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=24;for(let i=0;i<lines.length;i++)ctx.fillText(lines[i],width*.085,start+i*lineHeight);ctx.shadowBlur=0;
 ctx.fillStyle=accent;ctx.font=`700 ${Math.round(height*.03)}px "Microsoft YaHei",sans-serif`;for(const [i,line]of wrapText(ctx,selected.hookFormula,width*.75).slice(0,2).entries())ctx.fillText(line,width*.085,height*.76+i*height*.04);
 ctx.fillStyle='rgba(255,255,255,.78)';ctx.font=`500 ${Math.round(height*.022)}px "Microsoft YaHei",sans-serif`;ctx.fillText(`${selected.aspectRatio} · ${L('已确认方向','Confirmed direction')}`,width*.085,height*.91);
 canvas.hidden=false;download.hidden=false;download.onclick=()=>{const a=document.createElement('a'),safe=String(account?.name||'cover').replace(/[\\/:*?"<>|]+/g,'-').slice(0,50);a.href=canvas.toDataURL('image/png');a.download=`${safe}-${selected.aspectRatio.replace(':','x')}-cover.png`;document.body.append(a);a.click();a.remove();};
}

function initProduction(p,d){
 const plan=p.plans.at(-1),saved=p.production||{};
 if(!d.production||d.productionPlanId!==plan?.id){
  const scripted=plan?.beats?.map(b=>b.speech).join('\n')||'';
  d.production={preflight:{facts:false,rights:false,privacy:false,accountFit:false},originalDraft:'',aiDraft:scripted,draftDifference:'',actualTranscript:'',assets:'',finalVideo:'',publishedUrl:'',...structuredClone(saved),planId:plan?.id||''};
  d.productionPlanId=plan?.id||'';
 }
 return d.production;
}
export function productionView(p,d,busy){
 const plan=p.plans.at(-1);if(!plan)return '';
 const v=initProduction(p,d),checks=[['facts','事实、数字与演示结果已逐项核对','Facts, numbers and demonstrated results checked'],['rights','素材版权与可用范围已核对','Asset rights and usage checked'],['privacy','隐私、账号与敏感信息已处理','Privacy, account and sensitive information handled'],['accountFit','标题、画幅和表达符合本账号','Title, aspect ratio and expression fit this account']];
 return `<div class="cw-production"><h4>${L('生产实录与发布前核对','Production record and pre-publication checks')}</h4><p class="hint">${L('保存原始想法、AI 草稿、实际口播/字幕和成片信息，才能看清最终作品改了什么。此记录与当前方案版本绑定。','Save the original idea, AI draft, actual spoken/subtitle text and final-video details so changes in the published work remain visible. This record is bound to the current plan version.')}</p>
 <div class="cw-check-grid">${checks.map(([k,zh,en])=>`<label class="cw-check"><input type="checkbox" data-cw-preflight="${k}" ${v.preflight?.[k]?'checked':''}>${L(zh,en)}</label>`).join('')}</div>
 ${field('cwOriginalDraft','人工原始草稿 / 最初想法','Human original draft / initial idea',v.originalDraft,4,12000)}
 ${field('cwAiDraft','本版 AI 草稿','AI draft for this version',v.aiDraft,4,12000)}
 ${field('cwDraftDifference','最终保留、删除和改写了什么','What was kept, removed or rewritten',v.draftDifference,3,4000)}
 ${field('cwActualTranscript','实拍后的实际口播 / 字幕','Actual spoken text / subtitles after recording',v.actualTranscript,5,30000)}
 ${field('cwProductionAssets','实际使用的素材（名称、来源或路径说明）','Assets actually used (name, source or path note)',v.assets,3,6000)}
 ${field('cwFinalVideo','成片文件或交付位置','Final video file or delivery location',v.finalVideo,2,2000)}
 ${v.publishedUrl?`<p><b>${L('发布链接：','Published link: ')}</b><a href="${esc(v.publishedUrl)}" target="_blank" rel="noopener noreferrer">${esc(v.publishedUrl)}</a></p>`:''}
 ${button('cwSaveProduction','保存生产实录','Save production record',busy,true)} ${p.productionReady?`<span class="cw-ready">${L('已满足发布前核对','Pre-publication record complete')}</span>`:`<span class="hint">${L('未完成时不能登记发布。','Publication cannot be linked until this record is complete.')}</span>`}</div>`;
}

export function bindRecordActions({root,p,d,busy,update,render,account}){
 const run=fn=>async()=>{try{await fn();}catch(e){toast(e.message);}};
 const on=(id,event,fn)=>root.querySelector('#'+id)?.addEventListener(event,fn);
 const s=initSignal(d);
 for(const [id,key]of [['cwSignalUrl','url'],['cwSignalTitle','title'],['cwSignalObservedAt','observedAt'],['cwSignalReason','relevanceReason'],['cwSignalQuestion','question'],['cwSignalChange','change'],['cwSignalEvidence','evidence']])on(id,'input',e=>{s[key]=e.target.value;});
 on('cwSignalKind','change',e=>{s.sourceKind=e.target.value;});on('cwSignalRelevance','change',e=>{s.accountRelevance=e.target.value;});
 on('cwSaveSignal','click',run(async()=>{await update({action:'signal',signal:{...s,observedAt:new Date(s.observedAt).getTime()}});d.signal={url:'',title:'',sourceKind:'trend',observedAt:localDate(),change:'',accountRelevance:'unreviewed',relevanceReason:'',question:'',evidence:''};render();}));
 root.querySelectorAll('[data-cw-remove-signal]').forEach(el=>el.addEventListener('click',run(async()=>{if(await confirmAction(L('删除这条公开信号及其观测记录？','Delete this public signal and its observations?')))await update({action:'remove-signal',signalId:el.dataset.cwRemoveSignal});})));
 root.querySelectorAll('[data-cw-signal-comment]').forEach(el=>el.addEventListener('click',run(()=>{const [sourceId,commentId]=el.dataset.cwSignalComment.split('/');return update({action:'signal-from-comment',sourceId,commentId});})));
 on('cwCreatives','click',run(()=>update({action:'creatives'})));
 root.querySelectorAll('[data-cw-creative]').forEach(el=>el.addEventListener('click',run(()=>update({action:'select-creative',creativeId:el.dataset.cwCreative}))));
 on('cwGenerateCover','click',()=>generateCover(root,p.creativeCandidates?.find(c=>c.id===p.selectedCreativeId),account));
 if(!p.plans.length)return;
 const v=initProduction(p,d);
 root.querySelectorAll('[data-cw-preflight]').forEach(el=>el.addEventListener('change',()=>{v.preflight[el.dataset.cwPreflight]=el.checked;}));
 for(const [id,key]of [['cwOriginalDraft','originalDraft'],['cwAiDraft','aiDraft'],['cwDraftDifference','draftDifference'],['cwActualTranscript','actualTranscript'],['cwProductionAssets','assets'],['cwFinalVideo','finalVideo']])on(id,'input',e=>{v[key]=e.target.value;});
 on('cwSaveProduction','click',run(()=>update({action:'production',production:{...v,planId:p.plans.at(-1).id}})));
}
