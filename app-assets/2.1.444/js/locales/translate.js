// App-authored text only. Names, entered text and external content are marked translate="no".
import {entries as enEntries} from './en.js';
import {entries as viEntries} from './vi.js';
import {entries as zhTwEntries} from './zh-tw.js';
import {entriesByLanguage as supplemental} from './supplemental.js';
import {entries as reviewedVietnamese} from './vi-reviewed.js';
import {entries as viExtra} from './vi-extra.js';
import i18next from '../../vendor/i18next.js';

const normalize=s=>s.replace(/\s+/g,' ').trim();
export const supportedLanguages=['zh','zh-TW','vi','en'];
export const normalizeLanguage=value=>{const raw=String(value||'').toLowerCase();if(raw==='zh-tw'||raw==='zh-hk'||raw==='zh-mo')return 'zh-TW';if(raw.startsWith('vi'))return 'vi';if(raw.startsWith('en'))return 'en';return 'zh';};
export const htmlLanguage=value=>({zh:'zh-CN','zh-TW':'zh-TW',vi:'vi',en:'en'})[normalizeLanguage(value)];
export const languageLabels={zh:'简体中文','zh-TW':'繁體中文',vi:'Tiếng Việt',en:'English'};
export const en=Object.fromEntries(enEntries.filter(([key])=>!key.includes('⟦')));
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

function createLocale(entries,language){
 entries=[...new Map([...entries,...(supplemental[language]||[]),...(language==='vi'?[...reviewedVietnamese,...viExtra]:[])]).entries()];
 const exact=Object.fromEntries(entries.filter(([key])=>!key.includes('⟦'))),dictionary=i18next.createInstance();
 dictionary.init({lng:language,fallbackLng:false,initAsync:false,keySeparator:false,nsSeparator:false,resources:{[language]:{translation:exact}},interpolation:{escapeValue:false}});
 const templates=entries.filter(([key])=>key.includes('⟦')).map(([key,output])=>{const slots=[];let last=0,source='';for(const m of key.matchAll(/⟦(\d+)⟧/g)){const rest=key.slice(m.index+m[0].length),numeric=/^\s*(?:个|条|行|字符|次|天|小时|分钟|秒|位|毫秒|\/⟦)/.test(rest);source+=escape(key.slice(last,m.index))+(numeric?'([0-9][0-9.,]*)':'(.*?)');slots.push(m[1]);last=m.index+m[0].length;}source+=escape(key.slice(last));return {re:new RegExp('^'+source+'$'),slots,output,weight:key.replace(/⟦\d+⟧/g,'').length};}).sort((a,b)=>b.weight-a.weight);
 return {dictionary,templates};
}
const locales={en:createLocale(enEntries,'en'),vi:createLocale(viEntries,'vi'),'zh-TW':createLocale(zhTwEntries,'zh-TW')};

function translateText(value,language,depth=0){
 if(typeof value!=='string'||depth>8||language==='zh')return value;
 const {dictionary,templates}=locales[language]||locales.en,text=normalize(value);let translated=dictionary.exists(text)?dictionary.t(text):undefined;
 if(translated===undefined&&!/[\u3400-\u9fff]/.test(text))return value;
 if(translated===undefined&&text.endsWith(' ·'))translated=translateText(text.slice(0,-2),language,depth+1)+' ·';
 if(translated===undefined&&text.startsWith('：'))translated=': '+translateText(text.slice(1),language,depth+1);
 if(translated===undefined&&text.startsWith('· '))translated='· '+translateText(text.slice(2),language,depth+1);
 if(translated===undefined){for(const {re,slots,output} of templates){const match=re.exec(text);if(!match)continue;const params=Object.fromEntries(slots.map((slot,i)=>[slot,match[i+1]]));let grammatical=output;for(const [slot,param] of Object.entries(params))if(language==='en'&&param==='1')grammatical=grammatical.replaceAll('⟦'+slot+'⟧ days','⟦'+slot+'⟧ day');translated=grammatical.replace(/⟦(\d+)(!)?⟧/g,(_,slot,raw)=>raw?params[slot]??'':translateText(params[slot]??'',language,depth+1));break;}}
 if(translated===undefined&&/[；。]| · |、| \/ /.test(text)){const separator=text.includes(' · ')?/( · )/:text.includes('；')?/(；)/:text.includes(' \/ ')?/( \/ )/:text.includes('、')?/(、)/:/(。)/,parts=text.split(separator);let changed=false;translated=parts.map(part=>{if(part==='；')return '; ';if(part==='。')return '. ';if(part==='、')return ', ';const out=translateText(part,language,depth+1);if(out!==part)changed=true;return out;}).join('').replace(/\.\s*\./g,'.').trim();if(!changed)translated=undefined;}
 if(translated===undefined&&language!=='en')translated=translateText(value,'en',depth+1);
 if(translated===undefined)return value;
 return value.slice(0,value.indexOf(value.trimStart()))+translated+(value.match(/\s*$/)?.[0]||'');
}
export const localizedText=(value,language,depth=0)=>translateText(value,normalizeLanguage(language),depth);
export const englishText=(value,depth=0)=>translateText(value,'en',depth);
