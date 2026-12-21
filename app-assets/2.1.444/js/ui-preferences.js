// UI preferences belong to this client. User content is explicitly marked translate="no".
const languageKey='zanthos-language',themeKey='zanthos-theme';
export const isNativeClient=typeof navigator!=='undefined'&&/\bZhishenAndroid\/2\./.test(navigator.userAgent);
export const isMobileClient=isNativeClient||(typeof navigator!=='undefined'&&/Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
const read=(key,fallback)=>{try{return localStorage.getItem(key)||fallback;}catch{return fallback;}};
import {en,htmlLanguage,languageLabels,localizedText,normalizeLanguage,supportedLanguages} from './locales/translate.js';
import {plainLanguageExactText,plainLanguageText} from './plain-language.js';
export {en,supportedLanguages};
const browserLanguage=typeof navigator==='undefined'?'zh':navigator.language;
const canonicalLanguage=read(languageKey,''),legacyLanguage=read('zanthos-portal-language','')||read('zanthos-login-language','');
let language=normalizeLanguage(canonicalLanguage||legacyLanguage||browserLanguage);
if(!canonicalLanguage&&legacyLanguage)try{localStorage.setItem(languageKey,language);}catch{}
export const getLanguage=()=>language;
export const getClientTheme=()=>read(themeKey,'');
export function t(text){return plainLanguageText(localizedText(text,language),language);}
const translate=t;
const translateDom=text=>plainLanguageExactText(localizedText(text,language),language);
let observer;const originals=new WeakMap(),attrOriginals=new WeakMap();
const excluded='script,style,textarea,pre,code,.code,[translate="no"]';
function enhanceControlLabels(root){
 const scope=root?.nodeType===1?root:document;
 const labels=scope.matches?.('label')?[scope]:[...(scope.querySelectorAll?.('label')||[])];
 for(const label of labels){
  if(label.htmlFor||label.querySelector('input,select,textarea,button'))continue;
  const control=label.nextElementSibling;
  if(control?.matches('input,select,textarea,button')&&control.id)label.htmlFor=control.id;
  else if(control?.id&&control.matches('div,[role="group"]')){if(!label.id)label.id=`${control.id}Label`;control.setAttribute('role','group');control.setAttribute('aria-labelledby',label.id);}
 }
 const controls=scope.matches?.('button')?[scope]:[...(scope.querySelectorAll?.('button')||[])];
 const specific={qrCancelBtn:'取消扫码登录',btnCloseGroup:'关闭品牌或创作者分组',btnDeleteGroup:'删除品牌或创作者分组',btnSaveGroup:'保存品牌或创作者分组'};
 for(const button of controls){
  if(specific[button.id]){button.setAttribute('aria-label',specific[button.id]);continue;}
  if(button.hasAttribute('aria-label'))continue;
  if(/^[××xX]$/.test((button.textContent||'').trim())){
   const panel=button.closest('dialog,[role="dialog"],.modal,.drawer'),heading=panel?.querySelector('h1,h2,h3,[aria-label]');
   const name=(heading?.textContent||heading?.getAttribute?.('aria-label')||'窗口').trim();
   button.setAttribute('aria-label',`关闭${name}`);button.title=`关闭${name}`;
  }
 }
}
export function localize(root=document.body){
 if(!root)return;observer?.disconnect();
 enhanceControlLabels(root);
 const nodes=[];if(root.nodeType===3)nodes.push(root);else{const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(walker.nextNode())nodes.push(walker.currentNode);}
 for(const node of nodes){if(node.parentElement?.closest(excluded))continue;const previous=originals.get(node),raw=previous&&node.nodeValue===previous.output?previous.raw:node.nodeValue,trim=raw.trim();let output=raw;if(trim){const translated=translateDom(trim);if(translated!==trim)output=raw.replace(trim,translated);}if(output!==node.nodeValue)node.nodeValue=output;originals.set(node,{raw,output});}
 if(root.querySelectorAll)for(const el of [root,...root.querySelectorAll('[title],[aria-label],[placeholder],[alt]')]){if(el.closest?.('[translate="no"],script,style,pre,code,.code'))continue;const old=attrOriginals.get(el)||{};for(const attr of ['title','aria-label','placeholder','alt']){if(!el.hasAttribute?.(attr))continue;const now=el.getAttribute(attr),raw=old[attr]&&now===old[attr].output?old[attr].raw:now,output=translateDom(raw);if(now!==output)el.setAttribute(attr,output);old[attr]={raw,output};}attrOriginals.set(el,old);}
 observer?.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder','alt']});
}
export function setLanguage(value){language=normalizeLanguage(value);try{localStorage.setItem(languageKey,language);}catch{}if(typeof document==='undefined')return;document.documentElement.lang=htmlLanguage(language);localize(document.querySelector('title'));localize();document.querySelectorAll('[data-language]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.language===language)));window.dispatchEvent(new Event('zanthos:language-changed'));}
export function setClientTheme(value){if(!['dark','light'].includes(value))return;try{localStorage.setItem(themeKey,value);}catch{}document.documentElement.dataset.theme=value;document.querySelectorAll('[data-theme-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeChoice===value)));}
export function languageControls(){return `<div class="language-choices" role="group" aria-label="界面语言">${supportedLanguages.map(value=>`<button type="button" translate="no" data-language="${value}" aria-pressed="${language===value}">${languageLabels[value]}</button>`).join('')}</div>`;}
export function preferenceControls({includeLanguage=true}={}){return `<div class="section client-preferences" data-settings-module="appearance-language"><h3>${includeLanguage?'外观与语言':'界面主题'}</h3><div class="theme-choices" role="group" aria-label="深色 / 浅色">${[['dark','星夜','深色磨砂与流动光晕'],['light','晨光','浅色磨砂与柔和光晕']].map(([value,title,caption])=>`<button type="button" class="theme-choice" data-theme-choice="${value}" aria-pressed="${(getClientTheme()||document.documentElement.dataset.theme||'dark')===value}"><span class="theme-preview ${value}"><i></i><i></i></span><strong>${title}</strong><small>${caption}</small></button>`).join('')}</div>${includeLanguage?'<p>界面语言</p>'+languageControls():''}</div>`;}
if(typeof document!=='undefined'){
 const start=()=>{observer=new MutationObserver(records=>{const roots=new Set(records.map(r=>r.type==='characterData'?r.target.parentElement:r.target));for(const root of roots)if(root?.isConnected)localize(root);});setLanguage(language);const theme=getClientTheme();if(theme)setClientTheme(theme);
 document.addEventListener('click',event=>{const b=event.target.closest('[data-language],[data-theme-choice]');if(!b)return;const value=b.dataset.language||b.dataset.themeChoice;if(b.dataset.language)setLanguage(value);else setClientTheme(value);if(isNativeClient){const a=document.createElement('a');a.href='zhishen-app://'+(b.dataset.language?'language-':'theme-')+value;document.body.append(a);a.click();a.remove();}});
 window.addEventListener('zanthos:native-preferences',()=>{setLanguage(read(languageKey,browserLanguage));const theme=getClientTheme();if(theme)setClientTheme(theme);});};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
}
