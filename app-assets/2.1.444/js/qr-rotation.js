import {qrProtected as completing,QR_REFRESH_MS} from './qr-refresh-health.js';
export const QR_ROTATE_MS = QR_REFRESH_MS;

/** A timer owns only an unscanned QR. Official confirmation always cancels rotation. */
export function createQrRotation(rotate, {schedule=setTimeout,cancel=clearTimeout}={}) {
  let timer=null, disposed=false;
  const clear=()=>{if(timer!==null)cancel(timer);timer=null;};
  return {
    update(state){
      const allowed=state?.autoRefreshAllowed!==false&&!state?.officialWindow&&!state?.sessionProtected&&!completing(state) && (state?.status==='pending' && state.qrRefreshPolicy!=='official' && !!state.qrImage || ['expired','timeout'].includes(state?.status));
      if(!allowed){clear();return false;}
      if(!disposed&&timer===null)timer=schedule(()=>{timer=null;if(!disposed)rotate();},QR_ROTATE_MS);
      return !disposed;
    },
    dispose(){disposed=true;clear();},
  };
}
