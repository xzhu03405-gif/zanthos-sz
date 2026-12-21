import {htmlLanguage} from './locales/translate.js';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let library;
export const monitoringAxisTime=(timestamp,from,to,language)=>new Date(timestamp).toLocaleString(htmlLanguage(language),{...(to-from>=86400000?{month:'2-digit',day:'2-digit'}:{}),hour:'2-digit',minute:'2-digit',...(to-from<3600000?{second:'2-digit'}:{}),hour12:false});
export function monitoringChartOption(series,label,{ink='#edf2fa',language='zh',formatPoint=point=>String(point.value)}={}){
 const lineSeries=series.segments.filter(segment=>segment.length>1).map((segment,index)=>({id:'segment-'+index,type:'line',name:label,showSymbol:false,silent:true,connectNulls:false,lineStyle:{width:2},data:segment.map(point=>[point.ts,point.value])}));
 return {animation:false,aria:{enabled:true},textStyle:{color:ink},grid:{left:65,right:24,top:35,bottom:90},
  tooltip:{trigger:'item',confine:true,formatter:item=>item.seriesId==='samples'&&series.points[item.dataIndex]?(escape(formatPoint(series.points[item.dataIndex]))+(series.points[item.dataIndex].estimated?'（估算值·采集断档插值）':'')):''},
  xAxis:{type:'time',axisLabel:{color:ink,hideOverlap:true,formatter:value=>monitoringAxisTime(value,series.points[0]?.ts||0,series.points.at(-1)?.ts||0,language)},axisLine:{lineStyle:{color:ink}}},
  yAxis:{type:'value',scale:true,name:label,nameTextStyle:{color:ink},axisLabel:{color:ink},splitLine:{lineStyle:{opacity:.2}}},
  dataZoom:[{type:'inside',filterMode:'none'},{type:'slider',height:24,bottom:15,textStyle:{color:ink},filterMode:'none'}],
  series:[...lineSeries,{id:'samples',type:'scatter',name:label,symbolSize:8,data:series.points.map(point=>({value:[point.ts,point.value],itemStyle:{opacity:point.estimated?0:point.quality.stale ? 0.5 : 1},symbol:point.quality.precision==='exact'&&!point.quality.stale?'circle':'emptyCircle'})),
   markLine:{symbol:'none',silent:true,label:{show:false},lineStyle:{type:'dashed',color:'#bb9544'},data:series.gaps.filter(gap=>Number.isFinite(gap.ts)).map(gap=>({xAxis:gap.ts}))}},
   {id:'cursor',type:'scatter',name:label,symbolSize:14,silent:true,itemStyle:{color:'#fbbe5c'},data:[]}],
 };
}

