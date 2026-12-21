import {esc} from './util.js';

const entryOf=(boot,key)=>boot?.availability?.[key]||null;

export function availabilityState(boot,key){
  const entry=entryOf(boot,key),state=entry?.status||entry?.state;
  if(typeof state==='string'&&state)return state;
  // Older bootstraps predate the explicit availability map. Keep their
  // established rendering; current customer contracts always include the map.
  return boot?.availability?'unknown':'available';
}

export const availabilityAvailable=(boot,key)=>availabilityState(boot,key)==='available';

export function availabilityReason(boot,key){
  const entry=entryOf(boot,key),value=entry?.unavailableReason??entry?.reason;
  return typeof value==='string'&&value.trim()?value.trim():'';
}

export function availabilityText(boot,key,label,{permission=false}={}){
  if(availabilityAvailable(boot,key))return '';
  const reason=availabilityReason(boot,key),parts=[`${label}尚未读取`];
  if(reason)parts.push(reason);
  if(permission&&!parts.some(part=>part.includes('需管理员权限')))parts.push('需管理员权限');
  return parts.join(' · ');
}

export function availabilityNotice(boot,key,label,options={}){
  if(availabilityAvailable(boot,key))return '';
  const state=availabilityState(boot,key),text=availabilityText(boot,key,label,options);
  return `<div class="desc availability-notice" role="status" data-availability-key="${esc(key)}" data-availability-state="${esc(state)}" data-availability-read="false">${esc(text)}</div>`;
}

export function availabilityInline(boot,key,label,options={}){
  const state=availabilityState(boot,key),text=availabilityText(boot,key,label,options);
  return `<span data-availability-key="${esc(key)}" data-availability-state="${esc(state)}" data-availability-read="false">${esc(text)}</span>`;
}
