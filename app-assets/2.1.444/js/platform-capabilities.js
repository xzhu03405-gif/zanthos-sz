/** Product metric contract. A basic reader session never proves ownership of the monitored target. */
const CREATOR_PAGE_PLATFORMS=new Set(['bilibili','douyin','kuaishou','xiaohongshu','youtube','tiktok']);
export const PLATFORM_METRIC_CAPABILITIES=Object.freeze(Object.fromEntries(Object.entries({
 bilibili:'supported',douyin:'supported',kuaishou:'supported',youtube:'supported',
 xiaohongshu:'unsupported',tiktok:'unsupported',facebook:'unsupported',instagram:'unsupported',zalo:'unsupported',weibo:'unsupported',
}).map(([platform,paidUsers])=>[platform,Object.freeze({paidUsers,basicLogin:true,
 ownerLogin:paidUsers==='supported',creatorPageAvailable:CREATOR_PAGE_PLATFORMS.has(platform)})])));
export function platformMetricCapabilities(platform){
 return PLATFORM_METRIC_CAPABILITIES[platform]??Object.freeze({paidUsers:'unknown',basicLogin:false,ownerLogin:false,creatorPageAvailable:false});
}
export const supportsOwnerLogin=platform=>platformMetricCapabilities(platform).ownerLogin===true;
export const supportsCreatorPage=platform=>platformMetricCapabilities(platform).creatorPageAvailable===true;
