import {api} from './api.js';
import {esc,toast} from './util.js';
import {t} from './ui-preferences.js';
import {confirmAction} from './confirmation.js';
import {readContentDraft,saveContentDraft} from './content-draft.js';
import {mediaImportView,bindMediaImport,mediaSourceId,mediaBusy} from './content-media.js';
import {S} from './state.js';
let text='',checkedText='',local=null,checking=false,library=null,managerOpen=false,workflowDraft=null,word='',category='insult',url='',hydrated=false;
let platform='通用',draftSaved=true;
function hydrateDraft(){
 if(hydrated||S.workspace?.role==='unresolved')return;
 const restored=readContentDraft();text=restored.text;platform=restored.platform;hydrated=true;
}
const draftNote=()=>draftSaved?'草稿保存在本设备，刷新或重开后可恢复；不会自动提交审核。':'草稿未能保存到本设备，请先复制文案再关闭页面。';
function persistDraft(){hydrateDraft();draftSaved=saveContentDraft(text,platform);const note=document.getElementById('contentDraftNote');if(note)note.textContent=t(draftNote());}
export const contentText=()=>{hydrateDraft();return text;};
export function setContentReviewDraft(value,target='通用'){hydrateDraft();text=value;platform=target;local=null;persistDraft();}
export const contentPlatform=()=>{hydrateDraft();return platform;};
export const contentMediaId=()=>{hydrateDraft();return mediaSourceId(text);};
export function contentReviewView(status={},running=false){
 hydrateDraft();
 const statusKnown=!!status&&typeof status==='object',categories=Array.isArray(status?.categories)?status.categories:[];
 const options=categories.map(c=>`<option value="${esc(c.id)}" ${c.id===category?'selected':''}>${esc(c.name)}</option>`).join('');
 const matched=local&&text===checkedText;running=running||mediaBusy();
 return `<div class="content-review"><div class="audit-controls"><label for="contentPlatform">目标平台</label><select id="contentPlatform" ${running?'disabled':''}>${['通用','B站','抖音','小红书','快手','公众号','YouTube','TikTok'].map(p=>`<option ${p===platform?'selected':''} value="${p}">${p}</option>`).join('')}</select><label class="mini-btn" role="button" tabindex="0">导入文本<input id="contentTextFile" type="file" hidden accept=".md,.txt,text/plain,text/markdown" ${running?'disabled':''}></label></div><label for="auditContentText">待审核文案</label><textarea id="auditContentText" rows="7" maxlength="20000" translate="no" ${running?'disabled':''}>${esc(text)}</textarea>
 <p class="hint" id="contentDraftNote" role="status">${draftNote()}</p>
 <div class="audit-controls"><button class="mini-btn" id="contentCheck" ${checking?'disabled':''}>${checking?'正在本地检查…':'本地词库检查'}</button><button class="mini-btn" id="contentClearDraft" ${running?'disabled':''}>清空草稿</button><button class="mini-btn" id="contentManage">流程与词库</button><span class="hint" data-content-library-state="${statusKnown?(status.promptReady?'ready':'pending'):'unknown'}">${statusKnown?(status.promptReady?'流程提示词已部署':'流程提示词待导入'):'审核流程与词库尚未读取'}</span></div>
 <p class="hint">词库命中仅供上下文复核，不代表违规；原文不会自动改写。</p>
 <p class="hint">开始 AI 审核会将文案、词库命中、流程提示词及文件提取记录发送到当前通道。</p>
 ${mediaImportView(running)}
 <p class="hint">支持粘贴或导入文件，每次审核最多 20000 字；完成审核后可导出 Word。</p>
 <div id="contentLocalResult">${matched?`<p class="hint">本地检查完成 · <span translate="no">${local.hits.length}</span> 项命中</p>${local.hits.length?`<div class="ops-table-wrap"><table class="ops-table"><thead><tr><th>词语</th><th>分类</th><th>次数</th><th>同音建议</th></tr></thead><tbody>${local.hits.map(h=>`<tr><td translate="no">${esc(h.word)}</td><td>${esc(h.category_name)}</td><td>${h.count}</td><td translate="no">${esc(h.suggestions.join(' / ')||'—')}</td></tr>`).join('')}</tbody></table></div>`:'<p>本地词库未命中；仍需结合上下文审核。</p>'}`:''}</div>
 ${managerOpen?`<div class="content-library"><h4>流程与词库</h4>${library?`
 <label for="contentWorkflow">审核流程提示词</label><textarea id="contentWorkflow" rows="7" maxlength="50000" translate="no">${esc(workflowDraft??library.workflow)}</textarea>
 <div class="audit-controls"><label class="mini-btn" role="button" tabindex="0">导入提示词文件<input id="contentPromptFile" type="file" hidden accept=".md,.txt,text/plain,text/markdown"></label><button class="mini-btn" id="contentSaveWorkflow">保存流程提示词</button></div>
 <div class="audit-controls"><label for="contentWord">词语或正则</label><input id="contentWord" maxlength="200" translate="no" value="${esc(word)}"><label for="contentCategory">分类</label><select id="contentCategory">${options}</select><button class="mini-btn" id="contentAddWord">添加自定义词</button><button class="mini-btn" id="contentRemoveWord">删除自定义词</button></div>
 <p class="hint">删除仅作用于自定义词库，原始词库保留。</p>
 <div class="audit-controls"><label class="mini-btn" role="button" tabindex="0">导入词库 JSON<input id="contentWordsFile" type="file" hidden accept=".json,application/json"></label><label for="contentWordsUrl">词库 HTTPS 地址</label><input id="contentWordsUrl" type="url" translate="no" value="${esc(url)}"><button class="mini-btn" id="contentImportUrl">从网址导入</button></div>
 <p class="hint">列表词库使用上方分类；分类对象按原分类合并，更新前保留上一版。</p>
 <details><summary>查看当前词库</summary>${Object.entries(library.words).map(([cat,words])=>`<p><b>${esc(categories.find(c=>c.id===cat)?.name||cat)}</b> <span translate="no">${esc(words.join('、'))}</span></p>`).join('')}<h4>自定义词库</h4><p translate="no">${esc(Object.values(library.custom).flat().join('、')||'—')}</p></details>
 `:'<p class="hint">正在读取词库…</p>'}</div>`:''}</div>`;
}
if(typeof window!=='undefined')window.addEventListener('zanthos-content-draft-cleared',()=>{text='';platform='通用';checkedText='';local=null;draftSaved=true;hydrated=true;});
export function bindContentReview(render,reload){
 bindMediaImport(render,value=>{text=value;local=null;persistDraft();});
 document.querySelectorAll('.content-review label[role="button"]').forEach(label=>label.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();label.querySelector('input[type="file"]')?.click();}}));
 document.getElementById('contentPlatform')?.addEventListener('change',e=>{platform=e.target.value;persistDraft();});
 document.getElementById('contentTextFile')?.addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  try{if(!/\.(md|txt)$/i.test(file.name)||file.size>100000)throw Error('请导入 UTF-8 格式的 TXT 或 Markdown 文本，最多 20000 字');
   const draft=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());if(!draft.trim()||draft.length>20000)throw Error('请输入 1 至 20000 字的待审核文案');
   text=draft;local=null;persistDraft();render();
  }catch(err){toast(err instanceof TypeError?'请导入 UTF-8 格式的 TXT 或 Markdown 文本，最多 20000 字':err.message);}
  finally{if(e.target.isConnected)e.target.value='';}
 });
 document.getElementById('auditContentText')?.addEventListener('input',e=>{text=e.target.value;persistDraft();if(text!==checkedText){local=null;document.getElementById('contentLocalResult')?.replaceChildren();}});
 for(const [id,set]of [['contentWorkflow',v=>workflowDraft=v],['contentWord',v=>word=v],['contentCategory',v=>category=v],['contentWordsUrl',v=>url=v]])document.getElementById(id)?.addEventListener('input',e=>set(e.target.value));
 const action=(id,fn)=>document.getElementById(id)?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{await fn();}catch(err){toast(err.message);}finally{if(b.isConnected)b.disabled=false;}});
 action('contentClearDraft',async()=>{if(text&&!await confirmAction('清空本设备保存的审核草稿？已完成的审核报告会保留。',{confirmLabel:'清空草稿'}))return;text='';local=null;checkedText='';persistDraft();render();});
 action('contentExport',async()=>{
  const id=document.getElementById('contentExport').dataset.id;
  const result=await api('/api/ai-audit/content-export',{method:'POST',body:JSON.stringify({id})});
  const bytes=Uint8Array.from(atob(result.base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:result.type}));
  const a=document.createElement('a');a.href=url;a.download=result.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 });
 const save=async body=>{const result=await api('/api/ai-audit/content-library',{method:'POST',body:JSON.stringify(body)});library=result.library;local=null;await reload(render,true);toast('审核配置已保存');};
 action('contentManage',async()=>{managerOpen=!managerOpen;if(managerOpen){library=await api('/api/ai-audit/content-library');workflowDraft??=library.workflow;}render();});
 action('contentCheck',async()=>{const value=text;checking=true;render();try{const result=await api('/api/ai-audit/content-check',{method:'POST',body:JSON.stringify({text:value})});if(text===value){local=result;checkedText=value;}}finally{checking=false;render();}});
 action('contentSaveWorkflow',()=>save({action:'workflow',text:workflowDraft??library.workflow}));
 action('contentAddWord',()=>save({action:'add',word,category}));
 action('contentRemoveWord',()=>save({action:'remove',word,category}));
 action('contentImportUrl',()=>save({action:'url',url,category}));
 document.getElementById('contentPromptFile')?.addEventListener('change',async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>200000)throw Error('提示词文件不能超过 200 KB');workflowDraft=(await f.text()).replace(/^\uFEFF/,'');render();}catch(err){toast(err.message);}});
 document.getElementById('contentWordsFile')?.addEventListener('change',async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>500000)throw Error('词库文件不能超过 500 KB');const data=JSON.parse((await f.text()).replace(/^\uFEFF/,''));await save({action:'import',data,category});}catch(err){toast(err instanceof SyntaxError?'词库文件不是有效 JSON':err.message);}});
}
