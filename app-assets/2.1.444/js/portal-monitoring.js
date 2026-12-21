import {trendModel} from './trend-model.js';
import {portalMetricState,portalMetricStateText,portalMetricSourceTime} from './portal-metric-state.js';
import {metricQuality,comparableMetrics} from './metric-quality.js';
import {accountNeedsAttention} from './account-attention.js';
import {confirmAction} from './confirmation.js';
import {htmlLanguage,localizedText} from './locales/translate.js';
import {openPortalTrend,portalTrendPreview} from './portal-trend-adapter.js';
import {smoothPath} from './trend-smooth.js';

const copy={
 kind:['趋势类型','趨勢類型','Trend type','Loại xu hướng'],accountMetrics:['账号指标','帳號指標','Account metrics','Chỉ số tài khoản'],videoMetrics:['作品指标','作品指標','Content metrics','Chỉ số tác phẩm'],video:['作品','作品','Content item','Tác phẩm'],noVideos:['暂无与该账号目标匹配的作品历史。','暫無與該帳號目標相符的作品歷史。','No content history matches this account target.','Chưa có lịch sử tác phẩm khớp mục tiêu tài khoản này.'],views:['播放 / 阅读','播放 / 閱讀','Views / reads','Lượt xem / đọc'],likes:['点赞','按讚','Likes','Lượt thích'],saves:['收藏','收藏','Saves','Lượt lưu'],shares:['转发','轉發','Shares','Lượt chia sẻ'],coins:['投币','投幣','Coins','Xu'],comments:['评论','留言','Comments','Bình luận'],danmaku:['弹幕','彈幕','Danmaku','Bình luận chạy'],charging:['充电','充電','Charging / support','Ủng hộ'],videoLimit:['作品序列最多显示最近 240 条已保存观察记录；更早记录不补齐。','作品序列最多顯示最近 240 條已儲存觀察記錄；不補齊更早記錄。','Content series show at most the latest 240 saved observations; older records are not filled in.','Chuỗi tác phẩm hiển thị tối đa 240 quan sát đã lưu mới nhất; không điền bản ghi cũ hơn.'],unitTimes:['次','次','times','lượt'],unitPeople:['人','人','people','người'],unitCoins:['枚','枚','coins','xu'],unitCny:['元','元','CNY','CNY'],
 expand:['放大与逐点查看','放大與逐點檢視','Expand and inspect samples','Phóng to và xem từng mẫu'],close:['关闭','關閉','Close','Đóng'],play:['回放采样记录','重播採樣記錄','Play sample records','Phát lại bản ghi mẫu'],pause:['暂停回放','暫停重播','Pause playback','Tạm dừng phát lại'],previous:['上一条','上一條','Previous','Trước'],next:['下一条','下一條','Next','Tiếp'],seek:['定位采样记录','定位採樣記錄','Select a sample record','Chọn bản ghi mẫu'],speed:['回放速度','重播速度','Playback speed','Tốc độ phát lại'],playbackNote:['回放按记录逐条选择，包含缺失记录；这是已保存数据回看，不是实时采集，也不插值。','重播依記錄逐條選取，包含缺失記錄；這是已儲存資料回看，並非即時擷取，也不內插。','Playback selects saved records one by one, including missing records. It is historical inspection, not live collection or interpolation.','Phát lại chọn từng bản ghi đã lưu, kể cả bản ghi thiếu. Đây là xem lịch sử, không thu thập trực tiếp hoặc nội suy.'],zoom:['拖动底部滑条或在图中缩放时间范围；点选读数可定位记录。','拖曳底部滑條或在圖中縮放時間範圍；點選讀數可定位記錄。','Drag the bottom slider or zoom in the plot; click a reading to select its record.','Kéo thanh trượt dưới hoặc thu phóng biểu đồ; nhấp số đo để chọn bản ghi.'],loadFailed:['交互图表未能加载，可继续逐点读取或查看页面采样表。','互動圖表無法載入，可繼續逐點讀取或查看頁面採樣表。','Interactive chart could not load; sample selection and the page table remain available.','Không tải được biểu đồ tương tác; vẫn có thể chọn mẫu và xem bảng trên trang.'],
 title:['实时数据与账号提醒','即時資料與帳號提醒','Live data and account alerts','Dữ liệu trực tiếp và cảnh báo tài khoản'],
 note:['定时读取服务器已保存的采样，不触发新的平台采集。','定時讀取伺服器已儲存的採樣，不觸發新的平台擷取。','Reads saved server samples periodically; does not start platform collection.','Đọc định kỳ mẫu đã lưu trên máy chủ; không bắt đầu thu thập từ nền tảng.'],
 account:['账号','帳號','Account','Tài khoản'],metric:['指标','指標','Metric','Chỉ số'],followers:['粉丝 / 订阅','粉絲 / 訂閱','Followers / subscribers','Người theo dõi / đăng ký'],paidUsers:['付费用户 / 会员','付費使用者 / 會員','Paid users / members','Người dùng trả phí / thành viên'],window:['回看范围','回看範圍','History window','Khoảng xem lại'],h24:['24 小时','24 小時','24 hours','24 giờ'],d7:['7 天','7 天','7 days','7 ngày'],d30:['30 天','30 天','30 days','30 ngày'],
 refresh:['读取最新记录','讀取最新記錄','Read latest records','Đọc bản ghi mới nhất'],loading:['正在读取…','正在讀取…','Reading…','Đang đọc…'],empty:['此范围尚无已保存采样。','此範圍尚無已儲存採樣。','No saved samples in this window.','Chưa có mẫu đã lưu trong khoảng này.'],noValid:['已有记录中没有可绘制的有效读数。','已有記錄中沒有可繪製的有效讀數。','Saved records contain no usable readings to plot.','Bản ghi đã lưu chưa có số đo dùng được để vẽ.'],noAccounts:['尚无可查看的账号。','尚無可查看的帳號。','No accounts available to view.','Chưa có tài khoản để xem.'],unavailable:['读取失败，保留上次已读取的记录。','讀取失敗，保留上次已讀取的記錄。','Read failed; previously read records are retained.','Đọc thất bại; giữ các bản ghi đã đọc trước đó.'],
 intervalUnknown:['采样间隔未确认：仅显示实测点，不连线、不推定持续在线。','採樣間隔未確認：僅顯示實測點，不連線、不推定持續在線。','Sampling interval is unconfirmed: measured points only, no connecting lines or assumption of continuous coverage.','Chưa xác nhận khoảng lấy mẫu: chỉ hiển thị điểm đã đo, không nối đường hoặc giả định theo dõi liên tục.'],gaps:['缺失、缓存、口径变化及超出采样间隔处断线，不补零、不插值。','缺失、快取、口徑變化及超出採樣間隔處斷線，不補零、不內插。','Missing, cached, changed-basis and out-of-interval records break the line; no zero filling or interpolation.','Ngắt đường khi thiếu mẫu, dùng bộ nhớ đệm, đổi cơ sở hoặc vượt khoảng lấy mẫu; không điền 0 hoặc nội suy.'],
 insufficient:['有效样本不足，尚不能判断趋势。','有效樣本不足，尚不能判斷趨勢。','Insufficient valid samples to assess a trend.','Chưa đủ mẫu hợp lệ để đánh giá xu hướng.'],samples:['有效读数 / 记录','有效讀數 / 記錄','Usable readings / records','Số đo dùng được / bản ghi'],missing:['缺失 / 无法采用','缺失 / 無法採用','Missing / unusable','Thiếu / không dùng được'],gapCount:['断点','斷點','Breaks','Điểm ngắt'],sampleTime:['快照时间','快照時間','Snapshot time','Thời gian ảnh chụp dữ liệu'],sourceTime:['来源更新时间','來源更新時間','Source update time','Thời gian cập nhật nguồn'],source:['来源','來源','Source','Nguồn'],quality:['读数口径','讀數口徑','Reading basis','Cơ sở số đo'],lastRead:['最近读取','最近讀取','Last read','Lần đọc gần nhất'],serverTime:['服务器时间','伺服器時間','Server time','Thời gian máy chủ'],noSourceTime:['来源时间未知','來源時間未知','Source time unknown','Chưa biết thời gian nguồn'],unknown:['未取得','未取得','Unavailable','Chưa có'],
 exact:['精确读数','精確讀數','Exact reading','Số đo chính xác'],approximate:['约数','約數','Approximate','Gần đúng'],'lower-bound':['公开下限','公開下限','Public lower bound','Giới hạn dưới công khai'],reported:['录入值','輸入值','Reported value','Giá trị nhập'],precisionUnknown:['精度未确认','精度未確認','Precision unconfirmed','Chưa xác nhận độ chính xác'],cached:['缓存 / 来源过期','快取 / 來源過期','Cached / stale source','Bộ nhớ đệm / nguồn cũ'],duplicate:['同一时刻读数冲突','同一時刻讀數衝突','Conflicting readings at the same time','Số đo xung đột tại cùng thời điểm'],mock:['模拟记录，不纳入图表','模擬記錄，不納入圖表','Simulated record excluded from chart','Bản ghi mô phỏng không đưa vào biểu đồ'],table:['查看采样明细','查看採樣明細','Inspect sample records','Xem bản ghi mẫu'],displayLimit:['图表最多显示最近 1000 条，明细最多显示最近 200 条；不补齐未显示区间。','圖表最多顯示最近 1000 條，明細最多顯示最近 200 條；不補齊未顯示區間。','The chart shows at most the latest 1,000 records; the table shows 200. Omitted intervals are not filled.','Biểu đồ hiển thị tối đa 1.000 bản ghi mới nhất; bảng hiển thị 200. Không điền khoảng bị lược bỏ.'],
 attention:['当前需关注账号','目前需關注帳號','Accounts needing attention','Tài khoản cần chú ý'],attentionNote:['依据当前已读取快照判断；读过提醒不代表问题已解决。','依據目前已讀取快照判斷；讀過提醒不代表問題已解決。','Based on the snapshots read so far. Reading an alert does not resolve the underlying issue.','Dựa trên các ảnh chụp dữ liệu đã đọc. Đọc cảnh báo không có nghĩa vấn đề đã được xử lý.'],noneAttention:['当前已读取快照未发现待处理项。','目前已讀取快照未發現待處理項。','No actionable items in the snapshots read so far.','Chưa thấy mục cần xử lý trong dữ liệu đã đọc.'],alerts:['提醒记录','提醒記錄','Alert records','Bản ghi cảnh báo'],noneAlerts:['暂无提醒记录。','暫無提醒記錄。','No alert records.','Chưa có bản ghi cảnh báo.'],read:['已读','已讀','Read','Đã đọc'],unread:['未读','未讀','Unread','Chưa đọc'],mark:['标记已读','標記已讀','Mark as read','Đánh dấu đã đọc'],markAll:['本页未读标为已读','本頁未讀標為已讀','Mark displayed alerts read','Đánh dấu cảnh báo đang hiển thị đã đọc'],confirm:['只标记本页选中的提醒为已读，不清除提醒，也不改变账号状态。','僅標記本頁選中的提醒為已讀，不清除提醒，也不改變帳號狀態。','Mark only the selected displayed alerts as read. This does not delete alerts or change account status.','Chỉ đánh dấu cảnh báo được chọn đang hiển thị đã đọc. Không xóa cảnh báo hoặc thay đổi trạng thái tài khoản.'],cancel:['取消','取消','Cancel','Hủy'],readFailed:['未确认已读保存，请重新读取后再核对。','未確認已讀儲存，請重新讀取後再核對。','Read acknowledgement was not confirmed; reload and check again.','Chưa xác nhận đã lưu trạng thái đọc; tải lại để kiểm tra.'],
 verification:['需要本人验证','需要本人驗證','Verification required','Cần xác minh'],login:['登录状态需处理','登入狀態需處理','Login needs attention','Cần xử lý đăng nhập'],failure:['采集或账号状态需核对','擷取或帳號狀態需核對','Check collection or account state','Kiểm tra thu thập hoặc trạng thái tài khoản'],data:['读数缺失、过期或仅为下限','讀數缺失、過期或僅為下限','Readings are missing, stale or lower bounds','Số đo bị thiếu, cũ hoặc chỉ là giới hạn dưới'],inspect:['查看账号','查看帳號','View account','Xem tài khoản'],fetch_fail:['读取失败','讀取失敗','Read failed','Đọc thất bại'],status_change:['状态变化','狀態變化','State changed','Trạng thái thay đổi'],status_abnormal:['账号异常','帳號異常','Account issue','Vấn đề tài khoản'],needs_action:['需要处理','需要處理','Action needed','Cần xử lý'],follower_drop:['粉丝减少','粉絲減少','Follower decrease','Giảm người theo dõi'],paid_drop:['付费用户减少','付費使用者減少','Paid-user decrease','Giảm người dùng trả phí']
};
export const monitoringText=(language,key)=>copy[key]?.[{zh:0,'zh-TW':1,en:2,vi:3}[language]??0]||key;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finiteTime=value=>typeof value==='number'&&Number.isFinite(value)&&value>0;
const monitoringAxisTime=(timestamp,from,to,language)=>new Date(timestamp).toLocaleString(htmlLanguage(language),{...(to-from>=86400000?{month:'2-digit',day:'2-digit'}:{}),hour:'2-digit',minute:'2-digit',...(to-from<3600000?{second:'2-digit'}:{}),hour12:false});
const sameMetric=(a,b,key)=>JSON.stringify([a[key],a.source,a.sourceUpdatedAt,a.stale,a.mocked,a.metricQuality?.[key],a.unit,a.period])===JSON.stringify([b[key],b.source,b.sourceUpdatedAt,b.stale,b.mocked,b.metricQuality?.[key],b.unit,b.period]);

