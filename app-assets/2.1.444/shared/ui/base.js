/** Shared presentation helpers. No account state, API access or edition policy. */
export const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

const numeric=value=>value===null||value===undefined||typeof value==='boolean'||(typeof value==='string'&&!value.trim())?null:Number.isFinite(Number(value))?Number(value):null;
export function formatCount(value,locale='zh-CN'){
  const number=numeric(value);
  return number===null?'—':new Intl.NumberFormat(locale).format(number);
}
export function formatBytes(value){
  const number=numeric(value);
  if(number===null||number<0)return '—';
  if(number<1024)return `${number} B`;
  if(number<1048576)return `${(number/1024).toFixed(1)} KB`;
  if(number<1073741824)return `${(number/1048576).toFixed(1)} MB`;
  return `${(number/1073741824).toFixed(2)} GB`;
}
export function formatTime(value,locale='zh-CN'){
  if(value===null||value===undefined||value==='')return '—';
  const date=new Date(value);
  return Number.isFinite(date.getTime())?date.toLocaleString(locale,{hour12:false}):'—';
}
export function readDesignPalette(element=document.documentElement){
  const style=getComputedStyle(element),read=name=>style.getPropertyValue(name).trim();
  return {
    brand:read('--z-brand'),brandStrong:read('--z-brand-strong'),
    positive:read('--z-positive'),warning:read('--z-warning'),negative:read('--z-negative'),
    text:read('--z-text'),muted:read('--z-text-2'),line:read('--z-line'),
    surface:read('--z-surface-1'),surfaceRaised:read('--z-surface-3'),
  };
}
