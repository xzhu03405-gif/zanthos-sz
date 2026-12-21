import {chartPreview,openTrendChart,trendModel} from './trend-chart.js';
import {smoothPath} from './trend-smooth.js';
import {warmInteractiveTrend} from './trend-interactive.js';

const css=`[data-portal-original-trend] .creator-gridline,.trend-dialog[data-portal-original-trend] .creator-gridline{fill:none;stroke:var(--line,#ccd3dd);stroke-width:1}.portal-trend-playback{display:grid;gap:10px;margin:14px 0;padding:12px;border:1px solid var(--border);border-radius:12px}.portal-trend-playback-controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.portal-trend-playback-controls label{display:grid;gap:4px;flex:1 1 210px;min-width:0}.portal-trend-playback-controls input{width:100%;min-height:32px}.portal-trend-playback-controls select{min-height:40px}.portal-trend-playback output{display:block;min-height:3em;overflow-wrap:anywhere}.portal-trend-playback [data-pt-state]{min-width:48px;font-variant-numeric:tabular-nums}@media(max-width:500px){.portal-trend-playback-controls label{flex-basis:100%}}`;
const ensureAssets=doc=>{
 if(!doc?.head?.querySelector)return;
 if(!doc.querySelector('link[data-portal-original-trend]')){const link=doc.createElement('link');link.rel='stylesheet';link.href='/trend-charts.css';link.dataset.portalOriginalTrend='';doc.head.append(link);}
 if(!doc.querySelector('style[data-portal-trend-adapter]')){const style=doc.createElement('style');style.dataset.portalTrendAdapter='';style.textContent=css;doc.head.append(style);}
};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const project=(series,unit,qualityLabel)=>{
 const points=series.points.map(point=>{const qualifier=point.reason!=='exact'?qualityLabel?.(point):'',baseUnit=point.unit||unit;return{...point,precision:point.precision||point.quality?.precision,unit:[baseUnit,qualifier].filter(Boolean).join(' · ')}});
 const byTime=new Map(points.map(point=>[point.ts,point]));
 return{...series,points,segments:(series.segments||[]).map(segment=>segment.map(point=>byTime.get(point.ts)).filter(Boolean))};
};
const segmentedPreview=(html,trend)=>{
 const model=trendModel(trend.points),lines=trend.segments.filter(segment=>segment.length>1).map(segment=>`<path data-trend-segment d="${smoothPath(segment,p=>model.x(p.ts),p=>model.y(p.value))}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
 return html.replace(/<path data-trend-line[^>]*\/>/,lines);
};
const waitForChart=async(dialog,echarts)=>{for(let count=0;count<30&&dialog.isConnected;count++){const chart=echarts.getInstanceByDom(dialog.querySelector('[data-expanded-plot]'));if(chart)return chart;await new Promise(resolve=>requestAnimationFrame(resolve));}return null;};
const configureSegments=(chart,trend,formatPoint)=>{
 const lineSeries=trend.segments.filter(segment=>segment.length>1).map((segment,index)=>({id:'portal-segment-'+index,type:'line',symbol:'none',silent:true,connectNulls:false,smooth:0.5,data:segment.map(point=>[point.ts,point.value])}));
 chart.setOption({tooltip:{trigger:'item',confine:true,formatter:value=>{const row=Array.isArray(value)?value[0]:value,point=row?.seriesId==='samples'?trend.points[row.dataIndex]:null;return point?esc(formatPoint(point)):'';}},series:[...lineSeries,{id:'samples',type:'scatter',symbol:'circle',symbolSize:7,data:trend.points.map(point=>[point.ts,point.value])}]},{replaceMerge:['series']});
};

export function portalTrendPreview(series,label,{document:doc=globalThis.document,unit='',emptyText='',qualityLabel,attributes='data-portal-original-trend'}={}){
 ensureAssets(doc);const trend=project(series,unit,qualityLabel);
 return segmentedPreview(chartPreview(trend.points,label,attributes,{unit,emptyText}),trend);
}

export function openPortalTrend({document:doc=globalThis.document,series,label,axisLabel=label,unit='',note='',trigger,copy,formatPoint,qualityLabel}){
 ensureAssets(doc);const trend=project(series,unit,qualityLabel);
 openTrendChart(trend.points,label,{unit,note,trigger,axisLabel});
 const dialog=doc.getElementById('trendChartDialog');if(!dialog)return()=>{};
 dialog.dataset.portalOriginalTrend='';
 const body=dialog.querySelector('.trend-dialog-body'),section=doc.createElement('section');section.className='portal-trend-playback';section.dataset.portalTrendPlayback='';
 section.innerHTML=`<p class="hint">${esc(copy.playbackNote)}</p><div class="portal-trend-playback-controls"><button type="button" class="mini-btn" data-pt-prev>${esc(copy.previous)}</button><button type="button" class="mini-btn" data-pt-play>${esc(copy.play)}</button><button type="button" class="mini-btn" data-pt-next>${esc(copy.next)}</button><label><span>${esc(copy.seek)}</span><input type="range" data-pt-seek min="0" max="${Math.max(0,series.observations.length-1)}" value="0" step="1"></label><span data-pt-state></span><select data-pt-speed aria-label="${esc(copy.speed)}"><option value="1600">0.5×</option><option value="800" selected>1×</option><option value="400">2×</option></select></div><output data-pt-readout aria-live="polite"></output>`;
 body.insertBefore(section,body.querySelector('details'));
 const observations=series.observations;let index=0,playing=false,timer=null,closed=false,delay=800,instance;
 const stop=()=>{clearTimeout(timer);timer=null;playing=false;section.querySelector('[data-pt-play]').textContent=copy.play;};
 const select=value=>{
  index=Math.max(0,Math.min(observations.length-1,Number(value)||0));const point=observations[index];
  section.querySelector('[data-pt-seek]').value=String(index);section.querySelector('[data-pt-state]').textContent=observations.length?`${index+1} / ${observations.length}`:'0 / 0';
  section.querySelector('[data-pt-readout]').textContent=point?formatPoint(point):copy.empty;
  section.querySelector('[data-pt-prev]').disabled=!observations.length||index===0;section.querySelector('[data-pt-next]').disabled=!observations.length||index===observations.length-1;section.querySelector('[data-pt-play]').disabled=observations.length<2;
  const sampleIndex=point?.usable?series.points.indexOf(point):-1;if(instance){if(sampleIndex>=0)instance.dispatchAction({type:'showTip',seriesId:'samples',dataIndex:sampleIndex});else instance.dispatchAction({type:'hideTip'});}
 };
 const advance=()=>{if(!playing||closed)return;if(index>=observations.length-1){stop();return;}select(index+1);if(index>=observations.length-1)stop();else timer=setTimeout(advance,delay);};
 section.querySelector('[data-pt-prev]').onclick=()=>{stop();select(index-1);};section.querySelector('[data-pt-next]').onclick=()=>{stop();select(index+1);};
 section.querySelector('[data-pt-play]').onclick=()=>{if(playing){stop();return;}if(observations.length<2)return;if(index>=observations.length-1)select(0);playing=true;section.querySelector('[data-pt-play]').textContent=copy.pause;timer=setTimeout(advance,delay);};
 section.querySelector('[data-pt-seek]').oninput=event=>{stop();select(event.target.value);};section.querySelector('[data-pt-speed]').onchange=event=>{delay=[400,800,1600].includes(Number(event.target.value))?Number(event.target.value):800;if(playing){clearTimeout(timer);timer=setTimeout(advance,delay);}};
 dialog.addEventListener('close',()=>{closed=true;stop();},{once:true});select(0);
 void warmInteractiveTrend().then(async echarts=>{instance=await waitForChart(dialog,echarts);if(closed||!instance)return;configureSegments(instance,trend,formatPoint);select(index);}).catch(()=>{});
 return()=>{if(dialog.open)dialog.close();};
}