/** Missing rows remain in the model so adjacent valid points cannot bridge them. */
export function monitoringSeries(rows,key='followers',{expectedIntervalMs=null,maxRecords=Infinity}={}){
 const byTime=new Map();let invalidTimeCount=0;
 for(const row of Array.isArray(rows)?rows:[]){if(!finiteTime(row?.ts)){invalidTimeCount++;continue;}const old=byTime.get(row.ts);byTime.set(row.ts,old&&!sameMetric(old,row,key)?{...row,duplicateConflict:true}:old?.duplicateConflict?old:{...row});}
 const ordered=[...byTime.values()].sort((a,b)=>a.ts-b.ts);
 const observations=ordered.slice(Number.isFinite(maxRecords)?-Math.max(1,Math.floor(maxRecords)):0).map(stored=>{
  const row=Object.hasOwn(stored,'sourceUpdatedAt')&&!Object.hasOwn(stored.metricQuality?.[key]||{},'updatedAt')?{...stored,metricQuality:{...stored.metricQuality,[key]:{...stored.metricQuality?.[key],updatedAt:stored.sourceUpdatedAt}}}:stored;
  let quality=metricQuality(row,key,row.ts);
  // 2026-12-12 01:52 SZ（T-098）：engagement 指标的值在 row.engagement[key] 而非 row[key]，
  // metricQuality() 只看 row[key] 会一律判 missing。这里先用点值补齐一份等效快照再判。
  const engProbe=!['value','followers','paidUsers'].includes(key)?row.engagement?.[key]:null;
  if(engProbe&&typeof engProbe==='object')
   quality=metricQuality({...row,[key]:engProbe.value,
    metricQuality:{...row.metricQuality,[key]:{precision:engProbe.precision||'exact',
     source:engProbe.source||row.source,updatedAt:Number(engProbe.ts)||row.ts}}},key,row.ts);
  const explicitSourceTime=portalMetricSourceTime(row,key);
  quality={...quality,updatedAt:explicitSourceTime,stale:quality.known&&(quality.stale||!explicitSourceTime)};
  if(key==='value'){
   const known=typeof row.value==='number'&&Number.isFinite(row.value)&&row.value>=0&&row.metricQuality?.value?.precision!=='missing';
   const precision=row.mocked||quality.source==='mock'?'mock':row.metricQuality?.value?.precision||'unknown';
   const updatedAt=known?row.metricQuality?.value?.updatedAt??null:null,cached=row.metricQuality?.value?.cached===true||row.stale===true||row.source==='webhook-cached';
   // ★ 2026-12-06 17:32：同 group-summary，代采三平台节拍是 1 小时，30 分钟阈值必误判为 stale。
const staleWin=(String(row.platform||'').toLowerCase()==='tiktok')?1800000:
  (['youtube','instagram','facebook'].includes(String(row.platform||'').toLowerCase())?5400000:1800000);
quality={...quality,known,precision,updatedAt,stale:known&&(cached||!finiteTime(updatedAt)||row.ts-updatedAt>staleWin)};
  }
  const mock=quality.precision==='mock',usable=quality.known&&!row.duplicateConflict&&!mock;
  // 2026-12-12 01:52 SZ（T-098）：account 模式的 engagement 指标（收藏/转发/评论/…）
  // 不是 row[key] 标量，而是 row.engagement[key] 点对象。此前无此分支 ⇒ 即便服务端透出，
  // 前端也取不到值、一律判 missing，图仍然出不来。这里按点对象取值，
  // 并让源时间优先取点自身 ts，避免被行级 sourceUpdatedAt 覆盖。
  const engPoint=!['value','followers','paidUsers'].includes(key)?row.engagement?.[key]:null;
  if(engPoint&&typeof engPoint==='object'){
   const v=engPoint.value,known=typeof v==='number'&&Number.isFinite(v)&&v>=0;
   const precision=known?(['exact','approximate','lower-bound','rounded'].includes(engPoint.precision)?engPoint.precision:'exact'):'missing';
   const updatedAt=known?Number(engPoint.ts)||row.ts:null;
   quality={...quality,known,precision,updatedAt:updatedAt??quality.updatedAt,
    source:String(engPoint.source||quality.source||''),stale:known&&(!finiteTime(updatedAt)||row.ts-updatedAt>1800000)};
   const engMock=precision==='mock';
   return{ts:row.ts,value:known&&!row.duplicateConflict&&!engMock?v:null,
    sourceUpdatedAt:finiteTime(updatedAt)?updatedAt:null,unit:'',quality,row,usable:known&&!row.duplicateConflict&&!engMock,
    reason:row.duplicateConflict?'duplicate':!known?'unknown':!finiteTime(updatedAt)?'noSourceTime':quality.stale?'cached':precision};
  }
  return{ts:row.ts,value:usable?row[key]:null,sourceUpdatedAt:finiteTime(quality.updatedAt)?quality.updatedAt:null,unit:key==='value'?String(row.unit||''):'',quality,row,usable,reason:row.duplicateConflict?'duplicate':mock?'mock':!quality.known?'unknown':!finiteTime(quality.updatedAt)?'noSourceTime':quality.stale?'cached':quality.precision==='unknown'?'precisionUnknown':quality.precision==='rounded'?'approximate':quality.precision};
 });
 const interval=finiteTime(expectedIntervalMs)?expectedIntervalMs:null,segments=[],gaps=[];let current=[];
 const flush=()=>{if(current.length)segments.push(current);current=[];};
 for(let i=0;i<observations.length;i++){
  const point=observations[i],previous=observations[i-1];
  // ★ 2026-12-04 18:19 SZ（用户令，二次修正）：
  //   用户原话："一直失败的时候，图表就不刷新，停留在最后取数的时候，
  //            而不是后面空出来一大段直线；中断之后取到数呢，按估算值补进去，
  //            把头（中止之前）和恢复之后的数据中间填进估算数据"
  //   ⇒ 正确语义：
  //     ① 失败点在渲染层不产生任何点（不画平线、不归零），线段自然停在最后真实点
  //     ② 断档后恢复时，在 gap 区间按首尾两点线性插值，把中间补上（estimated 标记）
  if(!point.usable){
   // 只记录断档，不 push 任何点 ⇒ 线停在最后一次真实取数处
   gaps.push({ts:point.ts,reason:point.reason});
   if(current.length)flush();
   continue;
  }
  const comparable=previous&&(key==='value'?point.quality.precision==='exact'&&previous.quality.precision==='exact'&&point.quality.source===previous.quality.source&&point.unit===previous.unit&&point.row.period===previous.row.period:comparableMetrics(previous.row,point.row,key));
  const continuous=interval&&previous?.usable&&!point.quality.stale&&!previous.quality.stale&&comparable&&point.ts-previous.ts<=interval*1.5;
  if(!continuous){flush();if(previous?.usable&&interval)gaps.push({from:previous.ts,to:point.ts,reason:point.ts-previous.ts>interval*1.5?'interval':'basis'});}
  current.push(point);
 }flush();
 // ★ 2026-12-04 18:19 SZ（用户令）：恢复取数后，把断档区间的中间值按首尾线性插值补上，
 //   使图表首尾相连、不出现突兀的大段空白。插值点标记 estimated=true，与实测点可区分。
 const patched=segments.map(segment=>{
  const out=[];
  for(let i=0;i<segment.length;i++){
   const point=segment[i],next=segment[i+1];
   out.push(point);
   if(!next||!interval)continue;
   const span=next.ts-point.ts;
   // 只在"超过 1.5 个采样间隔"的缺口处插值；正常相邻点不插
   if(span<=interval*1.5)continue;
   const steps=Math.max(1,Math.round(span/interval)-1);
   if(steps>120)continue;  // 缺口过长（>120 点）不插，避免图被稀释
   for(let k=1;k<=steps;k++){
    const ratio=k/(steps+1);
    out.push({ts:point.ts+span*ratio,value:point.value+(next.value-point.value)*ratio,
              estimated:true,usable:false,unit:point.unit,
              quality:{...point.quality,known:true,stale:false,precision:'estimated'}});
   }
  }
  return out;
 });
 return{observations,totalRecords:ordered.length,points:observations.filter(p=>p.usable),segments:patched,gaps,expectedIntervalMs:interval,invalidTimeCount,missingCount:observations.filter(p=>!p.usable).length+invalidTimeCount};
}

