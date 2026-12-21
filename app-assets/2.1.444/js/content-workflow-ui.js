import {esc,toast} from './util.js';
import {getLanguage as defaultLanguage,t as defaultTranslate} from './ui-preferences.js';
import {confirmAction} from './confirmation.js';
import {workflowReport} from './content-workflow-report.js';
import {briefView,readinessView,methodsView,reviewNoteView,bindEnhancements,metricName} from './content-workflow-inputs.js';
import {signalsView,creativeView,productionView,bindRecordActions} from './content-workflow-records.js';
import {workflowError} from './content-workflow-errors.js';
import {availabilityAvailable,availabilityNotice} from './availability.js';

export function createContentWorkflowUI({api,S,getLanguage=defaultLanguage,t=defaultTranslate,onAudit=async()=>{},rootElement=()=>document.querySelector('.content-workflow'),customer=false}={}) {
let accountId='',projectId='',data=null,loading=false,error='',generation=0,timer,transport='local',provider='',age=24;
const drafts=new Map(),reviews=new Map();

const L=(zh,en)=>getLanguage()==='en'?en:t(zh);
const selected=()=>data?.projects.find(p=>p.id===projectId);
const collectionOf=key=>Array.isArray(data?.[key])?data[key]:[];
const collectionAccepted=(result,key)=>Array.isArray(result?.[key])||(result?.[key]===null&&!!result?.availability?.[key]&&!availabilityAvailable(result,key));
const availableProviders=()=>collectionOf(transport==='api'?'apiProviders':'webProviders');
const selectedProvider=()=>availableProviders().some(p=>p.id===provider)?provider:availableProviders()[0]?.id;
const providerName=p=>p.id==='baidu'?L('百度文心','Baidu Wenxin'):p.id==='metaso'?L('秘塔','Metaso'):p.name;
const draft=p=>{if(!drafts.has(p.id))drafts.set(p.id,{url:'',title:'',comments:'',commands:'',srt:'',mediaId:'',mediaState:'',mediaProgress:0});return drafts.get(p.id);};
const eligible=()=> (S.boot?.accounts||[]).filter(a=>a.role!=='benchmark'&&['douyin','bilibili','xiaohongshu','youtube','kuaishou'].includes(a.platform));
const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const labelKind=k=>({troubleshooting:L('使用障碍 / 排错','Troubleshooting'),assistance:L('求协助','Assistance request'),pricing:L('询价','Pricing inquiry'),feedback:L('使用反馈','Usage feedback'),question:L('问题 / 需求线索','Question / possible need'),command:L('领取口令','Resource keyword'),discussion:L('普通讨论','Discussion'),promotion:L('推广','Promotion')}[k]||k);
const roleName=k=>({opening:L('开头','Opening'),body:L('展开','Body'),closing:L('收尾','Closing')}[k]||k);
const btn=(id,zh,en,disabled=false,primary=false)=>`<button type="button" class="btn ${primary?'primary':'ghost'}" id="${id}" ${disabled?'disabled':''}>${L(zh,en)}</button>`;
const field=(id,label,value,rows=2)=>`<label class="cw-field">${label}<textarea id="${id}" rows="${rows}" translate="no" maxlength="120000">${esc(value||'')}</textarea></label>`;
const post=(route,body)=>api('/api/content-workflow/'+route,{method:'POST',body:JSON.stringify({...body,language:getLanguage()})});

async function loadWorkflow(render,{force=false}={}){
 const accounts=eligible();
 if(!accounts.some(a=>a.id===accountId)){accountId=accounts[0]?.id||'';data=null;projectId='';generation++;}
 if(!accountId||loading&&!force||data&&!force)return;
 const token=++generation,target=accountId;loading=true;
 try{
 const result=await api('/api/content-workflow?account='+encodeURIComponent(target)+'&language='+getLanguage());
  if(!result||!Array.isArray(result.projects)||!Array.isArray(result.methods)||!collectionAccepted(result,'videos')||!collectionAccepted(result,'apiProviders')||!collectionAccepted(result,'webProviders')){
   // Keep one inert snapshot so ordinary rerenders do not create an error/retry loop.
   // The explicit Refresh button still retries with force=true.
   if(token===generation&&target===accountId){data={account:accounts.find(a=>a.id===target)||null,projects:[],methods:[],videos:[],apiProviders:[],webProviders:[]};projectId='';}
   throw Error(L('内容流程返回的数据不完整，请刷新重试。','The content workflow returned incomplete data. Refresh and retry.'));
  }
  if(token!==generation||target!==accountId)return;
  data=result;error='';if(!data.projects.some(p=>p.id===projectId))projectId=data.projects.at(-1)?.id||'';
  clearTimeout(timer);
  if(data.projects.some(p=>p.job?.state==='running'))timer=setTimeout(()=>{if(S.tab==='operations')void loadWorkflow(render,{force:true});},1500);
 }catch(e){if(token===generation)error=e.message;}
 finally{if(token===generation){loading=false;if(S.tab==='operations')render();}}
}
function evidenceView(p,ids,labels={}){
 return `<details><summary>${L('查看依据','View evidence')} · ${ids.length}</summary>${ids.map(id=>{
 const e=p.evidence.find(e=>e.id===id)||p.plans.flatMap(v=>v.evidence||[]).find(e=>e.id===id);if(!e)return '';
 return `<p class="cw-evidence">${esc(labels[id]||'')} ${e.url?`<a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${e.kind==='segment'?time(e.start)+'–'+time(e.end):L('查看作品','Open video')}</a>`:L('账号资料 / 已记录依据','Account inputs / recorded evidence')} · <span translate="no">${esc(e.text.slice(0,240))}</span></p>`;
 }).join('')}</details>`;
}
function sourceView(s,busy){
 return `<article class="cw-source"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" translate="no">${esc(s.title)}</a>
 <p class="hint">${s.sourceType==='official-page'?L('官网当前显示的评论预览，非完整评论区','Comments currently displayed on the official page; not the full discussion'):L('用户提供的材料，尚需核对原作品','User-provided material; verify against the original video')} · ${s.comments.length}${L(' 条样本',' samples')} · ${L('记录时间：','Recorded: ')}${esc(new Date(s.capturedAt).toLocaleString(getLanguage()==='en'?'en-US':'zh-CN'))}</p>
 <details><summary>${L('评论分类与纠正','Review comment categories')}</summary>${s.comments.map(c=>`<div class="cw-comment"><p translate="no">${esc(c.text)}</p><select aria-label="${L('评论分类','Comment category')}" data-cw-comment="${esc(s.id+'/'+c.id)}" ${busy?'disabled':''}>${['question','troubleshooting','assistance','pricing','feedback','command','discussion','promotion'].map(k=>`<option value="${k}" ${(c.demandType||c.kind)===k?'selected':''}>${labelKind(k)}</option>`).join('')}</select>${!c.duplicateOf&&!c.isAuthor&&!['command','promotion','discussion'].includes(c.demandType||c.kind)?`<button type="button" class="mini-btn" data-cw-signal-comment="${esc(s.id+'/'+c.id)}" ${busy?'disabled':''}>${L('加入公开信号','Add to signal inbox')}</button>`:''}${c.duplicateOf?`<span class="hint">${L('重复样本，不重复计为需求','Duplicate; not counted as another need')}</span>`:''}${c.isAuthor?`<span class="hint">${L('作者留言，不作为观众需求','Author comment; not treated as audience demand')}</span>`:''}</div>`).join('')||L('没有评论正文，不能推断需求。','No comment text is available; audience demand cannot be inferred.')}</details>
 <details><summary>${L('开头、展开、收尾','Opening, body and closing')} · ${s.segments.length}${L(' 个时间片段',' timed segments')}</summary>
 <button type="button" class="mini-btn" data-cw-breakdown="${s.id}" ${busy||s.segments.length<3||transport==='local'?'disabled':''}>${L('用当前模型拆解结构','Analyze structure with the selected model')}</button>
 <p class="hint">${L('在下方“生成方式”选择模型，可根据字幕提炼结构和借鉴方法；不凭空识别镜头。','Choose a model under Generation method below to analyze transcript structure and possible adaptations. Visual scenes are not inferred.')}</p>
 ${s.breakdown?`<label class="cw-check"><input type="checkbox" data-cw-use-breakdown="${s.id}" ${(selected().adoptedBreakdowns||[]).includes(s.id)?'checked':''} ${busy?'disabled':''}>${L('将这份拆解用于拍摄方案','Use this breakdown in the filming plan')}</label>`:''}
 ${s.breakdown?s.breakdown.parts.map(b=>`<article class="audit-finding"><b>${roleName(b.role)} · ${time(b.start)}–${time(b.end)}</b><p translate="no">${esc(b.observation)}</p><p translate="no">${esc(b.adaptation)}</p></article>`).join(''):''}
 <p class="hint">${L('初始划分按时间位置；请回看原片后纠正。转写不代表画面识别。','Initial labels follow time position. Review the original and correct them. A transcript does not describe the visuals.')}</p>
 ${s.segments.length?s.segments.map(g=>`<div class="cw-segment"><a target="_blank" rel="noopener noreferrer" href="${esc(s.url)}">${time(g.start)}–${time(g.end)}</a><select aria-label="${L('片段结构','Segment role')}" data-cw-role="${esc(s.id+'/'+g.id)}" ${busy?'disabled':''}>${['opening','body','closing'].map(k=>`<option value="${k}" ${g.role===k?'selected':''}>${roleName(k)}</option>`).join('')}</select><p translate="no">${esc(g.text)}</p></div>`).join(''):L('请为该作品导入 SRT 字幕或音视频；不会从标题编造时间点。','Import an SRT file or audio/video for this reference. Timestamps are never invented from a title.')}</details></article>`;
}
function planView(p,busy){
 const plan=p.plans.at(-1);if(!plan)return '';
 const d=draft(p);if(d.planVersion!==plan.version){d.planVersion=plan.version;d.plan=structuredClone(plan);d.planDirty=false;}
 const v=d.plan;
 const incomplete=v.beats.some(b=>!b.proof.trim()||!b.assets.trim());
 return `<div class="cw-plan"><p class="hint">${L('方案版本','Plan version')} ${plan.version} · ${plan.method==='local-editable-outline'?L('本地通用提纲，请补充自己的真实演示；尚非定稿','Local general outline. Add your real demonstration before finalizing.'):plan.method==='model'?L('模型草稿，发布前需审核','Model draft; review before publishing'):L('已保存人工修改','Human edits saved')}</p>
 ${incomplete?`<p class="audit-warning">${L('有镜头尚未提供依据或材料。请补齐并保存新版本，再登记发布；系统不会替你编造。','Some shots are missing evidence or assets. Complete them and save a new version before linking a publication; missing information will not be invented.')}</p>`:''}
 ${field('cwPlanTitle',L('标题','Title'),v.title,1)}${field('cwObjective',L('观众能得到什么','Viewer takeaway'),v.objective,2)}
 <label class="cw-field">${L('预计总时长（秒）','Total duration (seconds)')}<input type="number" id="cwDuration" min="5" max="600" value="${v.duration}"></label>
 ${v.beats.map((b,i)=>`<fieldset class="cw-beat"><legend>${L('镜头','Shot')} ${i+1}</legend><div class="cw-times"><label>${L('开始（秒）','Start (s)')}<input type="number" data-cw-beat="${i}:start" value="${b.start}" min="0" max="600"></label><label>${L('结束（秒）','End (s)')}<input type="number" data-cw-beat="${i}:end" value="${b.end}" min="0" max="600"></label></div>${[['shot',L('画面安排','Shot description')],['speech',L('口播意图 / 文案','Speech intent / script')],['proof',L('演示及结论依据','Demonstration and supporting evidence')],['assets',L('准备材料','Required assets')]].map(([k,label])=>`<label class="cw-field">${label}<textarea rows="2" data-cw-beat="${i}:${k}" maxlength="2000" translate="no">${esc(b[k])}</textarea></label>`).join('')}</fieldset>`).join('')}
 ${field('cwChecklist',L('拍摄清单','Filming checklist'),v.checklist)}
 <div class="cw-actions">${btn('cwSave','保存为新版本','Save a new version',busy,true)}${btn('cwExport','导出已保存方案 Word','Export saved plan to Word',busy)}${S.boot?.strapi?.enabled?btn('cwStrapi','发布到 Strapi 内容库','Publish to Strapi',busy):''}${btn('cwAudit','将已保存方案送审','Review the saved plan',busy)}</div>
 ${readinessView(p,d,busy)}${evidenceView(p,plan.evidenceIds,plan.citationLabels)}
 ${p.plans.length>1?`<details><summary>${L('历史版本','Previous versions')}</summary>${p.plans.slice(0,-1).reverse().map(v=>`<p><span translate="no">v${v.version} · ${esc(v.title)}</span> <button class="mini-btn" data-cw-export="${v.version}">${L('导出','Export')}</button></p>`).join('')}</details>`:''}</div>`;
}
function reviewView(p){
 const r=reviews.get(p.id+':'+age);if(!r)return '';
 const names={likes:L('点赞','Likes'),saves:L('收藏','Saves'),shares:L('转发','Shares'),comments:L('评论','Comments'),views:L('播放','Views'),coins:L('投币','Coins')};
 if(r.state!=='observed')return `<p class="hint" role="status">${r.state==='not-published'?L('先登记已发布作品。','Link a published video first.'):r.state==='scope-mismatch'?L('账号绑定不匹配，不能对比。','The account binding does not match; comparison is unavailable.'):L('还没有该发布时长附近的历史快照，不能用当前累计数据代替。','No historical snapshot is available near this publication age. Current cumulative counts cannot substitute for it.')}</p>`;
 return `<p class="hint">${L('实际发布时长：','Actual publication age: ')}${r.actualAge.toFixed(2)} h · ${L('对照：','Baseline: ')}${r.baselineAge===null?'—':r.baselineAge.toFixed(2)+' h'} · ${L('窗口容差：','Window tolerance: ')}±${r.toleranceHours} h</p>
 <div class="ops-table-wrap"><table class="ops-table"><thead><tr><th>${L('指标','Metric')}</th><th>${L('本次','This video')}</th><th>${L('对照','Baseline')}</th><th>${L('变化','Change')}</th></tr></thead><tbody>${r.rows.map(m=>`<tr><td>${names[m.key]||esc(m.key)}</td><td>${m.value}</td><td>${m.comparable?m.baseline:'—'}</td><td>${m.comparable?(m.delta>0?'+':'')+m.delta+(m.changePercent!==null?' ('+m.changePercent+'%)':''):L('不可比','Not comparable')}</td></tr>`).join('')}</tbody></table></div>
 <p class="hint">${L('仅比较同账号、同来源口径与相近发布时长的精确值。差异不能单独证明方案导致增长。缺失指标不填零。','Only exact metrics from the same account and source at similar publication ages are compared. Differences alone do not establish that the plan caused growth. Missing metrics are not filled with zero.')}</p>`;
}
function workflowView(){
 const accounts=eligible(),p=selected(),busy=p?.job?.state==='running',videos=collectionOf('videos'),apiProviders=collectionOf('apiProviders');
 const availability=data?`${availabilityAvailable(data,'videos')?(videos.length?'':`<p class="hint" data-workflow-empty="videos">${L('暂无已采集作品。','No collected videos are available.')}</p>`):availabilityNotice(data,'videos',L('作品','Videos'))}${availabilityAvailable(data,'webProviders')?(collectionOf('webProviders').length?'':`<p class="hint" data-workflow-empty="webProviders">${L('暂无可用网页模型通道。','No web model channel is available.')}</p>`):availabilityNotice(data,'webProviders',L('网页模型通道','Web model channels'))}${availabilityAvailable(data,'apiProviders')?(apiProviders.length?'':`<p class="hint" data-workflow-empty="apiProviders">${L('暂无已配置的官方 API。','No configured official API is available.')}</p>`):availabilityNotice(data,'apiProviders',L('官方 API 配置','Official API configuration'),{permission:true})}`:'';
 return `<section class="section content-workflow" aria-labelledby="cwHeading" translate="no"><h3 id="cwHeading">${L('从选题到发布复盘','From topic to publication review')}</h3><p class="desc">${L('依据 → 拆解 → 拍摄方案 → 同时长复盘','Evidence → breakdown → filming plan → matched-age review')}</p>
 ${!accounts.length?`<p>${L('先在“监测账号”添加运营中账号，即可建立内容记录；对标账号仅作参考。','Add a managed account to start a content record; benchmark accounts are references only.')}</p>`: `<div class="cw-actions"><label>${L('账号','Account')}<select id="cwAccount">${accounts.map(a=>`<option value="${esc(a.id)}" ${accountId===a.id?'selected':''}>${esc(a.name)} · ${esc(a.platform)}</option>`).join('')}</select></label><label>${L('内容记录','Content record')}<select id="cwProject"><option value="">${L('选择记录','Choose a record')}</option>${(data?.projects||[]).map((p,i)=>`<option value="${p.id}" ${p.id===projectId?'selected':''}>${esc(p.plans.at(-1)?.title||p.topics.find(t=>t.id===p.selectedTopicId)?.title||L('内容记录 ','Content record ')+(i+1))}</option>`).join('')}</select></label>${btn('cwNew','新建内容','New content',loading)}${btn('cwReload','刷新','Refresh',loading)}</div>`}
 ${error?`<p class="audit-warning" role="alert">${esc(error)}</p>`:''}
 ${availability}
 ${p?`${briefView(p,data,draft(p),busy)}${signalsView(p,draft(p),busy)}${methodsView(p,data,draft(p),busy)}<p class="hint">${L('已保存记录，修改依据后请重新生成选题；历史方案保留原依据。','Record saved. Regenerate topics after changing evidence; previous plans retain their original evidence.')}</p>
 ${p.job?`<p role="status" class="${p.job.state==='failed'?'audit-warning':'hint'}">${p.job.state==='running'?L('任务进行中，可切换页面；退出应用会取消本次任务。','Task running. You may switch pages; exiting the app cancels it.'):p.job.state==='completed'?L('任务已完成并保存。','Task completed and saved.'):esc(workflowError(p.job.code||'cancelled',getLanguage()))}</p>${busy?btn('cwCancel','取消本次任务','Cancel task'):''}`:''}
 <details class="cw-step" open><summary>1 · ${L('加入依据，核对评论','Add evidence and review comments')}</summary><div class="cw-form">
 ${field('cwUrl',L('参考作品完整网址（与所选账号同平台）','Full reference video URL (same platform as the account)'),draft(p).url,1)}
 ${field('cwCommands',L('该作品的领取口令，逗号分隔（没有可留空）','Resource keywords used by this video, comma-separated (optional)'),draft(p).commands,1)}
 <div class="cw-actions">${btn('cwCollect','读取抖音作品与显示中的评论','Read Douyin video and displayed comments',busy||data.account.platform!=='douyin'||customer&&data.capabilities?.serverCollection!==true,true)}</div>
 ${customer&&data.capabilities?.serverCollection!==true?`<p class="hint">${L('官网采集由运维调度；可在下方导入自己的材料。','Official collection is scheduled by operations. You can import your own materials below.')}</p>`:''}<details><summary>${L('手动导入评论 / 时间字幕 / 音视频','Import comments, timed subtitles or audio/video')}</summary>
 ${field('cwTitle',L('作品标题（可选）','Video title (optional)'),draft(p).title,1)}
 ${field('cwComments',L('评论原文，每行一条；请保留问题原意','Original comments, one per line; preserve the meaning'),draft(p).comments,3)}
 ${field('cwSrt',L('SRT 时间字幕（可选）','Timed SRT subtitles (optional)'),draft(p).srt,3)}
 <label class="cw-field">${L('读取 SRT 文件','Read an SRT file')}<input id="cwSrtFile" type="file" accept=".srt"></label>
 <label class="cw-field">${L('或导入该作品的音视频（本机转写）','Or import audio/video of this reference (local transcription)')}<input id="cwMedia" type="file" accept=".mp4,.mov,.mkv,.webm,.mp3,.wav,.m4a,.ogg" ${busy||draft(p).mediaState==='running'||customer&&data.capabilities?.mediaTranscription!==true?'disabled':''}></label>
 <p class="hint">${L('首次使用会下载约 181 MB 的精确中文离线模型；校验后保存在本机，后续版本直接复用。','First use downloads an approximately 181 MB accurate multilingual offline model. It is verified, stored locally, and reused by later versions.')}</p>
 ${draft(p).mediaState?`<p class="hint" role="status">${draft(p).mediaState==='completed'?L('转写完成，保存时将绑定到该作品网址。','Transcription complete; saving will bind it to this video URL.'):draft(p).mediaState==='running'?L('正在本机转写…','Transcribing locally…'):L('转写失败，请重试或使用 SRT。','Transcription failed. Retry or use SRT.')}</p>`:''}
 ${btn('cwImport','保存导入材料','Save imported material',busy||draft(p).mediaState==='running')}
 </details></div>${p.sources.map(s=>sourceView(s,busy)).join('')}
 </details>
 <details class="cw-step" open><summary>2 · ${L('有依据的选题','Evidence-based topics')}</summary>
 <div class="cw-actions"><label>${L('生成方式','Generation method')}<select id="cwTransport"><option value="local" ${transport==='local'?'selected':''}>${L('本地整理 · 不联网','Local outline · offline')}</option><option value="web" ${transport==='web'?'selected':''} ${customer&&data.capabilities?.webGeneration!==true?'disabled':''}>${L('网页模型','Web model')}</option><option value="api" ${transport==='api'?'selected':''} ${customer&&data.capabilities?.apiGeneration!==true?'disabled':''}>${L('已配置的官方 API','Configured official API')}</option></select></label>
 ${transport!=='local'?`<label>${L('模型服务','Model service')}<select id="cwProvider">${availableProviders().map(a=>`<option value="${a.id}" ${selectedProvider()===a.id?'selected':''}>${esc(providerName(a))}</option>`).join('')}</select></label>`:''}
 ${btn('cwTopics','整理选题','Generate topics',busy||(!p.sources.length&&!p.signals?.length)||transport==='api'&&!apiProviders.length,true)}</div>
 ${transport==='web'?`<p class="hint">${L('使用官网当前提供的免登录额度；要求登录或验证时停止。结果是待核对草稿，须核实数字、本人经历和承诺提供的材料。','Uses the website’s currently available guest allowance; stops if login or verification is required. Results are drafts: verify numbers, personal claims, and any materials promised to viewers.')}</p>`:''}
 ${transport!=='local'?`<p class="hint">${customer?L('提交会把所选评论、字幕、指标、账号资料和选用的方法发送到运维已授权的模型；不发送登录凭据。费用额度和服务商由运维配置。','Submitting sends selected comments, transcripts, metrics, account inputs and chosen approaches to an operations-approved model; login credentials are excluded. Operations configures the provider and spending limit.'):L('提交会把所选评论、字幕、指标、账号资料和选用的方法发送到模型；不发送登录凭据。官方 API 按服务商计费，可在“AI 审核”配置。','Submitting sends selected comments, transcripts, metrics, account inputs and chosen approaches to the model; login credentials are excluded. Official API usage is billed by the provider and can be configured under AI Review.')}</p>`:''}
 ${customer&&data.capabilities?.apiGeneration!==true&&data.capabilities?.webGeneration!==true?`<p class="hint">${L('当前账号暂未获得可用的云模型通道，请联系运维核对授权、额度与配置；本地创作流程可用。','No cloud model channel is available for this account. Ask operations to check its grant, quota and configuration. The local workflow is available.')}</p>`:''}<p class="hint">${L('领取口令、推广、重复留言及作者留言不计作需求。规则分类可手动纠正；有限样本不代表市场规模。','Resource keywords, promotions, duplicates and author comments are excluded from demand signals. Correct categories manually when needed; a limited sample does not establish market size.')}</p>
 ${p.demandGroups?.length?`<details><summary>${L('聚合后的问题与反馈','Grouped questions and feedback')}</summary>${p.demandGroups.map(g=>`<p><b>${labelKind(g.type)}</b> · ${g.commentCount} ${L('条去重样本','distinct samples')} · ${g.videoCount} ${L('条作品','videos')}</p>${evidenceView(p,g.comments.slice(0,12).map(c=>c.id))}`).join('')}</details>`:''}
 ${p.topics.map(t=>`<article class="audit-finding"><h4 translate="no">${esc(t.title)}</h4><p translate="no">${esc(t.angle)}</p><p translate="no">${esc(t.why)}</p><p class="hint" translate="no">${esc(t.missing)}</p><p class="hint">${L('验证指标：','Metric to test: ')}${metricName(t.validationMetric||p.context?.metric||'views')}</p>${evidenceView(p,t.evidenceIds,t.citationLabels)}<button class="btn ${p.selectedTopicId===t.id?'primary':'ghost'}" data-cw-topic="${t.id}" ${busy?'disabled':''}>${p.selectedTopicId===t.id?L('已选择','Selected'):L('选择此题','Choose this topic')}</button></article>`).join('')}
 </details>
 ${creativeView(p,busy,evidenceView,data.account)}
 <details class="cw-step" ${p.selectedCreativeId?'open':''}><summary>4 · ${L('可以照着拍的方案','An executable filming plan')}</summary><div class="cw-actions">${btn('cwPlan','生成拍摄方案','Generate filming plan',busy||!p.selectedCreativeId||transport==='api'&&!apiProviders.length,true)}</div>${planView(p,busy)}</details>
 <details class="cw-step" ${p.publication?'open':''}><summary>5 · ${L('登记发布，按同一时长复盘','Link publication and compare at the same age')}</summary>
 ${productionView(p,draft(p),busy)}
 <p class="hint">${L('人工发布后选择本账号已采集的作品；列表来自现有作品采集，不会代你发布。若未出现，请先刷新账号数据。','After publishing, select a collected video from this account. This feature does not publish for you. Refresh account data if the video is missing.')}</p>
 <div class="cw-actions"><label>${L('本次作品','Published video')}<select id="cwPublished"><option value="">—</option>${videos.map(v=>`<option value="${esc(v.id)}" ${p.publication?.videoId===v.id?'selected':''}>${esc(v.title||v.id)}</option>`).join('')}</select></label><label>${L('同账号较早作品（可选）','Earlier video from this account (optional)')}<select id="cwBaseline"><option value="">—</option>${videos.map(v=>`<option value="${esc(v.id)}" ${p.publication?.baseline?.id===v.id?'selected':''}>${esc(v.title||v.id)}</option>`).join('')}</select></label>${btn('cwPublish','确认关联已保存方案','Link to saved plan',busy||!p.ready||!p.productionReady)}</div>
 ${p.publication?`<p>${L('已关联版本','Linked version')} ${p.publication.planVersion} · <a href="${esc(p.publication.url)}" target="_blank" rel="noopener noreferrer">${L('查看实际作品','Open published video')}</a></p>`:''}
 <div class="cw-actions"><label>${L('复盘时点','Review age')}<select id="cwAge"><option value="24" ${age===24?'selected':''}>24 ${L('小时','hours')}</option><option value="168" ${age===168?'selected':''}>7 ${L('天','days')}</option></select></label>${btn('cwReview','读取历史快照对比','Compare historical snapshots',!p.publication)}</div>${reviewView(p)}${reviewNoteView(p,draft(p),busy)}
 </details><details><summary>${L('管理记录','Manage record')}</summary>${btn('cwRemove','删除此内容记录','Delete this content record',busy)}</details>`:loading?`<p>${L('正在读取内容记录…','Loading content records…')}</p>`:''}
 </section>`;
}
function bindWorkflow(render){
 const root=rootElement();if(!root)return;
 const on=(id,event,fn)=>root.querySelector('#'+id)?.addEventListener(event,fn);
 const action=(id,fn)=>on(id,'click',async e=>{const b=e.currentTarget;b.disabled=true;try{await fn();}catch(e){toast(e.message);}finally{if(b.isConnected)b.disabled=false;}});
 const update=async body=>{const p=selected();await post('update',{projectId:p.id,revision:p.revision,...body});reviews.clear();await loadWorkflow(render,{force:true});};
 on('cwAccount','change',e=>{accountId=e.target.value;projectId='';data=null;generation++;loading=false;error='';render();void loadWorkflow(render);});
 on('cwProject','change',e=>{projectId=e.target.value;render();});
 action('cwReload',()=>loadWorkflow(render,{force:true}));
 action('cwNew',async()=>{const p=await post('create',{accountId});projectId=p.id;await loadWorkflow(render,{force:true});});
 const p=selected();if(!p)return;
 const d=draft(p);
 bindEnhancements({root,p,data,d,busy:p.job?.state==='running',update,age,render});
 bindRecordActions({root,p,d,busy:p.job?.state==='running',update,render,account:data.account});
 const markPlanDirty=()=>{d.planDirty=true;for(const id of ['cwConfirmPlan','cwPublish']){const b=root.querySelector('#'+id);if(b)b.disabled=true;}};
 for(const [id,key]of [['cwUrl','url'],['cwTitle','title'],['cwComments','comments'],['cwCommands','commands'],['cwSrt','srt']])on(id,'input',e=>{d[key]=e.target.value;if(key==='srt'){d.mediaId='';d.mediaState='';}});
 const material=()=>({url:d.url.trim(),title:d.title,comments:d.comments,commands:d.commands.split(/[,，\n]/).map(x=>x.trim()).filter(Boolean),srt:d.srt,mediaId:d.mediaId});
 action('cwImport',async()=>{await update({action:'import',...material()});Object.assign(d,{comments:'',srt:'',mediaId:'',mediaState:''});render();});
 action('cwCollect',async()=>{await post('collect',{projectId:p.id,revision:p.revision,...material()});await loadWorkflow(render,{force:true});});
 action('cwCancel',async()=>{await post('cancel',{projectId:p.id});await loadWorkflow(render,{force:true});});
 on('cwSrtFile','change',async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>120000)throw Error(L('字幕最多 120 KB。','Subtitles must not exceed 120 KB.'));d.srt=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());render();}catch(err){toast(err.message);}});
 on('cwMedia','change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  if(file.size>256*1024*1024){toast(L('文件最多 256 MB。','Files must not exceed 256 MB.'));return;}
  d.mediaState='running';d.mediaId='';render();
  try{
   let j=await api('/api/ai-audit/media?name='+encodeURIComponent(file.name),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file,timeoutMs:180000});
   d.mediaId=j.id;
   const deadline=Date.now()+11*60000;
   while(!['completed','failed','cancelled'].includes(j.state)&&Date.now()<deadline){
    await new Promise(r=>setTimeout(r,1500));j=await api('/api/ai-audit/media/'+encodeURIComponent(j.id));
   }
   if(j.state!=='completed'){await api('/api/ai-audit/media/'+encodeURIComponent(j.id),{method:'DELETE'}).catch(()=>{});throw Error(L('转写未完成，请检查文件或使用字幕。','Transcription did not complete. Check the file or use subtitles.'));}
   d.mediaState='completed';if(!j.result?.segments?.length)throw Error(L('该文件没有带时间点的语音结果。','This file has no timestamped speech result.'));
  }catch(err){d.mediaState='failed';d.mediaId='';toast(err.message);}
  finally{if(S.tab==='operations')render();}
 });
 root.querySelectorAll('[data-cw-comment]').forEach(el=>el.addEventListener('change',async()=>{const [sourceId,commentId]=el.dataset.cwComment.split('/');try{await update({action:'classify',sourceId,commentId,kind:el.value});}catch(e){toast(e.message);}}));
 root.querySelectorAll('[data-cw-role]').forEach(el=>el.addEventListener('change',async()=>{const [sourceId,segmentId]=el.dataset.cwRole.split('/');try{await update({action:'role',sourceId,segmentId,role:el.value});}catch(e){toast(e.message);}}));
 on('cwTransport','change',e=>{transport=e.target.value;provider=availableProviders()[0]?.id||'';render();});
 on('cwProvider','change',e=>{provider=e.target.value;});
 const generate=async stage=>{if(d.briefDirty)throw Error(L('请先保存创作条件。','Save your content inputs first.'));if(transport==='local')await update({action:stage});else{await post('generate',{projectId:p.id,revision:p.revision,stage,transport,provider:selectedProvider()});await loadWorkflow(render,{force:true});}};
 action('cwTopics',()=>generate('topics'));action('cwPlan',()=>generate('plan'));
 root.querySelectorAll('[data-cw-breakdown]').forEach(b=>b.addEventListener('click',async()=>{try{await post('generate',{projectId:p.id,revision:p.revision,sourceId:b.dataset.cwBreakdown,stage:'breakdown',transport,provider:selectedProvider()});await loadWorkflow(render,{force:true});}catch(e){toast(e.message);}}));
 root.querySelectorAll('[data-cw-topic]').forEach(b=>b.addEventListener('click',async()=>{try{await update({action:'select',topicId:b.dataset.cwTopic});const step=document.querySelector('#cwPlan')?.closest('details');if(step)step.open=true;}catch(e){toast(e.message);}}));
 for(const [id,key]of [['cwPlanTitle','title'],['cwObjective','objective'],['cwChecklist','checklist']])on(id,'input',e=>{d.plan[key]=e.target.value;markPlanDirty();});
 on('cwDuration','input',e=>{d.plan.duration=Number(e.target.value);markPlanDirty();});
 root.querySelectorAll('[data-cw-beat]').forEach(el=>el.addEventListener('input',()=>{const [i,key]=el.dataset.cwBeat.split(':');d.plan.beats[Number(i)][key]=['start','end'].includes(key)?Number(el.value):el.value;markPlanDirty();}));
 action('cwSave',()=>update({action:'save-plan',plan:d.plan}));
 const exportPlan=async version=>{const r=await post('export',{projectId:p.id,version});const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(r.base64),c=>c.charCodeAt(0))],{type:r.type}));const a=document.createElement('a');a.href=url;a.download=r.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);};
 action('cwExport',()=>exportPlan(p.plans.at(-1).version));
 action('cwStrapi',async()=>{if(d.planDirty)throw Error(L('请先保存新版本。','Save the new version first.'));if(!await confirmAction(L('将当前已保存方案发布到 Strapi 内容库？','Publish the current saved plan to Strapi?')))return;await post('publish-strapi',{projectId:p.id,version:p.plans.at(-1).version});toast(L('已发布到 Strapi 内容库','Published to Strapi'));});
 root.querySelectorAll('[data-cw-export]').forEach(b=>b.addEventListener('click',()=>exportPlan(Number(b.dataset.cwExport)).catch(e=>toast(e.message))));
 action('cwAudit',async()=>{if(!await confirmAction(L('用已保存方案替换本设备的审核草稿？','Replace this device’s review draft with the saved plan?')))return;await onAudit(workflowReport(p.plans.at(-1),getLanguage(),p.publication,p.production),data.account);render();});
 action('cwPublish',async()=>{if(d.planDirty)throw Error(L('请先保存并确认新版本。','Save and confirm the new version first.'));const videoId=root.querySelector('#cwPublished').value,baselineId=root.querySelector('#cwBaseline').value;if(!videoId)return toast(L('请选择作品。','Choose a video.'));if(!await confirmAction(L('确认该作品使用了当前已保存方案？','Confirm that this video uses the currently saved plan?')))return;await update({action:'publish',videoId,baselineId,confirmed:true});});
 on('cwAge','change',e=>{age=Number(e.target.value);render();});
 action('cwReview',async()=>{const target=p.id,window=age;reviews.set(target+':'+window,await api('/api/content-workflow/review?project='+encodeURIComponent(target)+'&age='+window+'&language='+getLanguage()));render();});
 action('cwRemove',async()=>{if(await confirmAction(L('删除此记录及其方案？已有账号和作品数据保留。','Delete this record and its plans? Account and video data will be retained.'))){await update({action:'remove'});drafts.delete(p.id);}});
}

function pause(){generation++;clearTimeout(timer);loading=false;}
function reset(){pause();accountId='';projectId='';data=null;error='';drafts.clear();reviews.clear();}
return {loadWorkflow,workflowView,bindWorkflow,pause,reset};
}
