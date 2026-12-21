import {t,getLanguage} from './ui-preferences.js';
import {esc} from './util.js';
import {attachInteractiveTrend} from './trend-interactive.js';
import {smoothPath} from './trend-smooth.js';

const timestamp=ts=>new Date(ts).toLocaleString(getLanguage()==='en'?'en-GB':'zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
const sampleTime=ts=>new Date(ts).toLocaleString(getLanguage()==='en'?'en-GB':'zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
const numeric=v=>Number(v).toLocaleString(getLanguage()==='en'?'en-GB':'zh-CN',{maximumFractionDigits:4});
const valueText=p=>(p.precision==='lower-bound'?'≥ ':['approximate','rounded'].includes(p.precision)?t('约 '):'')+numeric(p.value)+(p.unit?(getLanguage()==='en'?' ':'')+t(p.unit):'');

export function trendModel(points,{width=440,height=240}={}){
  const byTime=new Map();
  for(const p of points||[])if(Number.isFinite(p.ts)&&Number.isFinite(p.value))byTime.set(p.ts,{...p});
  const samples=[...byTime.values()].sort((a,b)=>a.ts-b.ts);
  const left=82,right=width-24,top=34,bottom=height-60;
  if(!samples.length)return {samples};
  const min=Math.min(...samples.map(p=>p.value)),max=Math.max(...samples.map(p=>p.value));
  const range=max-min,padding=range?range*.08:Math.max(Math.abs(min)*.01,1);
  const raw=(range+padding*2)/4,power=10**Math.floor(Math.log10(raw));
  let step=[1,2,5,10].find(n=>n*power>=raw)*power;
  if(samples.every(p=>Number.isInteger(p.value)&&p.unit!=='%'))step=Math.max(1,step);
  const low=Math.max(min>=0?0:-Infinity,Math.floor((min-padding)/step)*step),high=Math.ceil((max+padding)/step)*step;
  const start=samples[0].ts,end=samples.at(-1).ts;
  const x=ts=>start===end?(left+right)/2:left+(ts-start)/(end-start)*(right-left);
  const y=value=>bottom-(value-low)/(high-low)*(bottom-top);
  const yTicks=Array.from({length:Math.round((high-low)/step)+1},(_,i)=>Number((low+i*step).toPrecision(12)));
  const times=start===end?[start]:width<400?[start,end]:[start,start+(end-start)/2,end];
  return {samples,width,height,left,right,top,bottom,start,end,low,high,yTicks,times,x,y};
}

export function chartSvg(points,label,options={}){
  const m=trendModel(points,options);
  if(!m.samples.length)return '<div class="creator-plot-empty">'+esc(t(options.emptyText||'等待首次数据同步'))+'</div>';
  label=t(label);
  const unit=t(options.unit||m.samples.at(-1).unit||''),size=options.expanded?14:12;
  const axis=label+(unit?(getLanguage()==='en'?' ('+unit+')':'（'+unit+'）'):'');
  const description=getLanguage()==='en'?`${label} trend. X-axis: time. Y-axis: ${axis}. Samples: ${m.samples.length}.`:`${label}趋势，X轴时间，Y轴${label}${unit}，${m.samples.length}个采样点`;
  const dots=m.samples.filter((p,i)=>i===m.samples.length-1||i%Math.max(1,Math.ceil(m.samples.length/60))===0);
  // 图块预览要求每个采样点都能悬停读数：原生 title 既不可控，也盖不到被抽稀掉的点。
  const hoverLayer=options.hoverDots
    ? m.samples.map(p=>`<circle class="trend-hit" cx="${m.x(p.ts).toFixed(2)}" cy="${m.y(p.value).toFixed(2)}" r="${options.expanded?8:11}" fill="transparent" data-hover-text="${esc(sampleTime(p.ts)+' · '+valueText(p))}"></circle>`).join('')
      +'<circle class="trend-cursor" r="4" fill="currentColor" hidden></circle>'
    : '';
  return `<svg class="creator-plot trend-plot" viewBox="0 0 ${m.width} ${m.height}" role="img" aria-label="${esc(description)}">
    <text class="trend-axis-title" x="${m.left}" y="18" font-size="${size}">${esc(t('数据'))} · ${esc(axis)}</text>
    ${m.yTicks.map(v=>`<path d="M${m.left} ${m.y(v)}H${m.right}" class="creator-gridline"/><text class="trend-tick" x="${m.left-10}" y="${m.y(v)}" text-anchor="end" dominant-baseline="middle" font-size="${size}">${numeric(v)}</text>`).join('')}
    <path d="M${m.left} ${m.top}V${m.bottom}H${m.right}" class="trend-axis-line"/>
    ${m.times.map((t,i)=>`<path d="M${m.x(t)} ${m.bottom}v5" class="trend-axis-line"/><text class="trend-tick" x="${m.x(t)}" y="${m.bottom+23}" text-anchor="${m.times.length===1?'middle':i===0?'start':i===m.times.length-1?'end':'middle'}" font-size="${size-1}">${esc(timestamp(t))}</text>`).join('')}
    <text class="trend-axis-title" x="${(m.left+m.right)/2}" y="${m.height-8}" text-anchor="middle" font-size="${size}">时间</text>
    ${m.samples.length>1?`<path data-trend-line d="${smoothPath(m.samples,p=>m.x(p.ts),p=>m.y(p.value))}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`:''}
    ${dots.map(p=>`<circle cx="${m.x(p.ts)}" cy="${m.y(p.value)}" r="${options.expanded?4:3}" fill="currentColor" data-ts="${p.ts}" data-value="${p.value}" ${options.expanded?'tabindex="0"':''}>${options.hoverDots?'':`<title>${esc(sampleTime(p.ts))} · ${esc(valueText(p))}</title>`}</circle>`).join('')}
    ${hoverLayer}
  </svg>${m.samples.length===1?'<p class="trend-single">已保存首个数据点，后续采集后展示变化</p>':''}`;
}

export function chartPreview(points,label,attributes='',options={}){
  if(!trendModel(points).samples.length)return chartSvg([],label,options);
  return `<button type="button" class="trend-preview" ${attributes} aria-label="放大${esc(label)}走势图">${chartSvg(points,label,options)}<span class="trend-expand">点击放大 ↗</span></button>`;
}

/** 作品图块用的迷你走势：每个采样点都可悬停，读数写进图块内的 <output>。 */
export function videoTilePlot(points,label,attributes='',options={}){
  if(!trendModel(points).samples.length)return chartSvg([],label,options);
  return `<button type="button" class="trend-preview video-tile-plot" ${attributes} aria-label="${esc(t('悬停查看该指标的时间与数值读数'))}">${chartSvg(points,label,{...options,hoverDots:true})}<output class="trend-readout" hidden></output></button>`;
}

export function openTrendChart(points,label,{unit='',note='',trigger,axisLabel=label,accountName,platformLabel}={}){
  document.getElementById('trendChartDialog')?.close();
  unit=t(unit);axisLabel=t(axisLabel);
  const axis=axisLabel+(unit?(getLanguage()==='en'?' ('+unit+')':'（'+unit+'）'):'');
  const heading=accountName===undefined?esc(t(label)):`${platformLabel?esc(t(platformLabel))+' · ':''}<span translate="no">${esc(accountName)}</span> · ${esc(t(label))}`;
  const samples=trendModel(points).samples,dialog=document.createElement('dialog');
  dialog.id='trendChartDialog';dialog.className='trend-dialog';dialog.setAttribute('aria-labelledby','trendChartTitle');
  dialog.innerHTML=`<header class="trend-dialog-head"><div><p class="hint">运营数据 · 时间走势</p><h2 id="trendChartTitle">${heading}</h2></div><button type="button" class="btn" data-close-trend autofocus aria-label="关闭走势图">关闭</button></header><div class="trend-dialog-body"><div data-expanded-plot></div><p class="hint">横轴：采集时间　纵轴：${esc(axis)}。悬停或聚焦采样点可查看读数。</p>${note?'<p class="hint">'+esc(note)+'</p>':''}<details><summary>查看采样数据（${samples.length}条）</summary><div class="ops-table-wrap"><table class="ops-table"><thead><tr><th>采集时间</th><th>${esc(axisLabel)}</th></tr></thead><tbody>${samples.slice().reverse().map(p=>`<tr><td>${esc(sampleTime(p.ts))}</td><td>${esc(valueText(p))}</td></tr>`).join('')}</tbody></table></div></details></div>`;
  document.body.append(dialog);
  const interactive=attachInteractiveTrend(dialog,samples,axisLabel,{unit,formatValue:valueText,autoStart:true});
  const render=()=>{if(interactive())return;const width=Math.max(240,Math.min(1040,dialog.clientWidth-40)),height=Math.max(220,Math.min(500,innerHeight*.55));dialog.querySelector('[data-expanded-plot]').innerHTML=chartSvg(samples,axisLabel,{unit,width,height,expanded:true});};
  dialog.querySelector('[data-close-trend]').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
  dialog.addEventListener('close',()=>{window.removeEventListener('resize',render);dialog.remove();if(trigger?.isConnected)trigger.focus();},{once:true});
  dialog.showModal();render();window.addEventListener('resize',render);
}
