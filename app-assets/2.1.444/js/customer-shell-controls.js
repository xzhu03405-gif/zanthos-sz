import {S} from './state.js';
import {toast} from './util.js';

export const isCustomerShell=()=>S.workspace?.role==='user';

// A fixed, auditable module definition. The same 30 modules are rendered for
// administrator and customer sessions; only actions and data scope differ.
export const SHELL_MODULE_CONTRACT=Object.freeze({
  primary:Object.freeze(['overview','self','accounts','videos','benchmarks','operations','alerts']),
  operations:Object.freeze(['overview','accounts','audit','rules','local-audit']),
  header:Object.freeze(['users','account']),
  settings:Object.freeze([
    'appearance-language','account-connection','own-devices','own-export',
    'local-data','collection','alerts','notification','external-push',
    'automation-webhook','analytics-warehouse','attribution','customer-ops',
    'content-library','data-appearance','runtime',
  ]),
  // Deliberately reported as an appendix and excluded from N=M=30.
  selfAppendix:Object.freeze(['platform-login','creator-login','account-authorization']),
});

const actionGroups=Object.freeze([
  ['identity-admin','#btnUsers,#btnUsersSettings'],
  ['collection-admin','#btnRefresh,#btnPollNow,[data-video-sync],#traffic-dialog [data-refresh]'],
  ['account-admin','[data-edit-group],#btnQrLogin,#btnDeleteGroup'],
  ['original-login-admin','[data-act="login"],[data-act="relogin"],[data-act="logout"],[data-act="qr"],[data-act="read-local"],[data-creator-open],[data-youtube-creator],[data-creator-add-youtube]'],
  ['alert-admin','#btnClearAlerts'],
  ['traffic-admin','#traffic-dialog form'],
  ['ai-admin','#auditStart,#auditCancel,#auditApiSave,#auditApiTest,#auditApiRemove,#contentExport,#contentCheck,#contentManage,#contentSaveWorkflow,#contentAddWord,#contentRemoveWord,#contentImportUrl,#strategyStart,#strategyCancel,#strategyProfile'],
  ['workflow-admin','#cwNew,#cwCollect,#cwImport,#cwTopics,#cwPlan,#cwSave,#cwExport,#cwStrapi,#cwPublish,#cwRemove,#cwCancel,#cwSaveBrief,#cwConfirmPlan,#cwSaveReview,#cwSaveMethod,#cwSaveSignal,#cwCreatives,#cwSaveProduction,[data-cw-breakdown],[data-cw-topic],[data-cw-export],[data-cw-signal-comment],[data-cw-remove-signal],[data-cw-creative],[data-cw-method-save],[data-cw-method-delete]'],
  ['settings-admin','#btnTestNotify,#btnCopyPush,#btnResetToken,#btnSaveIntegration,#btnTestIntegration,#btnRotateIntegrationSecret,#btnSyncAnalytics,#btnDownloadAnalytics,#btnSaveMatomo,#btnTestMatomo,#btnTestEspo,#btnTestChatwoot,#btnSaveCustomerOps,#btnSyncCustomerOps,#btnSaveStrapi,#btnTestStrapi,#btnExport,#btnExport7'],
]);

export const ADMIN_ACTION_GROUPS=Object.freeze(actionGroups.map(([key,selector])=>Object.freeze({key,selector})));

export const ADMIN_FIELD_SELECTORS=Object.freeze([
  '#settingsBody #s_interval','#settingsBody #s_demo','#settingsBody #s_webhookType','#settingsBody #s_webhookUrl',
  '#settingsBody [id^="n_"]','#settingsBody #s_retention','#settingsBody [id^="i_"]','#settingsBody #i_eventTypes input',
  '#contentCategory','#contentMediaFile','#contentPromptFile','#contentWordsFile','#contentWordsUrl','#contentWord',
  '#auditApiProvider','#auditApiEndpoint','#auditApiKey','#auditApiModel',
  '#strategyAuto','#strategyNetwork','[id^="strategyProfile-"]',
  '#cwGoal','#cwMaterials','#cwTargetDuration','#cwTargetMetric','#cwMethod',
  '#cwChangedFactor','#cwConclusion','#cwNextAction','[id^="cwNewMethod_"]','[data-cw-method-field]','[data-cw-ready]','[data-cw-use-breakdown]',
  '#cwUrl','#cwTitle','#cwComments','#cwCommands','#cwSrt','#cwSrtFile','#cwMedia','[data-cw-comment]','[data-cw-role]',
  '#cwTransport','#cwProvider','#cwPlanTitle','#cwObjective','#cwChecklist','#cwDuration','[data-cw-beat]',
  '#cwPublished','#cwBaseline','#cwSignalUrl','#cwSignalTitle','#cwSignalKind','#cwSignalObservedAt','#cwSignalRelevance','#cwSignalReason','#cwSignalQuestion','#cwSignalChange','#cwSignalEvidence',
  '[data-cw-preflight]','#cwOriginalDraft','#cwAiDraft','#cwDraftDifference','#cwActualTranscript','#cwProductionAssets','#cwFinalVideo',
]);