const styles=`.portal-monitoring{display:grid;gap:16px;min-width:0}.portal-monitoring h2,.portal-monitoring h3{margin:0 0 10px}.portal-monitoring p{overflow-wrap:anywhere}.pm-controls{display:flex;flex-wrap:wrap;align-items:end;gap:12px}.pm-controls label{display:grid;gap:5px;min-width:0;flex:1 1 145px}.pm-controls select{width:100%;min-width:0;min-height:42px;padding:9px 10px;border:1px solid var(--line,#ccd3dd);border-radius:10px;background:var(--card-2,#1b2940);color:var(--text,#edf2fa)}.pm-controls button{flex:0 0 auto}.pm-chart{width:100%;height:auto;max-height:380px;display:block;color:var(--accent,#4285d4)}.pm-chart text{fill:var(--muted,#65758b);font:12px sans-serif}.pm-chart .pm-grid{fill:none;stroke:var(--line,#ccd3dd);stroke-width:1}.pm-chart .pm-line{stroke:currentColor;stroke-width:2;fill:none}.pm-chart .pm-gap{fill:none;stroke:var(--warn,#ad7c2c);stroke-dasharray:4 4;opacity:.6}.pm-summary{display:flex;flex-wrap:wrap;gap:12px;font-size:13px;color:var(--muted,#65758b)}.pm-readout{display:block;min-height:2.8em;font-size:13px;overflow-wrap:anywhere}.pm-table{overflow:auto}.pm-table table{width:100%;border-collapse:collapse;min-width:560px;font-size:13px}.pm-table td,.pm-table th{padding:8px;text-align:left;border-bottom:1px solid var(--line,#ccd3dd)}.pm-list{display:grid;gap:10px;list-style:none;padding:0}.pm-item{border:1px solid var(--line,#ccd3dd);border-radius:12px;padding:12px;min-width:0;overflow-wrap:anywhere}.pm-item-head{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.pm-item button{margin-top:8px}.pm-item time{display:block}.pm-error{color:var(--danger,#ae3342)}.pm-heading{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center}.pm-subtle{color:var(--muted,#65758b);font-size:13px}@media(max-width:500px){.pm-controls{gap:8px}.pm-controls label{flex-basis:calc(50% - 8px)}.pm-controls label:first-child{flex-basis:100%}.pm-chart{min-height:220px}.pm-summary{gap:8px}}`;

