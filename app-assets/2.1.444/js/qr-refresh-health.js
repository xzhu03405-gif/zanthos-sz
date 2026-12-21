export const qrProtected = state => !['error','expired','timeout','not_found'].includes(state?.status)
  && (state?.officialWindow===true || state?.sessionProtected===true || ['scanned','confirmed','verifying','verification','choosing'].includes(state?.stage)
  || ['scanned','confirmed'].includes(state?.officialPhase)
  || state?.status==='success' || !!state?.choices?.length || /已扫码|手机确认后|正在保存|正在核验/.test(state?.note||''));

/** Preserve refresh health across QR replacements; an unchanged image is not recovery. */
export const QR_REFRESH_MS=6000;
export function createQrRefreshHealth({now=Date.now,stalledMs=QR_REFRESH_MS*2}={}){
 let image='',changedAt=now(),protectedState=false,manual=false,failures=0,officialWindow=false,autoAllowed=true;
 return {
  update(state){
   officialWindow=state?.officialWindow===true||state?.sessionProtected===true;
   autoAllowed=state?.autoRefreshAllowed!==false;
   if(state?.sessionProtected&&state?.manualRefreshAvailable){protectedState=false;manual=true;return;}
   protectedState=qrProtected(state);
   if(protectedState){manual=false;return;}
   if(state?.qrRefreshPolicy==='official'&&state?.status==='pending'&&state?.qrImage){image=state.qrImage;changedAt=now();manual=false;failures=0;return;}
   if(state?.qrImage&&state.qrImage!==image){image=state.qrImage;changedAt=now();manual=false;failures=0;return;}
   if(state?.rotationDeferred && state?.qrImage){manual=false;return;}
   if(['error','expired','timeout','not_found'].includes(state?.status)||now()-changedAt>=stalledMs)manual=true;
  },
  failed(){if(!protectedState){manual=true;failures++;}},
  manualRetry(){failures=0;},
  get manualAvailable(){return manual&&!protectedState;},
  get canRetryAutomatically(){return autoAllowed&&!officialWindow&&!protectedState&&failures<5;},
 };
}