/** Enlarged historical inspection. Playback selects recorded observations only. */
export function openMonitoringChart({document:doc=globalThis.document,series,label,metricLabel=label,language='zh',formatPoint,trigger,copy,readAt}){
 const dialog=doc.createElement('dialog'),win=doc.defaultView||globalThis;
 dialog.className='pm-expanded';dialog.setAttribute('translate','no');dialog.setAttribute('aria-label',label);
 dialog.innerHTML=`<style>.pm-expanded{width:min(1080px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);box-sizing:border-box;padding:18px;border:1px solid var(--line,#3b4963);border-radius:16px;background:var(--card,#122037);color:var(--text,#edf2fa);overflow:auto}.pm-expanded::backdrop{background:#060b13bd}.pm-expanded h2{margin:0;font-size:21px;overflow-wrap:anywhere}.pm-expanded header{display:flex;align-items:start;justify-content:space-between;gap:12px}.pm-expanded p,.pm-expanded output{overflow-wrap:anywhere}.pm-expanded .pm-expanded-plot{height:clamp(250px,50vh,480px);width:100%;min-width:0}.pm-expanded-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.pm-expanded-controls label{display:grid;gap:4px;flex:1 1 200px;min-width:0}.pm-expanded-controls input{width:100%;min-width:0;min-height:32px}.pm-expanded select{padding:8px;background:var(--card,#122037);color:inherit;border:1px solid var(--line,#3b4963);border-radius:8px}.pm-expanded button{padding:9px 12px;border:1px solid var(--line,#3b4963);border-radius:8px;background:var(--card-2,#21334d);color:inherit;min-height:40px;cursor:pointer}.pm-expanded button:disabled{opacity:.4;cursor:default}.pm-expanded output{display:block;min-height:3em;font-size:13px;line-height:1.6}.pm-expanded .pm-hint{font-size:13px;line-height:1.6;color:var(--muted,#bac6d8)}.pm-expanded [data-pm-play-state]{min-width:45px;font-variant-numeric:tabular-nums}@media(max-width:500px){.pm-expanded{padding:12px}.pm-expanded h2{font-size:18px}.pm-expanded-controls label{flex-basis:100%}}</style><header><h2>${escape(label)}</h2><button type="button" data-pm-close autofocus>${escape(copy.close)}</button></header><p class="pm-hint">${escape(copy.playbackNote)}</p><p class="pm-hint">${escape(readAt)} · ${escape(series.expectedIntervalMs?copy.gaps:copy.intervalUnknown)}</p><div class="pm-expanded-plot" data-pm-expanded-plot></div><p class="pm-hint" data-pm-zoom-note>${escape(copy.loading)}</p><div class="pm-expanded-controls"><button type="button" data-pm-prev>${escape(copy.previous)}</button><button type="button" data-pm-play>${escape(copy.play)}</button><button type="button" data-pm-next>${escape(copy.next)}</button><label><span>${escape(copy.seek)}</span><input type="range" data-pm-seek min="0" max="${Math.max(0,series.observations.length-1)}" value="0" step="1"></label><span data-pm-play-state></span><select data-pm-speed aria-label="${escape(copy.speed)}"><option value="1600">0.5×</option><option value="800" selected>1×</option><option value="400">2×</option></select></div><output data-pm-play-readout aria-live="polite"></output>`;
 doc.body.append(dialog);
 let chart,closed=false,playing=false,playTimer=null,index=0,delay=800;
 const observations=series.observations;
 const stopPlayback=()=>{clearTimeout(playTimer);playTimer=null;playing=false;dialog.querySelector('[data-pm-play]').textContent=copy.play;};
 const select=value=>{
  index=Math.max(0,Math.min(observations.length-1,Number(value)||0));const point=observations[index];
  dialog.querySelector('[data-pm-seek]').value=String(index);dialog.querySelector('[data-pm-play-state]').textContent=observations.length?`${index+1} / ${observations.length}`:'0 / 0';
  dialog.querySelector('[data-pm-play-readout]').textContent=point?formatPoint(point):copy.empty;
  dialog.querySelector('[data-pm-prev]').disabled=!observations.length||index===0;dialog.querySelector('[data-pm-next]').disabled=!observations.length||index===observations.length-1;
  dialog.querySelector('[data-pm-play]').disabled=observations.length<2;
  if(chart){chart.setOption({series:[{id:'cursor',data:point?.usable?[[point.ts,point.value]]:[]}]});chart.dispatchAction({type:'hideTip'});}
 };
 const advance=()=>{if(!playing||closed)return;if(index>=observations.length-1){stopPlayback();return;}select(index+1);if(index>=observations.length-1)stopPlayback();else playTimer=setTimeout(advance,delay);};
 const toggle=()=>{if(playing){stopPlayback();return;}if(observations.length<2)return;if(index>=observations.length-1)select(0);playing=true;dialog.querySelector('[data-pm-play]').textContent=copy.pause;playTimer=setTimeout(advance,delay);};
 dialog.querySelector('[data-pm-close]').onclick=()=>dialog.close();
 dialog.querySelector('[data-pm-prev]').onclick=()=>{stopPlayback();select(index-1);};dialog.querySelector('[data-pm-next]').onclick=()=>{stopPlayback();select(index+1);};
 dialog.querySelector('[data-pm-play]').onclick=toggle;dialog.querySelector('[data-pm-seek]').oninput=event=>{stopPlayback();select(event.target.value);};
 dialog.querySelector('[data-pm-speed]').onchange=event=>{delay=[400,800,1600].includes(Number(event.target.value))?Number(event.target.value):800;if(playing){clearTimeout(playTimer);playTimer=setTimeout(advance,delay);}};
 const resize=()=>chart?.resize(),visibility=()=>{if(doc.visibilityState==='hidden')stopPlayback();};
 win.addEventListener('resize',resize);doc.addEventListener('visibilitychange',visibility);
 dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();});
 dialog.addEventListener('close',()=>{closed=true;stopPlayback();chart?.dispose();win.removeEventListener('resize',resize);doc.removeEventListener('visibilitychange',visibility);dialog.remove();if(trigger?.isConnected)trigger.focus();},{once:true});
 dialog.showModal();select(0);
 void(library||=import('../vendor/echarts.js')).then(echarts=>{
  if(closed)return;const host=dialog.querySelector('[data-pm-expanded-plot]');chart=echarts.init(host,null,{renderer:'svg'});
  chart.setOption(monitoringChartOption(series,metricLabel,{language,ink:win.getComputedStyle(dialog).color,formatPoint}));
  chart.on('click',params=>{if(params.seriesId==='samples'){const point=series.points[params.dataIndex],found=observations.indexOf(point);if(found>=0){stopPlayback();select(found);}}});
  dialog.querySelector('[data-pm-zoom-note]').textContent=copy.zoom;host.dataset.ready='true';select(index);
 }).catch(()=>{if(!closed)dialog.querySelector('[data-pm-zoom-note]').textContent=copy.loadFailed;});
 return()=>{if(!closed)dialog.close();};
}
