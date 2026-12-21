/**
 * Purposeful view changes: keep the chrome fixed and animate only the content
 * that changed. The data update stays synchronous so controls never enter an
 * intermediate state; the new content then receives a short cancellable fade.
 */
const prefersReducedMotion=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;

export function transitionView(update,{direction='replace',document:doc=globalThis.document}={}){
  if(typeof update!=='function')throw TypeError('View update must be a function');
  const root=doc?.documentElement;
  update();
  if(!root||prefersReducedMotion())return null;
  const target=doc.querySelector?.('#view, #workspace');
  if(typeof target?.animate!=='function')return null;
  const motion=['forward','back','replace'].includes(direction)?direction:'replace';
  root.dataset.viewMotion=motion;
  // Top-level destinations dissolve in place. Horizontal movement is reserved
  // for drilling into and returning from a hierarchy, so motion carries meaning.
  const offset=motion==='forward'?'12px':motion==='back'?'-12px':'0';
  let animation;
  try{animation=target.animate([
    {opacity:.01,transform:`translate3d(${offset},0,0)`},
    {opacity:1,transform:'translate3d(0,0,0)'},
  ],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});}
  catch{delete root.dataset.viewMotion;return null;}
  Promise.resolve(animation.finished).catch(()=>{}).finally(()=>{
    if(root.dataset.viewMotion===motion)delete root.dataset.viewMotion;
  });
  return animation;
}
