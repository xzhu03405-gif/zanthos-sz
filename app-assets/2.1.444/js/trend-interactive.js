import {t,getLanguage} from './ui-preferences.js';
import {esc} from './util.js';
let echartsModule;
export function warmInteractiveTrend(){return echartsModule||=import('../vendor/echarts.js');}
export function attachInteractiveTrend(dialog,samples,label,{unit='',formatValue,autoStart=false}={}){
 const host=dialog.querySelector('[data-expanded-plot]'),button=document.createElement('button');
 button.className='mini-btn';button.type='button';button.dataset.interactiveTrend='';button.textContent=t('交互缩放');
 dialog.querySelector('.trend-dialog-body').prepend(button);
 let chart,closed=false;
 const activate=async()=>{
  if(chart||closed)return;
  button.disabled=true;button.textContent=t('正在加载图表…');
  try{
   const echarts=await warmInteractiveTrend();if(closed)return;
   host.replaceChildren();host.style.height=Math.max(240,Math.min(500,innerHeight*.5))+'px';
   chart=echarts.init(host,null,{renderer:'svg'});
   const ink=getComputedStyle(dialog).color;
   chart.setOption({animation:false,aria:{enabled:true},textStyle:{color:ink},
    grid:{left:70,right:24,top:35,bottom:85},
    tooltip:{trigger:'axis',confine:true,formatter:rows=>rows.map(row=>{
     const p=samples[row.dataIndex];return esc(new Date(p.ts).toLocaleString(getLanguage()==='en'?'en-GB':'zh-CN'))+'<br>'+esc(label)+': '+esc(formatValue(p));}).join('<br>')},
    xAxis:{type:'time',axisLabel:{color:ink,hideOverlap:true},axisLine:{lineStyle:{color:ink}}},
    yAxis:{type:'value',scale:true,name:label+(unit?' ('+unit+')':''),nameTextStyle:{color:ink},axisLabel:{color:ink},splitLine:{lineStyle:{opacity:.2}}},
    dataZoom:[{type:'inside',filterMode:'none'},{type:'slider',height:24,bottom:15,textStyle:{color:ink},filterMode:'none'}],
    series:[{type:'line',name:label,symbol:'circle',symbolSize:7,showSymbol:samples.length<200,connectNulls:false,data:samples.map(p=>[p.ts,p.value])}],
   });button.textContent=t('拖动底部滑块缩放时间范围');button.dataset.active='true';
  }catch{button.disabled=false;button.textContent=t('图表加载失败，保留原始数据');}
 };
 button.onclick=activate;
 const observer=new ResizeObserver(()=>chart?.resize());observer.observe(dialog);
 dialog.addEventListener('close',()=>{closed=true;observer.disconnect();chart?.dispose();},{once:true});
 if(autoStart)queueMicrotask(activate);
 return ()=>!!chart;
}