const actionSelector=ADMIN_ACTION_GROUPS.map(item=>item.selector).join(',');
const fieldSelector=ADMIN_FIELD_SELECTORS.join(',');
const guardedSelector='[data-admin-disabled="true"]';
const guardMessage='需管理员权限';
let mounted=false,observer=null;
const actionPresentationBeforeGuard=new WeakMap();
const fieldPresentationBeforeGuard=new WeakMap();

const presentation=element=>({
  ariaDisabled:element.getAttribute('aria-disabled'),
  ariaDescription:element.getAttribute('aria-description'),
  title:element.getAttribute('title'),
});
function restoreAttribute(element,name,value){if(value===null)element.removeAttribute(name);else element.setAttribute(name,value);}
function restorePresentation(element,before){
  if(!before)return;
  restoreAttribute(element,'aria-disabled',before.ariaDisabled);
  restoreAttribute(element,'aria-description',before.ariaDescription);
  restoreAttribute(element,'title',before.title);
}

function matchingActionGroup(element){
  return ADMIN_ACTION_GROUPS.find(group=>element.matches?.(group.selector));
}

function markAction(element,group){
  element.dataset.adminOnly='true';
  element.dataset.adminAction=group.key;
  if(isCustomerShell()){
    if(!actionPresentationBeforeGuard.has(element))actionPresentationBeforeGuard.set(element,presentation(element));
    element.dataset.adminDisabled='true';
    element.dataset.adminGuardOwnsPresentation='true';
    element.setAttribute('aria-disabled','true');
    element.setAttribute('aria-description',guardMessage);
    element.title=guardMessage;
  }else{
    delete element.dataset.adminDisabled;
    if(element.dataset.adminGuardOwnsPresentation==='true')restorePresentation(element,actionPresentationBeforeGuard.get(element));
    delete element.dataset.adminGuardOwnsPresentation;
  }
}

function markField(element){
  element.dataset.adminOnly='true';
  element.dataset.adminField='true';
  if(isCustomerShell()){
    if(!fieldPresentationBeforeGuard.has(element))fieldPresentationBeforeGuard.set(element,{...presentation(element),disabled:Boolean(element.disabled)});
    element.dataset.adminDisabled='true';
    element.dataset.adminGuardOwnsDisabled='true';
    element.dataset.adminGuardOwnsPresentation='true';
    element.setAttribute('aria-disabled','true');
    element.setAttribute('aria-description',guardMessage);
    element.title=guardMessage;
    element.disabled=true;
  }else{
    delete element.dataset.adminDisabled;
    const before=fieldPresentationBeforeGuard.get(element);
    if(element.dataset.adminGuardOwnsDisabled==='true'&&before)element.disabled=before.disabled;
    if(element.dataset.adminGuardOwnsPresentation==='true')restorePresentation(element,before);
    delete element.dataset.adminGuardOwnsDisabled;
    delete element.dataset.adminGuardOwnsPresentation;
  }
}

function markRoot(root){
  if(!(root instanceof Element||root instanceof Document||root instanceof DocumentFragment))return;
  const actions=[];if(root instanceof Element&&root.matches(actionSelector))actions.push(root);
  actions.push(...root.querySelectorAll(actionSelector));
  for(const element of new Set(actions)){
    const group=matchingActionGroup(element);if(group)markAction(element,group);
  }
  const fields=[];if(root instanceof Element&&root.matches(fieldSelector))fields.push(root);
  fields.push(...root.querySelectorAll(fieldSelector));
  for(const element of new Set(fields))markField(element);
}

function guardedTarget(event){
  const source=event.target instanceof Element?event.target:null;
  if(event.type==='submit'){
    const submitter=event.submitter instanceof Element?event.submitter.closest(guardedSelector):null;
    const form=source?.matches?.(guardedSelector)?source:null;
    return submitter||form;
  }
  return source?.closest(guardedSelector)||null;
}

function intercept(event){
  if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
  const target=guardedTarget(event);if(!target||!isCustomerShell())return;
  event.preventDefault();event.stopImmediatePropagation();event.stopPropagation();
  toast(guardMessage);
}

function mount(){
  if(mounted||typeof document==='undefined')return;mounted=true;
  const style=document.createElement('style');style.dataset.customerAdminGuard='true';
  style.textContent=`[data-admin-disabled="true"]{opacity:.58;cursor:not-allowed!important;filter:saturate(.55)}[data-admin-disabled="true"] *{pointer-events:none}`;
  document.head.append(style);
  for(const type of ['click','keydown','submit'])document.addEventListener(type,intercept,true);
  observer=new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)markRoot(node);});
  observer.observe(document.documentElement,{childList:true,subtree:true});
}

export function applyCustomerShellControls(root=document){mount();markRoot(root);}

// No stage banner: administrator and customer identities share one shell.
export function customerStageNotice(){return '';}
