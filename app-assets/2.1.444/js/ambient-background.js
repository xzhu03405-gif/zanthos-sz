/** Colored blooms advance from behind the screen, diffuse into each other and vanish. */
function start(){
 if(document.querySelector('.ambient-background'))return;
 const layer=document.createElement('div');layer.className='ambient-background';layer.setAttribute('aria-hidden','true');layer.inert=true;
 const canvas=document.createElement('canvas');canvas.className='ambient-bloom';const glass=document.createElement('div');glass.className='ambient-glass';layer.append(canvas,glass);document.body.prepend(layer);
 const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return;
 const colors=[[69,110,255],[179,67,242],[23,203,189],[243,65,137],[38,156,252],[244,131,61]];
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');let width=innerWidth,height=innerHeight,raf=0,last=0,time=0,next=.18;const blooms=[];
 const random=(min,max)=>min+Math.random()*(max-min),clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const rgba=(color,alpha)=>`rgba(${color.map(Math.round).join(',')},${alpha})`;
 function emit(age=0,near=null){
  const size=Math.min(width,height),upper=Math.random()<.25;
  let x=random(.12,.88),y=upper?random(.025,.18):random(.22,.88),color=Math.floor(Math.random()*colors.length);
  if(near){const angle=random(0,Math.PI*2),distance=random(.065,.105)*size;x=clamp(near.x+Math.cos(angle)*distance/width,.08,.92);y=clamp(near.y+Math.sin(angle)*distance/height,.04,.92);if(color===near.color)color=(color+1)%colors.length;}
  blooms.push({born:time-age,x,y,color,base:random(.07,.105),life:random(3.4,4.4),phase:random(0,Math.PI*2)});
 }
 function project(bloom){
  const t=clamp((time-bloom.born)/bloom.life,0,1),depth=.14+3.25*t*t;
  // Expansion is the main movement; mild perspective drift adds forward depth.
  const perspective=1+.11*t*t,base=bloom.base*Math.min(width,height);
  return {x:width*(.5+(bloom.x-.5)*perspective),y:height*(.5+(bloom.y-.5)*perspective),r:base*depth,
   alpha:Math.min(1,t/.14)*Math.pow(Math.max(0,1-t),.7)*Math.min(1,(1-t)/.22),color:colors[bloom.color],phase:bloom.phase};
 }
 function cloud(x,y,r,color,alpha){
  if(r<1||alpha<=0)return;
  const gradient=ctx.createRadialGradient(x-r*.14,y-r*.12,0,x,y,r);
  gradient.addColorStop(0,rgba(color,alpha*.85));gradient.addColorStop(.36,rgba(color,alpha*.68));gradient.addColorStop(.68,rgba(color,alpha*.32));gradient.addColorStop(1,rgba(color,0));
  ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
 }
 function stain(a,b){
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=a.r+b.r||d<1||Math.min(a.alpha,b.alpha)<.05)return;
  const penetration=clamp((a.r+b.r-d)/Math.min(a.r,b.r),0,1),nx=dx/d,ny=dy/d;
  const contact=a.r/(a.r+b.r),x=a.x+dx*contact,y=a.y+dy*contact;
  const radius=Math.min(a.r,b.r)*(.45+.35*penetration),wobble=Math.sin(time*1.3+a.phase+b.phase)*radius*.3;
  const mixed=a.color.map((c,i)=>c*.5+b.color[i]*.5),alpha=Math.min(a.alpha,b.alpha)*penetration;
  ctx.save();ctx.beginPath();ctx.arc(a.x,a.y,a.r,0,Math.PI*2);ctx.clip();ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.clip();
  ctx.globalCompositeOperation='source-over';
  cloud(x,y,radius*1.4,mixed,alpha*.6);
  // Two soft lobes carry each neighbor's pigment across the meeting region.
  cloud(x-nx*radius*.25-ny*wobble,y-ny*radius*.25+nx*wobble,radius,b.color,alpha*.5);
  cloud(x+nx*radius*.25+ny*wobble,y+ny*radius*.25-nx*wobble,radius,a.color,alpha*.5);
  ctx.restore();
 }
 function paint(){
  ctx.clearRect(0,0,width,height);ctx.globalCompositeOperation='screen';const projected=blooms.map(project);
  // Farther, smaller blooms are behind the nearer ones.
  projected.sort((a,b)=>a.r-b.r);
  for(const bloom of projected)cloud(bloom.x,bloom.y,bloom.r,bloom.color,bloom.alpha);
  for(let i=0;i<projected.length;i++)for(let j=i+1;j<projected.length;j++)stain(projected[i],projected[j]);
 }
 function resize(){width=innerWidth;height=innerHeight;const scale=Math.min(1,1000/width,750/height);canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);ctx.setTransform(scale,0,0,scale,0,0);paint();}
 function tick(now){raf=0;if(document.hidden||reduce.matches||document.querySelector('#launchIntro[open]'))return;
  if(!last){last=now;raf=requestAnimationFrame(tick);return;}const elapsed=(now-last)/1000;
  if(elapsed<1/30){raf=requestAnimationFrame(tick);return;}last=now;time+=Math.min(.06,elapsed);
  for(let i=blooms.length-1;i>=0;i--)if(time-blooms[i].born>=blooms[i].life)blooms.splice(i,1);
  if(time>=next){if(blooms.length<16){const near=Math.random()<.6?blooms.find(b=>time-b.born<b.life*.6):null;emit(0,near);}next=time+random(.22,.36);}
  paint();raf=requestAnimationFrame(tick);
 }
 function sync(){cancelAnimationFrame(raf);raf=0;last=0;const paused=document.hidden||reduce.matches||!!document.querySelector('#launchIntro[open]');document.documentElement.classList.toggle('ambient-paused',paused);if(!paused)raf=requestAnimationFrame(tick);}
 addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',sync);reduce.addEventListener('change',sync);
 addEventListener('pagehide',()=>{cancelAnimationFrame(raf);raf=0;});addEventListener('pageshow',sync);
 document.addEventListener('zhishen:launch-started',sync);document.addEventListener('zhishen:launch-finished',sync);
 for(let i=0;i<8;i++)emit(.25+i*.3,i%3===1?blooms[i-1]:null);resize();sync();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