export function mount(root,{api,getLanguage=()=> 'zh',getAccounts=()=>[],pollMs=30000,onAccountAction,confirm=confirmAction}={}){
 if(!root||typeof api!=='function')throw Error('Monitoring root and API are required');
 let accountId='',mode='account',metric='followers',videoId='',videoMetric='views',videos=[],hours=24,history=null,alerts=[],historyError='',alertError='',lastRead=null,busy=false,marking=false,active=false,disposed=false,generation=0,timer=null,controller=null,expandedClose=null;
 const language=()=>getLanguage(),t=key=>monitoringText(language(),key),local=value=>localizedText(String(value??''),language());
 const doc=root.ownerDocument||globalThis.document,win=doc?.defaultView||globalThis;
 const accounts=()=>{const a=getAccounts();return(Array.isArray(a)?a:[]).filter(row=>row&&typeof row.id==='string');};
 const account=()=>accounts().find(a=>a.id===accountId),time=value=>finiteTime(value)?new Date(value).toLocaleString(htmlLanguage(language())):t('unknown');
 const number=value=>typeof value==='number'&&Number.isFinite(value)?value.toLocaleString(htmlLanguage(language())):t('unknown');
 const unitText=value=>({次:t('unitTimes'),人:t('unitPeople'),枚:t('unitCoins'),元:t('unitCny')})[value]||value;
 const valueText=p=>p.usable?(p.quality.precision==='lower-bound'?'≥ ':['approximate','rounded'].includes(p.quality.precision)?'≈ ':'')+number(p.value)+(p.unit?' '+unitText(p.unit):''):t(p.reason);
 const metricLabel=()=>t(mode==='video'?videoMetric:metric),seriesKey=()=>mode==='video'?'value':metric;
 // 2026-12-12 01:52 SZ（T-098）：收藏/转发/评论是计数，单位是「次」，不是「人」。
 const seriesUnit=()=>mode==='video'?'':isEngagement(metric)?t('unitTimes'):t('unitPeople');
 const videoKeys=['views','likes','saves','shares','coins','comments','danmaku','charging'];
 // 2026-12-12 01:52 SZ（T-098）：账号模式此前只有 followers/paidUsers 两个下拉项，
 // 服务端 engagement 又整块不透出 ⇒ 抖音「卡片有 5 项、图只出 2 张」。
 // 这里放开 engagement 可作图指标；服务端已按同一白名单透出点值。
 const engagementKeys=['likes','saves','shares','comments','views','coins','danmaku','charging'];
 const accountMetrics=['followers','paidUsers',...engagementKeys];
 const isEngagement=key=>engagementKeys.includes(key);
 const visibleAlerts=()=>alerts.filter(a=>a.accountId===accountId);
 function stop(){clearTimeout(timer);timer=null;controller?.abort();controller=null;generation++;busy=marking=false;expandedClose?.();expandedClose=null;}
 function pause(){active=false;stop();}
 function clear(){pause();accountId='';videoId='';videos=[];history=null;alerts=[];historyError=alertError='';lastRead=null;root.replaceChildren();}
 function schedule(){clearTimeout(timer);if(active&&!disposed&&doc?.visibilityState!=='hidden')timer=setTimeout(()=>void refresh(),Math.max(5000,Math.min(300000,Number(pollMs)||30000)));}
 async function refresh(){
  if(!active||disposed||busy||marking)return;
  const chosen=account();if(!chosen){history=null;alerts=[];render();return;}
  clearTimeout(timer);controller?.abort();controller=new AbortController();const requestId=++generation,selected=accountId;
  const isCurrent=()=>active&&!disposed&&generation===requestId&&selected===accountId,options={signal:controller.signal,isCurrent,timeoutMs:15000};
  busy=true;historyError=alertError='';render();
  const loadHistory=async()=>{
   if(mode!=='video')return api('/api/portal/history/'+encodeURIComponent(selected)+'?hours='+hours,options);
   const list=await api('/api/portal/creator/videos/'+encodeURIComponent(selected),options);if(!isCurrent())return null;
   if(list.accountId!==selected||!Array.isArray(list.videos))throw Error('Invalid content list');videos=list.videos.filter(v=>typeof v?.id==='string');
   if(!videos.some(v=>v.id===videoId))videoId=videos[0]?.id||'';
   if(!videoId)return{accountId:selected,rows:[],hours,serverTime:list.serverTime,expectedIntervalMs:null};
   return api('/api/portal/creator/videos/'+encodeURIComponent(selected)+'/'+encodeURIComponent(videoId)+'/'+encodeURIComponent(videoMetric)+'?hours='+hours,options);
  };
  const results=await Promise.allSettled([loadHistory(),api('/api/portal/alerts?accountId='+encodeURIComponent(selected),options)]);
  if(!isCurrent())return;
  if(results.some(r=>r.status==='rejected'&&r.reason?.status===401)){clear();return;}
  const h=results[0],a=results[1];
  if(h.status==='fulfilled'&&Array.isArray(h.value?.rows)&&(!h.value.accountId||h.value.accountId===selected)){
   history=h.value;lastRead=Date.now();
  }else historyError=t('unavailable');
  if(a.status==='fulfilled'&&Array.isArray(a.value?.alerts))alerts=a.value.alerts.filter(row=>row&&typeof row.id==='string'&&row.accountId===selected);
  else alertError=t('unavailable');
  busy=false;render();
  if(results.some(r=>r.status==='rejected'&&[403,404].includes(r.reason?.status))){active=false;return;}
  schedule();
 }
 function open(id){if(disposed)return Promise.resolve();const all=accounts();const next=all.some(a=>a.id===id)?id:all.some(a=>a.id===accountId)?accountId:all[0]?.id||'';if(next!==accountId){stop();accountId=next;videoId='';videos=[];history=null;alerts=[];historyError=alertError='';lastRead=null;}active=true;render();return refresh();}
 function setAccount(id){if(!accounts().some(a=>a.id===id))return Promise.resolve();stop();accountId=id;videoId='';videos=[];history=null;alerts=[];lastRead=null;historyError=alertError='';active=true;return refresh();}
 async function markRead(ids){
  if(!active||busy||marking)return;
  const allowed=new Set(visibleAlerts().filter(a=>!a.read).map(a=>a.id)),selected=[...new Set(ids)].filter(id=>allowed.has(id));if(!selected.length)return;
  const savedAccount=accountId,savedGeneration=generation;
  clearTimeout(timer);marking=true;render();
  const pending=confirm(t('confirm'),{title:t('alerts'),confirmLabel:t('mark')});
  const dialog=doc?.getElementById?.('confirmDialog');if(dialog){const cancel=dialog.querySelector('[data-confirm-cancel]');if(cancel)cancel.textContent=t('cancel');dialog.setAttribute('translate','no');}
  const accepted=await pending;if(!active||savedAccount!==accountId||savedGeneration!==generation)return;
  if(!accepted){marking=false;render();schedule();return;}
  clearTimeout(timer);controller?.abort();controller=new AbortController();const requestId=++generation,isCurrent=()=>active&&!disposed&&requestId===generation&&savedAccount===accountId;
  marking=true;alertError='';render();
  try{const result=await api('/api/portal/alerts/read',{method:'POST',body:JSON.stringify({ids:selected}),signal:controller.signal,isCurrent,timeoutMs:15000});if(!isCurrent())return;if(result?.ok!==true||!Array.isArray(result.readIds))throw Error('Unconfirmed');const read=new Set(result.readIds.filter(id=>selected.includes(id)));alerts=alerts.map(a=>read.has(a.id)?{...a,read:true}:a);if(read.size!==selected.length)alertError=t('readFailed');}
  catch(error){if(!isCurrent())return;if(error.status===401){clear();return;}alertError=t('readFailed');}
  finally{if(isCurrent()){marking=false;render();schedule();}}
 }
 function draw(series){
  if(!series.points.length)return `<p class="hint" data-pm-trend-empty>${t(series.observations.length?'noValid':'empty')}</p>`;
  if(mode==='video'){
   const width=Math.max(280,Math.min(900,(root.clientWidth||720)-40)),height=width<500?260:290,model=trendModel(series.points,{width,height}),x=ts=>model.x(Math.min(model.end,Math.max(model.start,ts))),stamp=p=>`${t('sampleTime')}: ${time(p.ts)} · ${t('sourceTime')}: ${time(p.sourceUpdatedAt)} · ${metricLabel()}: ${valueText(p)} · ${t(p.reason)}`;
   return `<svg class="pm-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(metricLabel()+' · '+t('sampleTime'))}">${model.yTicks.map(v=>`<path class="pm-grid" d="M${model.left} ${model.y(v)}H${model.right}"/><text x="${model.left-8}" y="${model.y(v)+4}" text-anchor="end">${esc(number(v))}</text>`).join('')}<path class="pm-grid" d="M${model.left} ${model.top}V${model.bottom}H${model.right}"/>${model.times.map((ts,i)=>`<text x="${x(ts)}" y="${model.bottom+22}" text-anchor="${i===0?'start':i===model.times.length-1?'end':'middle'}">${esc(monitoringAxisTime(ts,model.start,model.end,language()))}</text>`).join('')}<text x="${model.left}" y="20">${esc(metricLabel())}</text><text x="${width/2}" y="${height-10}" text-anchor="middle">${esc(t('sampleTime'))}</text>${series.gaps.filter(g=>finiteTime(g.ts)&&g.ts>=model.start&&g.ts<=model.end).map(g=>`<path class="pm-gap" data-pm-gap d="M${x(g.ts)} ${model.top}V${model.bottom}"/>`).join('')}${series.segments.filter(s=>s.length>1).map(segment=>`<path class="pm-line" data-pm-segment d="${smoothPath(segment,p=>x(p.ts),p=>model.y(p.value))}"/>`).join('')}${series.points.map((p,i)=>`<circle tabindex="0" data-pm-point="${i}" data-ts="${p.ts}" data-value="${p.value}" data-readout="${esc(stamp(p))}" aria-label="${esc(stamp(p))}" cx="${x(p.ts)}" cy="${model.y(p.value)}" r="${p.quality.precision==='exact'?4:5}" fill="${p.quality.precision==='exact'&&!p.quality.stale?'currentColor':'var(--card,#111b2b)'}" stroke="currentColor" stroke-width="2"><title>${esc(stamp(p))}</title></circle>`).join('')}</svg><output class="pm-readout" data-pm-readout aria-live="polite">${esc(stamp(series.points.at(-1)))}</output>`;
  }
  return portalTrendPreview(series,metricLabel(),{document:doc,unit:seriesUnit(),emptyText:t('empty'),qualityLabel:point=>t(point.reason),attributes:'data-pm-expand data-portal-original-trend'});
 }
 function openExpanded(trigger){
  if(!history||!active||!account())return;
  expandedClose?.();const series=monitoringSeries(history.rows,seriesKey(),{expectedIntervalMs:history.expectedIntervalMs,maxRecords:1000});
  if(mode==='video'){const request=generation;void import('./portal-monitoring-chart.js').then(({openMonitoringChart})=>{if(request!==generation||!active||mode!=='video'||!trigger.isConnected)return;expandedClose=openMonitoringChart({document:doc,series,label:(account().name||account().uid||accountId)+' · '+(videos.find(v=>v.id===videoId)?.title||videoId)+' · '+metricLabel(),metricLabel:metricLabel(),language:language(),trigger,
   readAt:t('lastRead')+': '+time(lastRead),copy:Object.fromEntries(['close','play','pause','previous','next','seek','speed','playbackNote','zoom','loading','loadFailed','empty','gaps','intervalUnknown'].map(key=>[key,t(key)])),
   formatPoint:p=>`${t('sampleTime')}: ${time(p.ts)} · ${t('sourceTime')}: ${time(p.sourceUpdatedAt)} · ${metricLabel()}: ${valueText(p)} · ${t(p.reason)}`});}).catch(()=>{});}
  else expandedClose=openPortalTrend({document:doc,series,label:(account().name||account().uid||accountId)+' · '+metricLabel(),axisLabel:metricLabel(),unit:seriesUnit(),trigger,
   note:t(series.expectedIntervalMs?'gaps':'intervalUnknown'),copy:Object.fromEntries(['play','pause','previous','next','seek','speed','playbackNote','empty'].map(key=>[key,t(key)])),
   qualityLabel:p=>t(p.reason),formatPoint:p=>`${t('sampleTime')}: ${time(p.ts)} · ${t('sourceTime')}: ${time(p.sourceUpdatedAt)} · ${metricLabel()}: ${valueText(p)} · ${t(p.reason)}`});
 }
 function render(){
  if(disposed||!active)return;const all=accounts();root.classList.add('portal-monitoring');root.setAttribute('translate','no');root.setAttribute('aria-busy',String(busy||marking));
  const rows=Array.isArray(history?.rows)?history.rows:[],series=monitoringSeries(rows,seriesKey(),{expectedIntervalMs:history?.expectedIntervalMs,maxRecords:1000});
  const currentMetric=mode==='video'?'value':metric,currentSnapshot=mode==='video'?rows.at(-1):account()?.latest;
  const state=portalMetricState({account:account(),snapshot:currentSnapshot,metric:currentMetric,historyCount:history?rows.length:null,contentLinked:mode==='video'&&history?!!videoId:null});
  const stateNotice=account()?`<p class="pm-subtle" data-pm-state="${esc(state.state)}">${esc(portalMetricStateText(state.state,language()))}</p><p class="pm-subtle" data-pm-source-time>${esc(t('sourceTime'))}: ${esc(state.sourceUpdatedAt?time(state.sourceUpdatedAt):portalMetricStateText('source-unknown',language()))}</p>`:'';
  const needs=all.filter(a=>accountNeedsAttention(a));
  const alertsShown=visibleAlerts(),unread=alertsShown.filter(a=>!a.read);
  const stateReason=a=>a.latest?.verificationRequired||a.latest?.authState?.state==='verification-required'?'verification':a.latest?.loginRequired?'login':a.latest?.error||a.latest?.status==='unknown'?'failure':'data';
  const stateLabel=a=>{const value=portalMetricState({account:a}).state;return ['paused','authorization-expired','permission-denied','verification','sign-in-required','read-failed'].includes(value)?portalMetricStateText(value,language()):t(stateReason(a));};
  root.innerHTML=`<style>${styles}</style><section class="card"><h2>${esc(t('title'))}</h2><p class="hint">${esc(t('note'))}</p><div class="pm-controls"><label><span>${esc(t('kind'))}</span><select data-pm-mode><option value="account" ${mode==='account'?'selected':''}>${esc(t('accountMetrics'))}</option><option value="video" ${mode==='video'?'selected':''}>${esc(t('videoMetrics'))}</option></select></label><label><span>${esc(t('account'))}</span><select data-pm-account ${!all.length?'disabled':''}>${all.map(a=>`<option value="${esc(a.id)}" ${a.id===accountId?'selected':''}>${esc(a.name||a.uid||a.id)}</option>`).join('')}</select></label>${mode==='video'?`<label><span>${esc(t('video'))}</span><select data-pm-video ${!videos.length?'disabled':''}>${videos.length?videos.map(v=>`<option value="${esc(v.id)}" ${v.id===videoId?'selected':''}>${esc(v.title||v.id)}</option>`).join(''):`<option>${esc(t('noVideos'))}</option>`}</select></label>`:''}<label><span>${esc(t('metric'))}</span><select data-pm-metric>${(mode==='video'?videoKeys:accountMetrics).map(k=>`<option value="${k}" ${(mode==='video'?videoMetric:metric)===k?'selected':''}>${esc(t(k))}</option>`).join('')}</select></label><label><span>${esc(t('window'))}</span><select data-pm-hours>${[[24,'h24'],[168,'d7'],[720,'d30']].map(([h,key])=>`<option value="${h}" ${hours===h?'selected':''}>${esc(t(key))}</option>`).join('')}</select></label><button type="button" class="secondary" data-pm-refresh ${busy||marking||!all.length?'disabled':''}>${esc(t(busy?'loading':'refresh'))}</button></div>${!all.length?`<p>${esc(t('noAccounts'))}</p>`:''}<p class="pm-error" role="status">${esc(historyError)}</p>${stateNotice}${history?`<div class="pm-summary"><span>${esc(t('samples'))}: ${series.points.length}/${series.observations.length}</span><span>${esc(t('missing'))}: ${series.missingCount}</span><span>${esc(t('gapCount'))}: ${series.gaps.length}</span><span>${esc(t('lastRead'))}: ${esc(time(lastRead))}</span><span>${esc(t('serverTime'))}: ${esc(time(history.serverTime))}</span></div>${draw(series)}<p class="pm-subtle">${esc(t(series.expectedIntervalMs?'gaps':'intervalUnknown'))}</p>${series.points.length<2?`<p class="hint">${esc(t('insufficient'))}</p>`:''}${mode==='video'?`<p class="hint">${esc(t(videos.length?'videoLimit':'noVideos'))}</p>`:''}${rows.length>200&&mode!=='video'?`<p class="hint">${esc(t('displayLimit'))}</p>`:''}<details><summary>${esc(t('table'))} (${Math.min(series.observations.length,200)})</summary><div class="pm-table"><table><thead><tr>${['sampleTime','sourceTime','metric','quality','source'].map(k=>`<th>${esc(k==='metric'?metricLabel():t(k))}</th>`).join('')}</tr></thead><tbody>${series.observations.slice(-200).reverse().map(p=>`<tr><td>${esc(time(p.ts))}</td><td>${esc(time(p.sourceUpdatedAt))}</td><td>${esc(valueText(p))}</td><td>${esc(t(p.reason))}</td><td>${esc(p.quality.source||t('unknown'))}</td></tr>`).join('')}</tbody></table></div></details>`:busy?`<p>${esc(t('loading'))}</p>`:''}</section><section class="card"><h3>${esc(t('attention'))} (${needs.length})</h3><p class="hint">${esc(t('attentionNote'))}</p>${needs.length?`<ul class="pm-list">${needs.map(a=>`<li class="pm-item"><strong>${esc(a.name||a.uid||a.id)}</strong><p>${esc(stateLabel(a))}</p><p class="pm-subtle">${esc(t('sampleTime'))}: ${esc(time(a.latest?.ts))}</p><button type="button" class="secondary" data-pm-inspect="${esc(a.id)}">${esc(t('inspect'))}</button></li>`).join('')}</ul>`:`<p>${esc(t('noneAttention'))}</p>`}</section><section class="card"><div class="pm-heading"><h3>${esc(t('alerts'))} (${unread.length} ${esc(t('unread'))})</h3><button type="button" class="secondary" data-pm-read-all ${!unread.length||marking||busy?'disabled':''}>${esc(t('markAll'))}</button></div><p class="pm-error" role="status">${esc(alertError)}</p>${alertsShown.length?`<ul class="pm-list">${alertsShown.map(a=>`<li class="pm-item" data-pm-alert="${esc(a.id)}"><div class="pm-item-head"><strong>${esc(copy[a.type]?t(a.type):local(a.title||t('alerts')))}</strong><span>${esc(t(a.read?'read':'unread'))}</span></div><p>${esc(local(a.message||a.text||''))}</p><time class="pm-subtle">${esc(time(a.createdAt||a.ts))}</time>${a.read?'':`<button type="button" class="secondary" data-pm-read="${esc(a.id)}" ${marking||busy?'disabled':''}>${esc(t('mark'))}</button>`}</li>`).join('')}</ul>`:`<p>${esc(t('noneAlerts'))}</p>`}</section>`;
   if((mode==='video'||!series?.points.length)&&series?.observations.length){const chart=root.querySelector('.pm-chart')||root.querySelector('[data-pm-trend-empty]'),button=doc.createElement('button');button.type='button';button.className='secondary';button.dataset.pmExpand='';button.textContent=t('expand');chart?.insertAdjacentElement('afterend',button);}
  }
  const click=event=>{const target=event.target.closest?.('button');if(!target||!root.contains(target)||target.disabled)return;if(target.hasAttribute('data-pm-expand'))openExpanded(target);if(target.hasAttribute('data-pm-refresh'))void refresh();if(target.hasAttribute('data-pm-read'))void markRead([target.dataset.pmRead]);if(target.hasAttribute('data-pm-read-all'))void markRead(visibleAlerts().filter(a=>!a.read).map(a=>a.id));if(target.hasAttribute('data-pm-inspect')){const id=target.dataset.pmInspect;if(onAccountAction)onAccountAction(id);else void setAccount(id);}};
 const change=event=>{
  if(event.target.matches('[data-pm-account]'))void setAccount(event.target.value);
  if(event.target.matches('[data-pm-mode]')){stop();mode=event.target.value==='video'?'video':'account';history=null;lastRead=null;active=true;void refresh();}
  if(event.target.matches('[data-pm-video]')&&videos.some(v=>v.id===event.target.value)){stop();videoId=event.target.value;history=null;lastRead=null;active=true;void refresh();}
  if(event.target.matches('[data-pm-metric]')){expandedClose?.();expandedClose=null;if(mode==='video'){videoMetric=videoKeys.includes(event.target.value)?event.target.value:'views';stop();history=null;lastRead=null;active=true;void refresh();}else{metric=event.target.value==='paidUsers'?'paidUsers':'followers';render();}}
  if(event.target.matches('[data-pm-hours]')){hours=[24,168,720].includes(Number(event.target.value))?Number(event.target.value):24;stop();active=true;history=null;void refresh();}
 };
 const point=event=>{const element=event.target.closest?.('[data-pm-point]');if(element&&root.contains(element)){const output=root.querySelector('[data-pm-readout]');if(output)output.textContent=element.dataset.readout;}};
 const visibility=()=>{if(!active)return;if(doc.visibilityState==='hidden'){clearTimeout(timer);timer=null;}else void refresh();};
 root.addEventListener('click',click);root.addEventListener('change',change);root.addEventListener('pointerover',point);root.addEventListener('focusin',point);doc?.addEventListener?.('visibilitychange',visibility);
 const expired=()=>clear(),resize=()=>{if(active)render();};win?.addEventListener?.('zanthos-session-expired',expired);win?.addEventListener?.('resize',resize);
 function destroy(){clear();disposed=true;root.removeEventListener('click',click);root.removeEventListener('change',change);root.removeEventListener('pointerover',point);root.removeEventListener('focusin',point);doc?.removeEventListener?.('visibilitychange',visibility);win?.removeEventListener?.('zanthos-session-expired',expired);win?.removeEventListener?.('resize',resize);}
 return{open,setAccount,refresh,render,pause,clear,destroy};
}
