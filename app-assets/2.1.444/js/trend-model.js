// Pure shared coordinates; this module installs no page observers.
export {smoothPath} from './trend-smooth.js';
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
