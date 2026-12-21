import {api} from './api.js';
import {esc,toast} from './util.js';
let job=null,uploading=false,controller=null,sourceId=null,sourceText='',generation=0;
const names={uploading:'正在上传文件…',queued:'等待本地处理…',running:'正在提取文字…',completed:'文件文字已提取',failed:'文件处理失败',cancelled:'文件处理已取消'};
export const mediaBusy=()=>uploading||['queued','running'].includes(job?.state);
export const mediaSourceId=text=>text===sourceText?sourceId:undefined;
export function mediaImportView(disabled){
 const busy=mediaBusy();
 return `<div class="content-media"><div class="audit-controls"><label class="mini-btn" role="button" tabindex="0">导入文档 / 音视频 / 图片<input id="contentMediaFile" type="file" hidden accept=".docx,.pdf,.png,.jpg,.jpeg,.webp,.wav,.mp3,.m4a,.mp4,.mov,.webm,.flac,.ogg" ${disabled||busy?'disabled':''}></label>${busy?'<button class="mini-btn" id="contentMediaCancel">取消文件处理</button>':''}${job?.result?'<button class="mini-btn" id="contentMediaDownload">下载提取文本</button>':''}</div>
 <p class="hint">文件在连接的电脑本地处理，最多 256 MB、100 页或 60 分钟；点击开始审核后才向所选模型发送文字。</p>
 ${uploading||job?`<p class="hint" role="status"><span>${names[uploading?'uploading':job.state]||''}</span> <span translate="no">${esc(job?.name||'')} ${job?.state==='running'?Math.round(job.progress||0)+'%':''}</span></p>`:''}
 ${job?.error?'<p class="hint">'+esc(job.error)+'</p>':''}
 ${job?.reviewable===false?'<p class="hint">提取文字超过 20000 字，请下载完整文本后分段粘贴审核；未截断原文。</p>':''}
 ${job?.result?'<p class="hint">提取结果可能有误，请核对原文件；声音及画面仍需人工复核。</p>':''}
 ${job?.result?.normalization?'<p class="hint">转写中的繁体字已转为简体；下载文本同时保留原始转写。</p>':''}</div>`;
}
export function bindMediaImport(render,setText){
 document.getElementById('contentMediaFile')?.addEventListener('change',async event=>{
  const file=event.target.files?.[0];if(!file||mediaBusy())return;
  if(file.size>256*1024*1024){toast('文件不能超过 256 MB');return;}
  const token=++generation;controller=new AbortController();uploading=true;job=null;render();
  try{
   const uploaded=await api('/api/ai-audit/media?name='+encodeURIComponent(file.name),{method:'POST',body:file,headers:{'Content-Type':'application/octet-stream'},signal:controller.signal,timeoutMs:180000});
   if(token!==generation){void api('/api/ai-audit/media/'+encodeURIComponent(uploaded.id),{method:'DELETE'}).catch(()=>{});return;}
   job=uploaded;
   uploading=false;render();
   if(job.state==='completed'&&job.reviewable){sourceId=job.id;sourceText=job.result.text;setText(sourceText);render();}
   while(token===generation&&['queued','running'].includes(job.state)){
    await new Promise(r=>setTimeout(r,1200));if(token!==generation)break;
    const latest=await api('/api/ai-audit/media/'+encodeURIComponent(job.id),{signal:controller.signal});
    if(token!==generation)break;job=latest;
    if(job.state==='completed'&&job.reviewable){sourceId=job.id;sourceText=job.result.text;setText(sourceText);}
    render();
   }
  }catch(error){if(token===generation){job={state:'failed',name:file.name,error:error.message};toast(error.message);}}
  finally{if(token===generation){uploading=false;controller=null;render();}}
 });
 document.getElementById('contentMediaCancel')?.addEventListener('click',async()=>{
  const previous=job;++generation;controller?.abort();controller=null;uploading=false;job={...job,state:'cancelled'};render();
  if(previous?.id)try{await api('/api/ai-audit/media/'+encodeURIComponent(previous.id),{method:'DELETE'});}catch(error){toast(error.message);}
 });
 document.getElementById('contentMediaDownload')?.addEventListener('click',()=>{
  if(!job?.result)return;const text=job.result.text+(job.result.rawText?'\n\n--- Original recognition / 原始转写 ---\n'+job.result.rawText:'');const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
  a.href=url;a.download='ZANTHOS-extracted-text.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
 });
}
