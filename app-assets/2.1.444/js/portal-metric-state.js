import {isPlatformWithoutPaidUsers} from './metric-quality.js';

const words={
 'platform-unsupported':['平台未提供此指标','平台未提供此指標','The platform does not provide this metric','Nền tảng không cung cấp chỉ số này'],
 'not-enabled':['该账号未开通此指标对应功能','此帳號未開通此指標對應功能','This account has not enabled the feature for this metric','Tài khoản chưa bật tính năng tương ứng với chỉ số này'],
 'auth-required':['需创作者后台授权；当前采集器尚未接入付费读数','需創作者後台授權；目前擷取器尚未接入付費讀數','Creator dashboard authorization is required; paid-user collection is not implemented yet','Cần quyền truy cập bảng điều khiển nhà sáng tạo; chưa triển khai thu thập số người dùng trả phí'],
 'content-unlinked':['尚未关联可核对的作品','尚未關聯可核對的作品','No verifiable content item is linked','Chưa liên kết tác phẩm có thể kiểm chứng'],
 paused:['采集已暂停；保留已有读数','擷取已暫停；保留既有讀數','Collection is paused; saved readings are retained','Đã tạm dừng thu thập; giữ nguyên số đo đã lưu'],
 'authorization-expired':['授权已过期；需重新完成官方登录','授權已過期；需重新完成官方登入','Authorization has expired; official sign-in is required again','Quyền truy cập đã hết hạn; cần đăng nhập lại trên nền tảng'],
 'permission-denied':['当前授权没有此项权限','目前授權沒有此項權限','The current authorization lacks this permission','Quyền truy cập hiện tại không có quyền cho mục này'],
 zero:['已取得真实零值（0）','已取得真實零值（0）','A measured zero (0) was received','Đã nhận được số đo bằng không (0)'],
 'no-history':['当前范围尚无历史记录','目前範圍尚無歷史記錄','No historical records in this window yet','Chưa có bản ghi lịch sử trong khoảng này'],
 verification:['需要本人完成官方验证','需要本人完成官方驗證','The account holder must complete official verification','Chủ tài khoản cần hoàn tất xác minh chính thức'],
 'sign-in-required':['尚未完成官方登录','尚未完成官方登入','Official sign-in has not been completed','Chưa hoàn tất đăng nhập chính thức'],
 'read-failed':['本次读取失败；保留已有读数与来源时间','本次讀取失敗；保留既有讀數與來源時間','This read failed; saved readings and source times are retained','Lần đọc này thất bại; giữ số đo và thời gian nguồn đã lưu'],
 missing:['尚未取得此指标，未补零','尚未取得此指標，未補零','This metric is unavailable; no zero was filled in','Chưa có chỉ số này; không điền giá trị 0'],
 available:['已保存读数；以来源时间为准','已儲存讀數；以來源時間為準','Saved reading; use its source update time','Số đo đã lưu; đối chiếu thời gian cập nhật nguồn'],
 'source-unknown':['来源更新时间未知','來源更新時間未知','Source update time is unknown','Chưa biết thời gian cập nhật nguồn'],
};
export const portalMetricStateText=(state,language='zh')=>words[state]?.[{zh:0,'zh-TW':1,en:2,vi:3}[language]??0]||words.missing[{zh:0,'zh-TW':1,en:2,vi:3}[language]??0];
const timestamp=value=>typeof value==='number'&&Number.isFinite(value)&&value>0?value:null;
/** Only explicit source evidence is a source time. Never substitute snapshot/read time. */
export function portalMetricSourceTime(snapshot,metric='followers'){
 const quality=snapshot?.metricQuality?.[metric];
 return timestamp(quality&&Object.hasOwn(quality,'updatedAt')?quality.updatedAt:snapshot?.sourceUpdatedAt);
}
/** Saved originals are not rewritten; platform-absent XHS paid projections are null. */
export function portalMetricState({account={},snapshot=account?.latest,metric='followers',historyCount=null,contentLinked=null}={}){
 const s=snapshot||{},auth=s.authState?.state,raw=s[metric],quality=s.metricQuality?.[metric],known=typeof raw==='number'&&Number.isFinite(raw)&&raw>=0&&(metric==='value'||Number.isSafeInteger(raw))&&!s.mocked&&s.source!=='mock'&&quality?.source!=='mock'&&!['missing','mock'].includes(quality?.precision),sourceUpdatedAt=portalMetricSourceTime(s,metric);
 let state;
 const unsupportedXhs=metric==='paidUsers'&&(account.platform||s.platform)==='xiaohongshu';
 if(unsupportedXhs||metric==='paidUsers'&&(s.memberStatus==='platform-unsupported'||isPlatformWithoutPaidUsers(account)))state='platform-unsupported';
 else if(metric==='paidUsers'&&s.memberStatus==='not-enabled')state='not-enabled';
 else if(contentLinked===false)state='content-unlinked';
 else if(account.enabled===false)state='paused';
 else if(s.sessionExpired===true||auth==='expired'||s.authRecovery?.state==='expired')state='authorization-expired';
 else if(s.permissionDenied===true||s.accessDenied===true||auth==='permission-denied'||s.status==='permission-denied')state='permission-denied';
 else if(s.verificationRequired===true||auth==='verification-required')state='verification';
 else if(s.loginRequired===true||['signed-out','login-incomplete'].includes(auth))state='sign-in-required';
 else if(s.ok===false||s.error)state='read-failed';
 else if(historyCount===0)state='no-history';
 else if(known&&raw===0&&s.metricQuality?.[metric]?.precision==='exact')state='zero';
 else state=known?'available':'missing';
 return {state,value:unsupportedXhs?null:known?raw:null,sourceUpdatedAt:unsupportedXhs?null:sourceUpdatedAt,snapshotAt:timestamp(s.ts),zeroFilled:false};
}
