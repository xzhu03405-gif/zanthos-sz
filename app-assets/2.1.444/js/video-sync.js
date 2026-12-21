const copy={
 zh:{sync:'同步视频数据',collecting:'视频同步已开始，完成后自动更新',cooldown:'本轮已同步，请等待冷却结束后再试',blocked:'账号当前无法同步，请检查登录或启用状态',pending:'视频同步结果尚未确认，请稍后读取已保存数据',complete:'视频同步已完成',empty:'视频同步已完成，本次未取得可用作品',failed:'视频同步未完成，请稍后重试',error:'视频同步状态读取失败，请稍后读取已保存数据',unauthorized:'登录已失效，请重新登录','authorization-required':'该平台需要你本人完成账号授权，本次未取得新作品；已保留上次采集结果与时间','verification-required':'该平台要求本人完成验证，本次未取得新作品；已保留上次采集结果与时间','rate-limited':'本次被平台限流，未取得新作品；已保留上次采集结果与时间，请稍后再试'},
 en:{sync:'Sync video data',collecting:'Video sync is running. Saved data will refresh when it finishes.',cooldown:'Please wait for the collection cooldown before syncing again.',blocked:'This account cannot sync now. Check sign-in and monitoring settings.',pending:'The sync result is not confirmed. Read saved data again later.',complete:'Video sync completed.',empty:'Video sync completed without any usable videos.',failed:'Video sync did not complete. Try again later.',error:'Sync progress could not be read. Read saved data again later.',unauthorized:'Your session expired. Sign in again.','authorization-required':'This platform needs your own account authorization. No new videos were collected; the previous result and its time were kept.','verification-required':'This platform requires your own identity verification. No new videos were collected; the previous result and its time were kept.','rate-limited':'The platform rate-limited this attempt. No new videos were collected; the previous result and its time were kept. Try again later.'},
 vi:{sync:'Đồng bộ dữ liệu video',collecting:'Đang đồng bộ video. Dữ liệu đã lưu sẽ cập nhật khi hoàn tất.',cooldown:'Vui lòng đợi hết thời gian chờ trước khi đồng bộ lại.',blocked:'Tài khoản chưa thể đồng bộ. Hãy kiểm tra đăng nhập và cài đặt giám sát.',pending:'Chưa xác nhận được kết quả đồng bộ. Hãy đọc lại dữ liệu đã lưu sau.',complete:'Đã hoàn tất đồng bộ video.',empty:'Đã hoàn tất đồng bộ nhưng chưa có video khả dụng.',failed:'Chưa hoàn tất đồng bộ video. Vui lòng thử lại sau.',error:'Không đọc được tiến trình đồng bộ. Hãy đọc lại dữ liệu đã lưu sau.',unauthorized:'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.','authorization-required':'Nền tảng này cần chính bạn ủy quyền tài khoản. Lần này không lấy được video mới; kết quả và thời điểm thu thập trước đó vẫn được giữ.','verification-required':'Nền tảng này yêu cầu chính bạn xác minh danh tính. Lần này không lấy được video mới; kết quả và thời điểm thu thập trước đó vẫn được giữ.','rate-limited':'Nền tảng đã giới hạn tần suất lần này. Không lấy được video mới; kết quả trước đó vẫn được giữ, hãy thử lại sau.'},
 'zh-TW':{sync:'同步影片資料',collecting:'影片同步已開始，完成後自動更新',cooldown:'本輪已同步，請等待冷卻結束後再試',blocked:'帳號目前無法同步，請檢查登入或啟用狀態',pending:'影片同步結果尚未確認，請稍後讀取已儲存資料',complete:'影片同步已完成',empty:'影片同步已完成，本次未取得可用作品',failed:'影片同步未完成，請稍後重試',error:'影片同步狀態讀取失敗，請稍後讀取已儲存資料',unauthorized:'登入已失效，請重新登入','authorization-required':'該平台需要你本人完成帳號授權，本次未取得新作品；已保留上次擷取結果與時間','verification-required':'該平台要求本人完成驗證，本次未取得新作品；已保留上次擷取結果與時間','rate-limited':'本次被平台限流，未取得新作品；已保留上次擷取結果與時間，請稍後再試'}
};
export function videoSyncText(state,language='zh'){return (copy[language]||copy.zh)[state]||'';}
// User-initiated, bounded progress reads. Polling never submits another collection.
export function createVideoSyncController({read,start,update=()=>{},onAuthRequired=()=>{},now=Date.now,
  setTimer=setTimeout,clearTimer=clearTimeout,intervalMs=1500,maxWaitMs=60000}={}){
  let active=null,generation=0;
  const abortError=()=>Object.assign(Error('Video sync cancelled'),{name:'AbortError'});
  function cancel(){generation++;active?.controller.abort();active=null;}
  function run(id){
    if(active)return active.id===id?active.promise:Promise.resolve({state:'busy'});
    const controller=new AbortController(),signal=controller.signal,owner=++generation,deadline=now()+maxWaitMs;
    const current=()=>owner===generation&&!signal.aborted;
    const emit=value=>{if(current())update({id,...value});return value;};
    const timeout=setTimer(()=>controller.abort(Object.assign(Error('Video sync wait timed out'),{name:'TimeoutError'})),maxWaitMs);
    const bounded=fn=>new Promise((resolve,reject)=>{
      if(signal.aborted){reject(signal.reason||abortError());return;}
      const abort=()=>reject(signal.reason||abortError());signal.addEventListener('abort',abort,{once:true});
      Promise.resolve().then(()=>{if(signal.aborted)throw signal.reason||abortError();return fn({signal,timeoutMs:Math.max(1,Math.min(10000,deadline-now()))});}).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
    });
    const wait=()=>bounded(()=>new Promise((resolve,reject)=>{
      const timer=setTimer(()=>{signal.removeEventListener('abort',abort);resolve();},Math.max(1,Math.min(intervalMs,deadline-now())));
      const abort=()=>{clearTimer(timer);reject(signal.reason||abortError());};signal.addEventListener('abort',abort,{once:true});
    }));
    const promise=(async()=>{
      try{
        const before=await bounded(options=>read(id,options)),baseline=Number(before.collection?.checkedAt)||0;
        if(!before.collecting&&Number(before.nextRefreshAt)>now())return emit({state:'cooldown',nextRefreshAt:before.nextRefreshAt,collection:before.collection});
        let submitted=before.collecting?{collecting:true}:await bounded(options=>start(id,options));
        if(submitted.blocked)return emit({state:'blocked',collection:before.collection});
        if(submitted.cooldown&&!submitted.collecting)return emit({state:'cooldown',nextRefreshAt:submitted.nextRefreshAt,collection:before.collection});
        if(!submitted.started&&!submitted.collecting)return emit({state:'pending',collection:before.collection});
        emit({state:'collecting'});
        while(current()&&now()<deadline){
          await wait();const result=await bounded(options=>read(id,options));
          if(!result.collecting){
            if((Number(result.collection?.checkedAt)||0)<=baseline)return emit({state:'pending',collection:result.collection});
            const successful=['available','ok'].includes(result.collection?.status);
            return emit({state:successful?'complete':'failed',collection:result.collection,nextRefreshAt:result.nextRefreshAt});
          }
        }
        return emit({state:'pending'});
      }catch(error){
        if(error?.status===401){if(owner===generation){onAuthRequired();cancel();}return {state:'unauthorized'};}
        if(owner!==generation)return {state:'cancelled'};
        if(signal.aborted){if(signal.reason?.name==='TimeoutError'){update({id,state:'pending'});return {state:'pending'};}return {state:'cancelled'};}
        emit({state:'error',error});return {state:'error',error};
      }finally{clearTimer(timeout);if(active?.owner===owner)active=null;}
    })();
    active={id,owner,controller,promise};return promise;
  }
  return {run,cancel,get activeId(){return active?.id||null;}};
}
