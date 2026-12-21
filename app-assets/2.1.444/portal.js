import {portalMetricState,portalMetricStateText} from './js/portal-metric-state.js';
import {htmlLanguage,localizedText,normalizeLanguage} from './js/locales/translate.js';
import {transitionView} from './js/view-motion.js';
import {startLaunchIntro} from './js/launch-intro.js';
import {weiboUidInput} from './js/weibo-target.js';
import {createVideoSyncController,videoSyncText} from './js/video-sync.js';
import {createPortalFullWorkspace} from './js/portal-full-workspace.js';
import {mount as mountMonitoring} from './js/portal-monitoring.js';
import {mountServerConnectionPanel} from './js/server-connection-panel.js';
import {mountPortalDevice} from './js/portal-device-workspace.js';
import {setLanguage as setSharedLanguage} from './js/ui-preferences.js';
import {confirmAction} from './js/confirmation.js';
import {createPortalAudit} from './js/portal-audit.js';
import {workspaceCopy} from './js/portal-workspace-copy.js';
import {portalAccountState,accountExportRows,accountCsv,downloadBlob} from './js/portal-workspace-data.js';

const zh={
 workspace:'ZANTHOS自媒体运营站',logout:'退出',scanLogin:'创作者登录',overview:'运营概览',navData:'数据',navAccounts:'账号',navVideos:'视频',navBenchmark:'对标',navAI:'AI',hello:'管理你的自媒体账号',addOwn:'+ 添加运营中账号',own:'运营中账号',benchmark:'对标账号',loading:'正在读取账号数据…',platform:'平台',name:'展示名称',accountId:'平台账号',tags:'分类标签',enabled:'启用自动监测',cancel:'取消',save:'保存',addBenchmark:'+ 添加对标账号',followers:'粉丝 / 订阅',members:'会员',accounts:'运营账号',benchmarks:'对标账号',notCollected:'尚未取得',healthy:'正常',pending:'待首次采集',attention:'需处理',refresh:'刷新',refreshAll:'刷新数据',lastRefresh:'刷新于 {time}',notRefreshed:'待刷新',edit:'编辑',remove:'删除',confirmDelete:'确定删除这个账号？',saved:'已保存',deleted:'已删除',refreshed:'已提交服务器采集',refreshStarted:'已提交服务器批量采集',quota:'已使用 {used} / {max}',empty:'这里还没有账号。',updated:'更新',addTitle:'添加账号',editTitle:'编辑账号',sourceFast:'快速公开数据',sourceOfficial:'官方授权数据',sourceOther:'其他已核验来源',serverQueued:'服务器排队',serverCollecting:'服务器采集中',serverFresh:'服务器数据已更新',serverBackoff:'服务器退避等待',serverAwaitingAdmin:'等待管理员验证',
 compliance:'越南数据合规',complianceTitle:'越南数据合规中心',complianceIntro:'记录数据用途、保存期限、存储区域、跨境安排和用户请求。',controllerName:'数据控制方名称',contactEmail:'隐私联系邮箱',storageRegion:'主要存储区域',regionVietnam:'越南',regionSingapore:'新加坡',regionOther:'其他（须另行记录）',retentionDays:'在线保存天数',crossBorder:'跨境传输',transferNone:'不跨境',transferDocumented:'已记录依据与接收方',purposes:'数据处理用途',purposeMonitoring:'账号监测',purposeAnalysis:'内容分析',purposeReporting:'报告导出',purposeBenchmarking:'对标分析',publicOnly:'默认只采集公开账号和公开内容',adEvidence:'商业内容须保存广告主、产品依据和披露记录',consent:'已向客户说明处理目的、保存期限、接收方与权利入口',saveCompliance:'保存合规记录',rightsTitle:'数据权利请求',requestAccess:'访问',requestExport:'导出',requestCorrect:'更正',requestDelete:'删除',requestWithdraw:'撤回同意',recordRequest:'登记请求',optionalNote:'备注（可选）',complianceSaved:'合规记录已保存',requestSaved:'请求已登记',noRequests:'尚无数据权利请求',
 accountStatus:'账号状态',recentAccounts:'最近监测账号',viewAll:'查看全部',manageAccounts:'账号管理',videoCenter:'视频数据中心',videoAnalysis:'单条作品表现',videoIntro:'按真实作品数据查看触达、留存、互动与转粉线索。',aiOperations:'AI 智能运营',creatorAdvice:'创作者优化意见',operationsIntro:'只根据当前账号的真实数据和作品样本生成，不套用固定账号模板。',profile:'设置',preferences:'界面、账号与连接',appearance:'显示主题',darkTheme:'星夜深色',lightTheme:'云昼浅色',language:'界面语言',languageSaved:'选择后自动保存。',signedInAccount:'当前登录账号',accountSecurity:'修改登录密码',serverConnection:'服务器连接',changeServer:'更换服务器',openCompliance:'打开合规中心',noVideos:'该账号尚未取得可核验的作品数据。完成首次作品同步后，这里会显示真实指标。',samples:'样本',published:'发布',reach:'触达',interaction:'互动',conversion:'转粉',retention:'留存',views:'播放',likes:'点赞',saves:'收藏',shares:'转发',comments:'评论',follows:'涨粉',metricUnavailable:'平台未提供该指标',topVideo:'当前高表现作品',topVideoAdvice:'优先复盘这条作品的选题、开头和包装，并用相近发布时长的数据比较下一条作品。',accountTrend:'账号趋势',trendUp:'当前周期粉丝呈增长趋势。',trendFlat:'当前周期粉丝变化不明显，需要结合作品更新频率判断。',trendUnknown:'历史样本不足，暂不下结论。',dataAttention:'数据完整性',dataHealthy:'当前账号基础数据已正常取得。',dataNeedsAction:'当前账号仍有登录、验证或采集问题，请先处理后再依据数据决策。',contentFocus:'下一步内容动作',contentFromTop:'围绕当前最高播放作品的主题做一个更小切口版本，并保留其有效包装元素。',contentNoSample:'先完成至少一条作品数据同步，再生成基于证据的内容建议。',basis:'依据',historyPoints:'历史样本 {count} 条',videoSamples:'作品样本 {count} 条',selectAccount:'选择账号',healthAccounts:'正常账号',needsAttention:'需处理账号'
};
const en={
 workspace:'ZANTHOS Creator Workstation',logout:'Sign out',scanLogin:'Collection connection',overview:'Operations overview',navData:'Data',navAccounts:'Accounts',navVideos:'Videos',navBenchmark:'Compare',navAI:'AI',hello:'Manage your creator accounts',addOwn:'+ Add managed account',own:'Managed accounts',benchmark:'Benchmark accounts',loading:'Loading account data…',platform:'Platform',name:'Display name',accountId:'Platform account',tags:'Tags',enabled:'Enable automatic monitoring',cancel:'Cancel',save:'Save',addBenchmark:'+ Add benchmark account',followers:'Followers / subscribers',members:'Members',accounts:'Managed accounts',benchmarks:'Benchmarks',notCollected:'Not collected',healthy:'Healthy',pending:'Awaiting collection',attention:'Needs attention',refresh:'Refresh',refreshAll:'Refresh data',lastRefresh:'Refreshed {time}',notRefreshed:'Not refreshed',edit:'Edit',remove:'Remove',confirmDelete:'Remove this account?',saved:'Saved',deleted:'Removed',refreshed:'Submitted to the server queue',refreshStarted:'Submitted batch collection to the server',quota:'Used {used} / {max}',empty:'No accounts here yet.',updated:'Updated',addTitle:'Add account',editTitle:'Edit account',sourceFast:'Fast public data',sourceOfficial:'Authorized official data',sourceOther:'Other verified source',serverQueued:'Queued on server',serverCollecting:'Collecting on server',serverFresh:'Server data is current',serverBackoff:'Server retry scheduled',serverAwaitingAdmin:'Awaiting administrator verification',
 compliance:'Vietnam compliance',complianceTitle:'Vietnam data compliance center',complianceIntro:'Record purposes, retention, storage region, cross-border arrangements, and data-subject requests.',controllerName:'Data controller',contactEmail:'Privacy contact email',storageRegion:'Primary storage region',regionVietnam:'Vietnam',regionSingapore:'Singapore',regionOther:'Other (document separately)',retentionDays:'Online retention in days',crossBorder:'Cross-border transfer',transferNone:'No cross-border transfer',transferDocumented:'Basis and recipient documented',purposes:'Processing purposes',purposeMonitoring:'Account monitoring',purposeAnalysis:'Content analysis',purposeReporting:'Report export',purposeBenchmarking:'Benchmark analysis',publicOnly:'Collect public accounts and public content by default',adEvidence:'Keep advertiser, product evidence, and disclosure records for commercial content',consent:'The client has been informed of purposes, retention, recipients, and rights',saveCompliance:'Save compliance record',rightsTitle:'Data-subject requests',requestAccess:'Access',requestExport:'Export',requestCorrect:'Correction',requestDelete:'Deletion',requestWithdraw:'Withdraw consent',recordRequest:'Record request',optionalNote:'Optional note',complianceSaved:'Compliance record saved',requestSaved:'Request recorded',noRequests:'No data-subject requests',
 accountStatus:'Account status',recentAccounts:'Recently monitored accounts',viewAll:'View all',manageAccounts:'Account management',videoCenter:'Video data center',videoAnalysis:'Individual video performance',videoIntro:'Use verified video data to assess reach, retention, interaction, and follower conversion.',aiOperations:'AI operations',creatorAdvice:'Creator optimization advice',operationsIntro:'Generated only from this account’s verified data and video samples, without a repeated account template.',profile:'Settings',preferences:'Interface, account, and connection',appearance:'Display theme',darkTheme:'Night theme',lightTheme:'Day theme',language:'Interface language',languageSaved:'Changes are saved automatically.',signedInAccount:'Signed-in account',accountSecurity:'Change sign-in password',serverConnection:'Server connection',changeServer:'Change server',openCompliance:'Open compliance center',noVideos:'No verified video data is available for this account. Real metrics will appear after the first video sync.',samples:'Samples',published:'Published',reach:'Reach',interaction:'Interaction',conversion:'Follower conversion',retention:'Retention',views:'Views',likes:'Likes',saves:'Saves',shares:'Shares',comments:'Comments',follows:'New followers',metricUnavailable:'Not provided by the platform',topVideo:'Current top-performing video',topVideoAdvice:'Review this video’s topic, opening, and packaging, then compare the next video at a similar age.',accountTrend:'Account trend',trendUp:'Followers increased during the current period.',trendFlat:'Follower movement is limited; review it together with posting frequency.',trendUnknown:'There are not enough historical samples to draw a conclusion.',dataAttention:'Data completeness',dataHealthy:'The account’s core data is available.',dataNeedsAction:'Login, verification, or collection still needs attention. Resolve it before making a data-based decision.',contentFocus:'Next content action',contentFromTop:'Create a narrower follow-up to the highest-viewed video and retain its effective packaging elements.',contentNoSample:'Sync at least one video before generating evidence-based content advice.',basis:'Basis',historyPoints:'{count} history samples',videoSamples:'{count} video samples',selectAccount:'Select account',healthAccounts:'Healthy accounts',needsAttention:'Accounts needing attention'
};
const vi={
 workspace:'Trạm vận hành ZANTHOS',logout:'Đăng xuất',scanLogin:'Kết nối thu thập',overview:'Tổng quan vận hành',navData:'Dữ liệu',navAccounts:'Tài khoản',navVideos:'Video',navBenchmark:'Đối chiếu',navAI:'AI',hello:'Quản lý các tài khoản nội dung của bạn',addOwn:'+ Thêm tài khoản đang vận hành',own:'Tài khoản đang vận hành',benchmark:'Tài khoản đối chiếu',loading:'Đang tải dữ liệu tài khoản…',platform:'Nền tảng',name:'Tên hiển thị',accountId:'Tài khoản trên nền tảng',tags:'Nhãn phân loại',enabled:'Bật giám sát tự động',cancel:'Hủy',save:'Lưu',addBenchmark:'+ Thêm tài khoản đối chiếu',followers:'Người theo dõi / đăng ký',members:'Thành viên trả phí',accounts:'Tài khoản vận hành',benchmarks:'Tài khoản đối chiếu',notCollected:'Chưa thu thập được',healthy:'Bình thường',pending:'Chờ lần thu thập đầu tiên',attention:'Cần xử lý',refresh:'Làm mới',refreshAll:'Làm mới dữ liệu',lastRefresh:'Làm mới lúc {time}',notRefreshed:'Chưa làm mới',edit:'Chỉnh sửa',remove:'Xóa',confirmDelete:'Xóa tài khoản này?',saved:'Đã lưu',deleted:'Đã xóa',refreshed:'Đã gửi yêu cầu thu thập lên máy chủ',refreshStarted:'Đã gửi yêu cầu thu thập hàng loạt lên máy chủ',quota:'Đã dùng {used} / {max}',empty:'Chưa có tài khoản trong mục này.',updated:'Cập nhật',addTitle:'Thêm tài khoản',editTitle:'Chỉnh sửa tài khoản',sourceFast:'Dữ liệu công khai được thu thập nhanh',sourceOfficial:'Dữ liệu chính thức đã được cấp quyền',sourceOther:'Nguồn khác đã được xác minh',serverQueued:'Đang xếp hàng trên máy chủ',serverCollecting:'Máy chủ đang thu thập',serverFresh:'Dữ liệu máy chủ đã cập nhật',serverBackoff:'Máy chủ đang chờ thử lại',serverAwaitingAdmin:'Đang chờ quản trị viên xác minh',
 compliance:'Tuân thủ dữ liệu Việt Nam',complianceTitle:'Trung tâm tuân thủ dữ liệu tại Việt Nam',complianceIntro:'Ghi nhận mục đích, thời hạn và khu vực lưu trữ, việc chuyển dữ liệu ra nước ngoài và yêu cầu của Chủ Thể Dữ Liệu.',controllerName:'Tên Bên Kiểm Soát Dữ Liệu Cá Nhân',contactEmail:'Email liên hệ về quyền riêng tư',storageRegion:'Khu vực lưu trữ chính',regionVietnam:'Việt Nam',regionSingapore:'Singapore',regionOther:'Khu vực khác (cần ghi nhận riêng)',retentionDays:'Số ngày lưu trữ trực tuyến',crossBorder:'Chuyển dữ liệu cá nhân ra nước ngoài',transferNone:'Không chuyển dữ liệu cá nhân ra nước ngoài',transferDocumented:'Đã ghi nhận căn cứ và bên nhận dữ liệu',purposes:'Mục đích xử lý dữ liệu',purposeMonitoring:'Giám sát tài khoản',purposeAnalysis:'Phân tích nội dung',purposeReporting:'Xuất báo cáo',purposeBenchmarking:'Phân tích đối chiếu',publicOnly:'Mặc định chỉ thu thập tài khoản và nội dung công khai',adEvidence:'Nội dung thương mại phải lưu thông tin bên quảng cáo, hồ sơ sản phẩm và bằng chứng công khai quảng cáo',consent:'Đã thông báo cho khách hàng về mục đích, thời hạn lưu trữ, bên nhận dữ liệu và cách thực hiện quyền',saveCompliance:'Lưu hồ sơ tuân thủ',rightsTitle:'Yêu cầu của Chủ Thể Dữ Liệu',requestAccess:'Truy cập',requestExport:'Xuất dữ liệu',requestCorrect:'Chỉnh sửa',requestDelete:'Xóa dữ liệu',requestWithdraw:'Rút lại sự đồng ý',recordRequest:'Ghi nhận yêu cầu',optionalNote:'Ghi chú (không bắt buộc)',complianceSaved:'Đã lưu hồ sơ tuân thủ',requestSaved:'Đã ghi nhận yêu cầu',noRequests:'Chưa có yêu cầu nào từ Chủ Thể Dữ Liệu',
 accountStatus:'Trạng thái tài khoản',recentAccounts:'Tài khoản được giám sát gần đây',viewAll:'Xem tất cả',manageAccounts:'Quản lý tài khoản',videoCenter:'Trung tâm dữ liệu video',videoAnalysis:'Hiệu quả của từng video',videoIntro:'Dùng dữ liệu video đã xác minh để đánh giá mức tiếp cận, giữ chân, tương tác và chuyển đổi người theo dõi.',aiOperations:'Vận hành thông minh AI',creatorAdvice:'Đề xuất tối ưu cho nhà sáng tạo',operationsIntro:'Chỉ tạo từ dữ liệu và mẫu video thực tế của tài khoản này, không lặp lại một mẫu chung cho mọi tài khoản.',profile:'Cài đặt',preferences:'Giao diện, tài khoản và kết nối',appearance:'Giao diện hiển thị',darkTheme:'Chủ đề đêm sao',lightTheme:'Chủ đề ban ngày',language:'Ngôn ngữ giao diện',languageSaved:'Lựa chọn được tự động lưu.',signedInAccount:'Tài khoản đang đăng nhập',accountSecurity:'Đổi mật khẩu đăng nhập',serverConnection:'Kết nối máy chủ',changeServer:'Đổi máy chủ',openCompliance:'Mở trung tâm tuân thủ',noVideos:'Tài khoản này chưa có dữ liệu video đã được xác minh. Chỉ số thực tế sẽ xuất hiện sau lần đồng bộ video đầu tiên.',samples:'Mẫu dữ liệu',published:'Đăng lúc',reach:'Tiếp cận',interaction:'Tương tác',conversion:'Chuyển đổi theo dõi',retention:'Giữ chân',views:'Lượt xem',likes:'Lượt thích',saves:'Lượt lưu',shares:'Lượt chia sẻ',comments:'Bình luận',follows:'Người theo dõi mới',metricUnavailable:'Nền tảng không cung cấp chỉ số này',topVideo:'Video đang có hiệu quả cao nhất',topVideoAdvice:'Rà soát chủ đề, phần mở đầu và cách đóng gói của video này, sau đó so sánh video tiếp theo tại cùng thời lượng sau khi đăng.',accountTrend:'Xu hướng tài khoản',trendUp:'Số người theo dõi tăng trong giai đoạn hiện tại.',trendFlat:'Biến động người theo dõi chưa rõ; cần xem cùng tần suất đăng nội dung.',trendUnknown:'Chưa đủ mẫu lịch sử để đưa ra kết luận.',dataAttention:'Mức độ đầy đủ dữ liệu',dataHealthy:'Dữ liệu cơ bản của tài khoản đã được thu thập bình thường.',dataNeedsAction:'Tài khoản vẫn có vấn đề đăng nhập, xác minh hoặc thu thập. Hãy xử lý trước khi ra quyết định dựa trên dữ liệu.',contentFocus:'Hành động nội dung tiếp theo',contentFromTop:'Tạo một phiên bản có góc tiếp cận hẹp hơn từ video có lượt xem cao nhất và giữ lại các yếu tố đóng gói hiệu quả.',contentNoSample:'Hãy đồng bộ ít nhất một video trước khi tạo đề xuất nội dung dựa trên bằng chứng.',basis:'Căn cứ',historyPoints:'{count} mẫu lịch sử',videoSamples:'{count} mẫu video',selectAccount:'Chọn tài khoản',healthAccounts:'Tài khoản bình thường',needsAttention:'Tài khoản cần xử lý'
};
const zhTW={
 "workspace": "ZANTHOS自媒體營運站",
 "logout": "退出",
 "scanLogin": "採集連線",
 "overview": "營運概覽",
 "navData": "資料",
 "navAccounts": "帳號",
 "navVideos": "影片",
 "navBenchmark": "對標",
 "navAI": "AI",
 "hello": "管理你的自媒體帳號",
 "addOwn": "+ 新增營運中帳號",
 "own": "營運中帳號",
 "benchmark": "對標帳號",
 "loading": "正在讀取帳號資料…",
 "platform": "平台",
 "name": "顯示名稱",
 "accountId": "平台帳號",
 "tags": "分類標籤",
 "enabled": "啟用自動監測",
 "cancel": "取消",
 "save": "儲存",
 "addBenchmark": "+ 新增對標帳號",
 "followers": "粉絲 / 訂閱",
 "members": "會員",
 "accounts": "營運帳號",
 "benchmarks": "對標帳號",
 "notCollected": "尚未取得",
 "healthy": "正常",
 "pending": "待首次採集",
 "attention": "需處理",
 "refresh": "重新整理",
 "refreshAll": "重新整理資料",
 "lastRefresh": "重新整理於 {time}",
 "notRefreshed": "待重新整理",
 "edit": "編輯",
 "remove": "刪除",
 "confirmDelete": "確定刪除這個帳號？",
 "saved": "已儲存",
 "deleted": "已刪除",
 "refreshed": "已提交伺服器採集",
 "refreshStarted": "已提交伺服器批次採集",
 "quota": "已使用 {used} / {max}",
 "empty": "這裡還沒有帳號。",
 "updated": "更新",
 "addTitle": "新增帳號",
 "editTitle": "編輯帳號",
 "sourceFast": "快速公開資料",
 "sourceOfficial": "官方授權資料",
 "sourceOther": "其他已核驗來源",
 "serverQueued": "伺服器排隊",
 "serverCollecting": "伺服器採集中",
 "serverFresh": "伺服器資料已更新",
 "serverBackoff": "伺服器退避等待",
 "serverAwaitingAdmin": "等待管理員驗證",
 "compliance": "越南資料合規",
 "complianceTitle": "越南資料合規中心",
 "complianceIntro": "記錄資料用途、儲存期限、儲存區域、跨境安排和使用者請求。",
 "controllerName": "資料控制方名稱",
 "contactEmail": "隱私聯絡信箱",
 "storageRegion": "主要儲存區域",
 "regionVietnam": "越南",
 "regionSingapore": "新加坡",
 "regionOther": "其他（須另行記錄）",
 "retentionDays": "線上儲存天數",
 "crossBorder": "跨境傳輸",
 "transferNone": "不跨境",
 "transferDocumented": "已記錄依據與接收方",
 "purposes": "資料處理用途",
 "purposeMonitoring": "帳號監測",
 "purposeAnalysis": "內容分析",
 "purposeReporting": "報告匯出",
 "purposeBenchmarking": "對標分析",
 "publicOnly": "預設只採集公開帳號和公開內容",
 "adEvidence": "商業內容須儲存廣告主、產品依據和披露記錄",
 "consent": "已向客戶說明處理目的、儲存期限、接收方與權利入口",
 "saveCompliance": "儲存合規記錄",
 "rightsTitle": "資料權利請求",
 "requestAccess": "存取",
 "requestExport": "匯出",
 "requestCorrect": "更正",
 "requestDelete": "刪除資料",
 "requestWithdraw": "撤回同意",
 "recordRequest": "登記請求",
 "optionalNote": "備註（選填）",
 "complianceSaved": "合規記錄已儲存",
 "requestSaved": "請求已登記",
 "noRequests": "尚無資料權利請求",
 "accountStatus": "帳號狀態",
 "recentAccounts": "最近監測帳號",
 "viewAll": "查看全部",
 "manageAccounts": "帳號管理",
 "videoCenter": "影片資料中心",
 "videoAnalysis": "單條作品表現",
 "videoIntro": "依據真實作品資料查看觸及、留存、互動與轉粉線索。",
 "aiOperations": "AI 智慧營運",
 "creatorAdvice": "創作者最佳化建議",
 "operationsIntro": "只根據目前帳號的真實資料和作品樣本產生，不套用固定帳號範本。",
 "profile": "設定",
 "preferences": "介面、帳號與連線",
 "appearance": "顯示主題",
 "darkTheme": "星夜深色",
 "lightTheme": "雲晝淺色",
 "language": "介面語言",
 "languageSaved": "選擇後自動儲存。",
 "signedInAccount": "目前登入帳號",
 "accountSecurity": "修改登入密碼",
 "serverConnection": "伺服器連線",
 "changeServer": "更換伺服器",
 "openCompliance": "開啟合規中心",
 "noVideos": "此帳號尚未取得可核驗的作品資料。完成首次作品同步後，這裡會顯示真實指標。",
 "samples": "樣本",
 "published": "發布",
 "reach": "觸及",
 "interaction": "互動",
 "conversion": "轉粉",
 "retention": "留存",
 "views": "播放",
 "likes": "按讚",
 "saves": "收藏",
 "shares": "分享",
 "comments": "留言",
 "follows": "新增粉絲",
 "metricUnavailable": "平台未提供此指標",
 "topVideo": "目前高表現作品",
 "topVideoAdvice": "優先檢視這條作品的選題、開頭和包裝，並用相近發布時長的資料比較下一條作品。",
 "accountTrend": "帳號趨勢",
 "trendUp": "目前週期粉絲呈成長趨勢。",
 "trendFlat": "目前週期粉絲變化不明顯，需要結合作品更新頻率判斷。",
 "trendUnknown": "歷史樣本不足，暫不下結論。",
 "dataAttention": "資料完整性",
 "dataHealthy": "目前帳號基本資料已正常取得。",
 "dataNeedsAction": "目前帳號仍有登入、驗證或採集問題，請先處理後再依據資料決策。",
 "contentFocus": "下一步內容動作",
 "contentFromTop": "圍繞目前最高播放作品的主題製作一個更小切入點的版本，並保留有效的包裝元素。",
 "contentNoSample": "先完成至少一條作品資料同步，再產生有依據的內容建議。",
 "basis": "依據",
 "historyPoints": "歷史樣本 {count} 條",
 "videoSamples": "作品樣本 {count} 條",
 "selectAccount": "選擇帳號",
 "healthAccounts": "正常帳號",
 "needsAttention": "需處理帳號"
};
const dict={zh,en,vi,'zh-TW':zhTW};
const params=new URLSearchParams(location.search);
let market=params.has('market')?(params.get('market')==='vn'?'vn':'global'):(localStorage.getItem('zanthos-market')==='vn'?'vn':'global');
if(market==='vn'){localStorage.setItem('zanthos-market','vn');document.querySelector('form[action="/session/logout"]')?.setAttribute('action','/session/logout?market=vn');}
const languageKey='zanthos-portal-language',themeKey='zanthos-portal-theme';
let lang=normalizeLanguage(params.get('lang')||localStorage.getItem(languageKey)||(market==='vn'?'vi':navigator.language)),boot=null,tab='overview',accountRole='own',compliance=null,complianceLoad=null,videoAccountId='',operationsAccountId='';
const startupState=window.__zanthosPortalStartup={startedAt:performance.now(),requestStartedAt:null,dataReadyAt:null,renderedAt:null,finishedAt:null,ok:null};
let videoSyncMessageKey='';
const videoSync=createVideoSyncController({
 read:(id,options)=>{if(sessionExpired||tab!=='videos'){videoSync.cancel();throw bootAbort();}return api('/api/portal/accounts/'+encodeURIComponent(id)+'/videos',options);},
 start:(id,options)=>api('/api/portal/accounts/'+encodeURIComponent(id)+'/videos/refresh',{...options,method:'POST'}),
 update:result=>{if(sessionExpired||tab!=='videos'||videoAccountId!==result.id)return;videoSyncMessageKey=result.state==='complete'&&result.collection?.count===0?'empty':result.state;renderVideos();if(['complete','failed'].includes(result.state))void load().catch(error=>{if(!sessionExpired)toast(error.message);});},
 onAuthRequired:()=>redirectToSession()
});
window.addEventListener('pagehide',()=>videoSync.cancel());
window.addEventListener('zanthos-session-expired',()=>videoSync.cancel());
const bootTimeoutMs=30000,bootRetryLimit=3,bootRetryDelayMaxMs=10000;
let bootLoad=null,bootRequest=null,bootGeneration=0,sessionExpired=false,sessionCleanup=null;
function bootAbort(){return new DOMException('Account data request cancelled','AbortError');}
function bootRetryDelay(value){return typeof value==='number'&&Number.isFinite(value)&&value>0?Math.min(bootRetryDelayMaxMs,Math.max(1,value)):1000;}
function waitForBootRetry(delay,signal){return new Promise((resolve,reject)=>{
 if(signal.aborted){reject(bootAbort());return;}
 const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve();},delay);
 function cancel(){clearTimeout(timer);signal.removeEventListener('abort',cancel);reject(bootAbort());}
 signal.addEventListener('abort',cancel,{once:true});
});}
function redirectToSession(){
 if(sessionCleanup)return sessionCleanup;
 if(!sessionExpired){
  sessionExpired=true;window.dispatchEvent?.(new Event('zanthos-session-expired'));const request=bootRequest;bootRequest=null;bootLoad=null;request?.controller.abort();boot=null;
  startupState.ok=false;startupState.finishedAt=performance.now();$('#workspace').setAttribute('aria-busy','false');$('#startupRecovery').hidden=true;
  for(const id of ['addOwn','addCurrent','refreshAll','retryStartup'])$('#'+id).disabled=true;
  $('#summary').innerHTML='';$('#overviewAccounts').innerHTML='';
 }
 sessionCleanup=audit.clear().then(()=>{location.replace('/session?next='+encodeURIComponent(market==='vn'?'/portal.html?market=vn':'/portal.html'));return true;}).catch(()=>{
  toast(draftCleanupMessage());const retry=document.createElement('button');retry.type='button';retry.textContent=draftCleanupMessage();retry.onclick=()=>{retry.remove();void redirectToSession();};$('#summary').replaceChildren(retry);return false;
 }).finally(()=>{sessionCleanup=null;});
 return sessionCleanup;
}
function draftCleanupMessage(){return lang==='en'?'Local drafts could not be cleared. Retry sign out.':lang==='vi'?'Chưa xóa được bản nháp tại máy. Thử đăng xuất lại.':lang==='zh-TW'?'本機草稿尚未清理完成，請重試登出。':'本地草稿尚未清理完成，请重试退出。';}
function startupCopy(){return lang==='vi'?{title:'Không thể tải dữ liệu tài khoản',message:'Kết nối máy chủ chưa hoàn tất. Hãy thử lại.',retry:'Thử lại'}:lang==='en'?{title:'Account data could not be loaded',message:'The server connection did not finish. Please try again.',retry:'Try again'}:lang==='zh-TW'?{title:'帳號資料載入未完成',message:'伺服器連線尚未完成，請重試。',retry:'重新載入'}:{title:'账号数据加载未完成',message:'服务器连接未完成，请重新加载。',retry:'重新加载'};}
let navigationDepth=Number(history.state?.zanthosDepth)||0;
const androidShell=/\bZhishenAndroid\/2\./.test(navigator.userAgent),canManageConnection=androidShell||!!window.zanthosClient;
history.replaceState({...(history.state||{}),zanthosTab:tab,zanthosDepth:navigationDepth},'',location.href);
const complianceDirtyFields=new Set(),$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),t=k=>dict[lang]?.[k]||localizedText(zh[k]||k,lang);
const number=v=>v===null||v===undefined||v===''?t('notCollected'):Number.isFinite(Number(v))?new Intl.NumberFormat(htmlLanguage(lang),{notation:Math.abs(Number(v))>=100000?'compact':'standard',maximumFractionDigits:1}).format(v):t('notCollected');
const paidLabel=platform=>localizedText(platform?.paidLabel||'会员',lang);
const isWarn=a=>['signin','needsOps','attention','stale','missing'].includes(portalAccountState(a));
const ownAccounts=()=>boot?.accounts?.filter(a=>(a.role==='benchmark'?'benchmark':'own')==='own')||[];
const customerWorkspace=createPortalFullWorkspace({root:$('#portalContentWorkspace'),api,getLanguage:()=>lang,getAccounts:ownAccounts,onAudit:async(text,account)=>openAuditDraft(text,account)});
const audit=createPortalAudit({root:$('#portalAudit'),api,getLanguage:()=>lang});
let auditAccountId='',auditDraft=null;
const monitoring=mountMonitoring($('#portalMonitoring'),{api,getLanguage:()=>lang,getAccounts:()=>boot?.accounts||[],onAccountAction:id=>{loginAccountId=id;activateTab('self');}});
let loginAccountId='',loginView=null,creatorView=null,loginSignature='';
function stopLogin(){loginView?.destroy();creatorView?.destroy();loginView=creatorView=null;loginSignature='';}
function renderLogin(){
 const accounts=ownAccounts(),select=$('#loginAccount');loginAccountId=accounts.some(a=>a.id===loginAccountId)?loginAccountId:accounts[0]?.id||'';
 select.innerHTML=accounts.map(a=>`<option value="${esc(a.id)}" ${a.id===loginAccountId?'selected':''}>${esc(a.name||a.uid)}</option>`).join('');select.disabled=!accounts.length;
 const account=accounts.find(a=>a.id===loginAccountId),signature=JSON.stringify([account?.id,account?.platform,account?.uid,lang]);
 if(signature===loginSignature)return;stopLogin();loginSignature=signature;
 if(!account){$('#portalLogin').textContent=t('empty');$('#portalCreator').replaceChildren();return;}
 loginView=mountServerConnectionPanel({host:$('#portalLogin'),platform:account.platform,request:api});
 $('#portalCreator').replaceChildren();

}
const deviceWorkspace=mountPortalDevice($('#portalDevice'),{api,getLanguage:()=>lang,onCurrentRevoked:redirectToSession,onConnection:()=>$('#changeServer').click(),onUpdate:()=>{activateTab('profile');$('#checkUpdates').click();}});
function openAuditDraft(text,account){auditAccountId=account.id;auditDraft=text;activateTab('audit');}
function renderAudit(){const accounts=ownAccounts(),select=$('#auditAccount');auditAccountId=accounts.some(a=>a.id===auditAccountId)?auditAccountId:audit.savedAccountId(accounts.map(a=>a.id))||accounts[0]?.id||'';select.innerHTML=accounts.map(a=>`<option value="${esc(a.id)}" ${a.id===auditAccountId?'selected':''}>${esc(a.name||a.uid)}</option>`).join('');select.disabled=!accounts.length;const draftText=auditDraft;auditDraft=null;if(auditAccountId)void audit.open(auditAccountId,{...(draftText!==null?{draftText}:{})});else{void audit.clear().catch(()=>toast(draftCleanupMessage()));$('#portalAudit').textContent=t('empty');}}

let accountTag='',updateBusy=false;
const pw=key=>workspaceCopy(lang,key);
let logoutCleanupPending=false;
document.addEventListener('submit',async event=>{
 const form=event.target;if(!(form instanceof HTMLFormElement)||!/^\/session\/logout(?:\?|$)/.test(form.getAttribute('action')||''))return;
 event.preventDefault();if(logoutCleanupPending)return;logoutCleanupPending=true;
 auditDraft=null;auditAccountId='';customerWorkspace.clear();monitoring.clear();stopLogin();deviceWorkspace.clear();
 try{await audit.clear();HTMLFormElement.prototype.submit.call(form);}catch{toast(draftCleanupMessage());}finally{logoutCleanupPending=false;}
},true);
document.addEventListener('change',event=>{
 if(event.target.matches?.('#auditAccount,#loginAccount,#videoAccount,#operationsAccount,[data-pm-account]')){auditDraft=null;void audit.clear().catch(()=>toast(draftCleanupMessage()));}
},true);
window.addEventListener('pagehide',()=>{customerWorkspace.cancel();monitoring.pause();stopLogin();audit.pause();});
window.addEventListener('zanthos-session-expired',()=>{auditDraft=null;auditAccountId='';customerWorkspace.clear();monitoring.clear();stopLogin();void audit.clear().catch(()=>{});deviceWorkspace.clear();});

async function api(url,options={}){
 const {isCurrent=()=>true,timeoutMs,signal:parentSignal,...fetchOptions}=options;
 const controller=new AbortController(),signal=controller.signal;
 const cancel=()=>controller.abort(parentSignal.reason);
 if(parentSignal?.aborted)cancel();else parentSignal?.addEventListener('abort',cancel,{once:true});
 const timer=Number.isFinite(timeoutMs)&&timeoutMs>0?setTimeout(()=>controller.abort(new DOMException('Request timed out','TimeoutError')),timeoutMs):null;
 try{
 const timing=url==='/api/portal/bootstrap'?{requestStart:performance.now(),responseStart:null,done:null,status:null,error:null}:null;
 if(timing&&isCurrent())startupState.network=timing;
 const headers={'Content-Type':'application/json',...(market==='vn'?{'X-ZANTHOS-Market':'vn'}:{}),...(options.headers||{})};let r;
 try{r=await fetch(url,{cache:'no-store',...fetchOptions,headers,signal});}catch(error){if(timing&&isCurrent()){timing.done=performance.now();timing.error=error.name||'NetworkError';}throw error;}
 if(!isCurrent()||signal.aborted)throw bootAbort();
 if(timing){timing.responseStart=performance.now();timing.status=r.status;}
 const d=await r.json().catch(()=>({}));
 if(!isCurrent()||signal.aborted)throw bootAbort();
 if(timing)timing.done=performance.now();
 if(r.status===401){redirectToSession();throw Object.assign(Error('session'),{status:401});}
 if(!r.ok)throw Object.assign(Error(d.error||d.message||`HTTP ${r.status}`),{status:r.status,code:d.code,retryAfterMs:d.retryAfterMs});return d;
 }finally{if(timer!==null)clearTimeout(timer);parentSignal?.removeEventListener('abort',cancel);}
}
function sourceLabel(latest){if(!latest?.source&&!latest?.sourceClass&&!latest?.official)return t('notCollected');return latest.sourceClass==='fast-public'?t('sourceFast'):latest.official===true?t('sourceOfficial'):t('sourceOther');}
function serverCollectionLabel(value){const state=value?.state;return t({collecting:'serverCollecting',fresh:'serverFresh',backoff:'serverBackoff',awaiting_admin:'serverAwaitingAdmin',queued:'serverQueued'}[state]||'serverQueued');}
function applyTheme(value=localStorage.getItem(themeKey)||'dark'){const theme=value==='light'?'light':'dark';document.documentElement.dataset.theme=theme;localStorage.setItem(themeKey,theme);$$('[data-theme-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===theme)));}
function syncAccountIdentity(){
 const field=$('#accountForm [name=uid]'),platform=boot?.platforms?.find(p=>p.key===$('#accountForm [name=platform]').value);
 $('#accountIdLabel').textContent=localizedText(platform?.idLabel||zh.accountId,lang);
 $('#accountIdHint').textContent=localizedText(platform?.idHint||'',lang);
 field.placeholder=localizedText(platform?.idHint||'',lang);
}
const toolLabels={zh:{monitoring:'实时图表与提醒',self:'创作者登录',audit:'AI 审核',device:'设备工作区'},'zh-TW':{monitoring:'即時圖表與提醒',self:'採集連線',audit:'AI 審核',device:'裝置工作區'},en:{monitoring:'Live charts and alerts',self:'Collection connection',audit:'AI review',device:'Device workspace'},vi:{monitoring:'Biểu đồ trực tiếp và cảnh báo',self:'Kết nối thu thập',audit:'Đánh giá AI',device:'Không gian thiết bị'}};
function applyToolLabels(){$$('[data-tool-label]').forEach(el=>el.textContent=(toolLabels[lang]||toolLabels.zh)[el.dataset.toolLabel]);}
function applyLanguage(){
 setSharedLanguage(lang);applyToolLabels();
 document.documentElement.lang=htmlLanguage(lang);$$('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));$$('[data-title-i]').forEach(e=>{e.title=t(e.dataset.titleI);e.setAttribute('aria-label',t(e.dataset.titleI));});$$('[data-placeholder-zh]').forEach(e=>e.placeholder=e.name==='note'?t('optionalNote'):localizedText(e.dataset.placeholderZh,lang));for(const id of ['language','languageShortcut']){const control=$('#'+id);if(control)control.value=lang;}
 $$('[data-pw-copy]').forEach(e=>e.textContent=pw(e.dataset.pwCopy));
 $('#operationsView [data-i="operationsIntro"]').textContent=pw('adviceIntro');
 const platform=$('#accountForm [name=platform]');if(boot&&platform)for(const option of platform.options){const item=boot.platforms.find(p=>p.key===option.value);if(item)option.textContent=localizedText(item.label,lang);}
 syncAccountIdentity();
 localStorage.setItem(languageKey,lang);const copy=startupCopy();$('#startupRecoveryTitle').textContent=copy.title;$('#startupRecoveryMessage').textContent=copy.message;$('#retryStartup').textContent=copy.retry;render();
}
function summaryCards(){
 const accounts=ownAccounts(),healthy=accounts.filter(a=>portalAccountState(a)==='healthy').length,attention=accounts.filter(a=>isWarn(a)).length;
 return [[t('accounts'),boot.usage.own],[t('followers'),boot.summary.followers],[t('healthAccounts'),healthy],[t('needsAttention'),attention]];
}
function card(a,{compact=false}={}){
 const latest=a.latest||{},warn=isWarn(a),state=portalAccountState(a),platform=boot.platforms.find(p=>p.key===a.platform),statusLabel=['signin','needsOps','paused','stale','missing','lowerBound'].includes(state)?pw(state):t(state);
 const metricStatus=metric=>{const info=portalMetricState({account:a,metric}),stamp=info.sourceUpdatedAt;return `<small data-portal-metric-state="${esc(info.state)}">${esc(portalMetricStateText(info.state,lang))}${stamp?' · '+esc(new Date(stamp).toLocaleString(htmlLanguage(lang))):''}</small>`;};
 const displayName=a.name||a.uid;
 const paidValue=a.platform==='weibo'&&(!a.source||a.source==='auto')&&latest.paidUsers==null?t('metricUnavailable'):number(latest.paidUsers);
 const server=a.serverCollection,serverTag=server?` <span class="source-tag">${esc(serverCollectionLabel(server))}</span>`:'';
 return `<article class="card" data-id="${esc(a.id)}"><div class="card-head"><div><h3 class="account-name" data-name-toggle tabindex="0" role="button" aria-expanded="false" title="${esc(displayName)}">${esc(displayName)}</h3><div class="platform">${esc(localizedText(platform?.label||a.platform,lang))} · ${esc(a.uid||'—')}</div><span class="source-tag">${esc(sourceLabel(latest))}</span>${serverTag}</div><span class="status ${warn?'warn':''}">${esc(statusLabel)}</span></div><div class="numbers"><div><span>${t('followers')}</span><b>${number(latest.followers)}</b>${metricStatus('followers')}</div><div><span>${esc(paidLabel(platform))}</span><b>${esc(paidValue)}</b>${metricStatus('paidUsers')}</div></div>${latest.warn?`<p class="hint">${esc(localizedText(latest.warn,lang))}</p>`:''}<div class="updated">${t('updated')} ${latest.ts?new Date(latest.ts).toLocaleString(htmlLanguage(lang)):'—'} · ${esc(latest.source||'—')}</div>${compact?'':`<div class="card-actions"><button class="secondary" data-act="refresh">${t('refresh')}</button><span><button class="ghost" data-act="edit">${t('edit')}</button> <button class="danger" data-act="delete">${t('remove')}</button></span></div>`}</article>`;
}
function bindCards(container){
 container.querySelectorAll('[data-id]').forEach(row=>{const toggle=name=>{const expanded=name.getAttribute('aria-expanded')==='true';name.setAttribute('aria-expanded',String(!expanded));name.classList.toggle('expanded',!expanded);};row.onclick=async e=>{const name=e.target.closest('[data-name-toggle]');if(name){toggle(name);return;}const button=e.target.closest('[data-act]');if(!button)return;const id=row.dataset.id,a=boot.accounts.find(x=>x.id===id);try{if(button.dataset.act==='edit')return openEditor(a);if(button.dataset.act==='delete'){if(!await confirmAction(t('confirmDelete'),{title:t('confirmDelete'),confirmLabel:t('delete')}))return;await api(`/api/portal/accounts/${id}`,{method:'DELETE'});toast(t('deleted'));}else{button.disabled=true;await api(`/api/portal/accounts/${id}/refresh`,{method:'POST'});toast(t('refreshed'));}await load();}catch(error){toast(error.message);}finally{button.disabled=false;}};row.onkeydown=e=>{const name=e.target.closest('[data-name-toggle]');if(name&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggle(name);}};});
}
function historyPoints(id){return (boot.chartHistory?.[id]||[]).filter(row=>typeof row.followers==='number'&&Number.isFinite(row.followers));}
function sparkline(rows){
 if(rows.length<2)return '';
 const values=rows.map(row=>Number(row.followers)),min=Math.min(...values),max=Math.max(...values),range=max-min||1,points=values.map((v,i)=>`${(i/(values.length-1)*100).toFixed(1)},${(42-(v-min)/range*34).toFixed(1)}`).join(' L ');
 return `<svg class="sparkline" viewBox="0 0 100 48" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="45" x2="100" y2="45"/><path d="M ${points}"/></svg>`;
}
function metricValue(video,key){return video?.metrics?.[key]?.value;}
const weiboContentCopy={videoCenter:'作品数据中心',videoAnalysis:'单条微博作品表现',videoIntro:'查看微博图文和视频作品的已核验互动数据。',noVideos:'该账号尚未取得可核验的微博作品数据。',videoSamples:'微博作品样本 {count} 条',topVideo:'当前高表现微博作品',contentFromTop:'围绕当前高表现作品继续优化选题和表达。',contentNoSample:'先同步微博作品，再生成基于真实数据的建议。',topVideoAdvice:'复盘这条微博作品的选题和表达，并用相近发布时长的数据比较后续作品。'};
function contentCopy(key,account){return account?.platform==='weibo'&&weiboContentCopy[key]?localizedText(weiboContentCopy[key],lang):t(key);}
function contentTypeLabel(video){return localizedText(({text:'图文',video:'视频'})[video.contentType||video.kind]||'作品',lang);}
function contentMetricKeys(video,account){return account?.platform==='weibo'&&(video.contentType||video.kind)==='text'?['likes','comments','saves','shares','follows']:['views','likes','comments','saves','shares','follows'];}
function metricTile(video,key){const metric=video.metrics?.[key];return `<div><span>${t(key)}</span><b>${metric?number(metric.value):'—'}</b></div>`;}
function renderVideos(){
 const select=$('#videoAccount'),accounts=ownAccounts();videoAccountId=accounts.some(a=>a.id===videoAccountId)?videoAccountId:(accounts[0]?.id||'');
 select.innerHTML=accounts.length?accounts.map(a=>`<option value="${esc(a.id)}" ${a.id===videoAccountId?'selected':''}>${esc(a.name||a.uid)}</option>`).join(''):`<option>${t('empty')}</option>`;select.disabled=!accounts.length;
 const account=accounts.find(a=>a.id===videoAccountId),videos=account?.recentVideos||[];
 for(const key of ['videoCenter','videoAnalysis','videoIntro'])$('#videoView [data-i='+key+']').textContent=contentCopy(key,account);
 $('#videoContent').innerHTML=videos.length?`<div class="video-grid">${videos.map(video=>`<article class="card video-card"><h3>${esc(video.title||video.id)}</h3><div class="video-meta">${account?.platform==='weibo'?esc(contentTypeLabel(video))+' · ':''}${t('published')} ${video.publishedAt?new Date(video.publishedAt).toLocaleString(htmlLanguage(lang)):'—'} · ${t('samples')} ${number(video.samples)}</div><div class="video-metrics">${contentMetricKeys(video,account).map(key=>metricTile(video,key)).join('')}</div><p class="evidence-note">${t('basis')}: ${contentCopy('videoSamples',account).replace('{count}',number(video.samples||1))}</p></article>`).join('')}</div>`:`<div class="empty">${contentCopy('noVideos',account)}</div>`;
 if(account&&['youtube','tiktok'].includes(account.platform)){
  $('#videoContent').insertAdjacentHTML('afterbegin',`<div class="card-actions"><button class="secondary" data-portal-video-sync ${sessionExpired||videoSync.activeId||account.enabled===false?'disabled':''}>${esc(videoSyncText('sync',lang))}</button>${videoSyncMessageKey?`<p role="status">${esc(videoSyncText(videoSyncMessageKey,lang))}</p>`:''}</div>`);
  $('[data-portal-video-sync]').onclick=async event=>{if(sessionExpired||videoSync.activeId)return;const id=videoAccountId;event.currentTarget.disabled=true;await videoSync.run(id);if(!sessionExpired&&tab==='videos'&&id===videoAccountId)renderVideos();};
 }
}
function renderOperations(){
 const select=$('#operationsAccount'),accounts=ownAccounts();operationsAccountId=accounts.some(a=>a.id===operationsAccountId)?operationsAccountId:(accounts[0]?.id||'');
 select.innerHTML=accounts.length?accounts.map(a=>`<option value="${esc(a.id)}" ${a.id===operationsAccountId?'selected':''}>${esc(a.name||a.uid)}</option>`).join(''):`<option>${t('empty')}</option>`;select.disabled=!accounts.length;
 if(!operationsAccountId){customerWorkspace.clear();$('#operationsContent').innerHTML=`<div class="empty">${t('empty')}</div>`;return;}
 const account=accounts.find(a=>a.id===operationsAccountId);
 const rows=historyPoints(account.id),videos=account.recentVideos||[],top=[...videos].filter(v=>typeof metricValue(v,'views')==='number'&&Number.isFinite(metricValue(v,'views'))).sort((a,b)=>Number(metricValue(b,'views'))-Number(metricValue(a,'views')))[0],delta=rows.length>1?Number(rows.at(-1).followers)-Number(rows[0].followers):null;
 const state=portalAccountState(account),trend=delta===null?t('trendUnknown'):delta>0?t('trendUp'):t('trendFlat'),dataText=state==='healthy'?t('dataHealthy'):['pending','attention'].includes(state)?t(state):pw(state),content=top?contentCopy('contentFromTop',account):contentCopy('contentNoSample',account);
 $('#operationsContent').innerHTML=`<div class="insight-grid"><article class="card insight-card"><h3>${t('accountTrend')}</h3><p>${esc(trend)}</p>${sparkline(rows)}<strong>${t('basis')}: ${t('historyPoints').replace('{count}',number(rows.length))}</strong></article><article class="card insight-card"><h3>${t('dataAttention')}</h3><p>${esc(dataText)}</p><strong>${t('updated')}: ${account.latest?.ts?new Date(account.latest.ts).toLocaleString(htmlLanguage(lang)):'—'}</strong></article><article class="card insight-card"><h3>${t('contentFocus')}</h3><p>${esc(content)}</p><strong>${t('basis')}: ${contentCopy('videoSamples',account).replace('{count}',number(videos.length))}</strong></article></div>${top?`<article class="card video-card" style="margin-top:14px"><p class="eyebrow">${contentCopy('topVideo',account)}</p><h3>${esc(top.title||top.id)}</h3><div class="video-metrics">${contentMetricKeys(top,account).map(key=>metricTile(top,key)).join('')}</div><p class="evidence-note">${contentCopy('topVideoAdvice',account)}</p></article>`:''}`;
 void customerWorkspace.open(operationsAccountId);
}
function render(){
 if(!boot)return;
 $('#workspace').setAttribute('aria-busy','false');
 $$('.page-view').forEach(view=>view.hidden=view.dataset.page!==(tab==='benchmark'?'accounts':tab));
 $$('.tab').forEach(button=>{const current=button.dataset.tab===tab;button.classList.toggle('active',current);button.setAttribute('aria-current',current?'page':'false');});
 $('#identity').textContent=`${boot.viewer.name} · ${boot.viewer.email}`;
  const latestAt=Math.max(0,...boot.accounts.map(account=>Number(account.latest?.ts)||0));
  $('#refreshTime').textContent=latestAt?t('lastRefresh').replace('{time}',new Date(latestAt).toLocaleTimeString(htmlLanguage(lang),{hour:'2-digit',minute:'2-digit'})):t('notRefreshed');
 $('#complianceSettings').hidden=market!=='vn';$('#connectionSettings').hidden=!canManageConnection;
 $('#updateSettings').hidden=typeof window.zanthosClient?.checkForUpdates!=='function';
 $('#summary').innerHTML=summaryCards().map(([label,value])=>`<div class="metric"><span>${esc(label)}</span><b>${number(value)}</b></div>`).join('');
 const recent=ownAccounts().slice().sort((a,b)=>(b.latest?.ts||0)-(a.latest?.ts||0)).slice(0,6);$('#overviewAccounts').innerHTML=recent.length?recent.map(a=>card(a,{compact:true})).join(''):`<div class="empty">${t('empty')}</div>`;bindCards($('#overviewAccounts'));
 if(tab==='accounts'||tab==='benchmark'){
  accountRole=tab==='benchmark'?'benchmark':'own';const all=boot.accounts.filter(a=>(a.role==='benchmark'?'benchmark':'own')===accountRole),tags=[...new Set(all.flatMap(a=>Array.isArray(a.tags)?a.tags:[]).filter(v=>typeof v==='string'))].sort(),usage=boot.usage[accountRole],max=boot.limits[accountRole];
  if(!tags.includes(accountTag))accountTag='';$('#accountTag').innerHTML=`<option value="">${esc(pw('allTags'))}</option>`+tags.map(tag=>`<option value="${esc(tag)}" ${tag===accountTag?'selected':''}>${esc(tag)}</option>`).join('');
  const list=accountTag?all.filter(a=>a.tags?.includes(accountTag)):all;$('#accountEyebrow').textContent=accountRole==='benchmark'?t('benchmark'):t('own');$('#quota').textContent=t('quota').replace('{used}',usage).replace('{max}',max);$('#addCurrent').textContent=accountRole==='benchmark'?t('addBenchmark'):t('addOwn');$('#addCurrent').disabled=usage>=max;$('#cards').innerHTML=list.length?list.map(a=>card(a)).join(''):`<div class="empty">${t('empty')}</div>`;bindCards($('#cards'));
 }
 if(tab==='audit')renderAudit();if(tab==='monitoring')void monitoring.open();if(tab==='self')renderLogin();if(tab==='device')deviceWorkspace.render();if(tab==='videos')renderVideos();if(tab==='operations')renderOperations();if(tab==='compliance')void loadCompliance();
 applyTheme();
}
function activateTab(next,{historyMode='push'}={}){if(next===tab)return false;if(next!=='audit')audit.pause();if(next!=='monitoring')monitoring.pause();if(next!=='self')stopLogin();if(next!=='videos')videoSync.cancel();if(next!=='operations')customerWorkspace.cancel();if(historyMode==='push'){navigationDepth+=1;history.pushState({zanthosTab:next,zanthosDepth:navigationDepth},'',location.href);}transitionView(()=>{tab=next;render();window.scrollTo({top:0,behavior:'auto'});});return true;}
window.addEventListener('popstate',event=>{const next=event.state?.zanthosTab||'overview';navigationDepth=Number(event.state?.zanthosDepth)||0;activateTab(next,{historyMode:'none'});});
window.__zanthosNavigateBack=()=>{const dialog=$('dialog[open]');if(dialog){dialog.close();return true;}if(navigationDepth>0){history.back();return true;}return false;};
function openEditor(account=null,role=accountRole){const f=$('#accountForm');f.reset();f.elements.id.value=account?.id||'';f.elements.role.value=account?.role||role;f.elements.platform.value=account?.platform||boot.platforms[0]?.key||'';f.elements.name.value=account?.name||'';f.elements.uid.value=account?.uid||'';f.elements.tags.value=(account?.tags||[]).join(', ');f.elements.enabled.checked=account?.enabled!==false;$('#editorTitle').textContent=account?t('editTitle'):t('addTitle');$('#formError').textContent='';syncAccountIdentity();$('#editor').showModal();}
function load({replace=false}={}){
 if(sessionExpired)return Promise.reject(Object.assign(Error('session'),{status:401}));
 if(bootLoad&&!replace)return bootLoad;
 const previous=bootRequest,controller=new AbortController(),request={controller,id:++bootGeneration};bootRequest=request;previous?.controller.abort();
 const isCurrent=()=>bootRequest===request,timer=setTimeout(()=>controller.abort(),bootTimeoutMs);
 startupState.requestStartedAt=performance.now();startupState.retryCount=0;
 bootLoad=(async()=>{try{
  let next;
  for(let retries=0;;retries++){
   try{next=await api('/api/portal/bootstrap',{signal:controller.signal,isCurrent});break;}
   catch(error){
    if(!isCurrent())throw error.status===401?error:bootAbort();
    if(error.status!==503||retries>=bootRetryLimit||controller.signal.aborted)throw error;
    startupState.retryCount=retries+1;await waitForBootRetry(bootRetryDelay(error.retryAfterMs),controller.signal);
   }
  }
  if(!isCurrent()||controller.signal.aborted)throw bootAbort();
  await audit.setSession({userId:next.viewer?.id,sessionId:next.viewer?.sessionId,market:next.market?.key});
  if(!isCurrent()||controller.signal.aborted||sessionExpired)throw bootAbort();
  boot=next;startupState.dataReadyAt=performance.now();market=boot.market?.key||market;localStorage.setItem('zanthos-market',market);const select=$('#accountForm [name=platform]');select.innerHTML=boot.platforms.map(p=>`<option value="${esc(p.key)}">${esc(localizedText(p.label,lang))}</option>`).join('');for(const id of ['addOwn','refreshAll'])$('#'+id).disabled=false;render();$('#startupRecovery').hidden=true;startupState.renderedAt=performance.now();startupState.ok=true;
 }catch(error){if(!isCurrent())throw error;startupState.ok=false;if(!boot){$('#workspace').setAttribute('aria-busy','false');$('#startupRecovery').hidden=false;$('#summary').innerHTML='';$('#overviewAccounts').innerHTML='';}throw error;}
 finally{clearTimeout(timer);if(isCurrent()){bootRequest=null;bootLoad=null;}}})();
 return bootLoad;
}
function renderCompliance(){if(!compliance)return;const f=$('#complianceForm');for(const key of ['controllerName','contactEmail','storageRegion','retentionDays','crossBorderTransfer'])if(!complianceDirtyFields.has(key))f.elements[key].value=compliance[key]??'';if(!complianceDirtyFields.has('purposes'))for(const input of f.querySelectorAll('[name=purposes]'))input.checked=(compliance.purposes||[]).includes(input.value);for(const key of ['publicDataOnly','advertisingEvidenceRequired','consentConfirmed'])if(!complianceDirtyFields.has(key))f.elements[key].checked=compliance[key]===true;$('#complianceSaved').textContent=compliance.updatedAt?new Date(compliance.updatedAt).toLocaleString(htmlLanguage(lang)):'';$('#requestList').innerHTML=(compliance.requests||[]).length?[...compliance.requests].reverse().slice(0,12).map(row=>`<div class="request-row"><span>${esc(t('request'+({access:'Access',export:'Export',correct:'Correct',delete:'Delete','withdraw-consent':'Withdraw'}[row.type]||'Access')))}${row.note?' · '+esc(row.note):''}</span><time>${new Date(row.createdAt).toLocaleString(htmlLanguage(lang))}</time></div>`).join(''):`<p class="hint">${t('noRequests')}</p>`;$('#complianceRefs').innerHTML=`<p>${esc(compliance.legalNote||'')}</p>${(compliance.references||[]).map(row=>`<p><a href="${esc(row.url)}" rel="noopener noreferrer" target="_blank">${esc(row.title)}</a></p>`).join('')}`;}
function setComplianceLoading(loading){const f=$('#complianceForm');f.setAttribute('aria-busy',String(loading));for(const control of f.elements)control.disabled=loading;}
async function loadCompliance(){if(market!=='vn')return;if(!compliance){setComplianceLoading(true);try{complianceLoad||=api('/api/portal/compliance').then(result=>result.compliance).finally(()=>{complianceLoad=null;});const loaded=await complianceLoad;if(!compliance)compliance=loaded;renderCompliance();}finally{setComplianceLoading(false);}}else renderCompliance();}
let toastTimer;function toast(message){const e=$('#toast');e.textContent=localizedText(message,lang);e.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('show'),2600);}

$$('[data-tab]').forEach(button=>button.onclick=()=>activateTab(button.dataset.tab));$$('[data-go]').forEach(button=>button.onclick=()=>activateTab(button.dataset.go));
$('#profileShortcut').onclick=()=>activateTab('profile');$('#addOwn').onclick=()=>{if(!boot)return;accountRole='own';openEditor(null,'own');};$('#addCurrent').onclick=()=>{if(boot)openEditor(null,accountRole);};
$('#retryStartup').onclick=async()=>{const button=$('#retryStartup');button.disabled=true;const pending=load({replace:true}),generation=bootGeneration;try{await pending;if(generation===bootGeneration&&!sessionExpired)applyLanguage();}catch(error){if(generation===bootGeneration&&!sessionExpired)toast(error.message);}finally{if(generation===bootGeneration&&!sessionExpired)button.disabled=false;}};
for(const id of ['language','languageShortcut']){const control=$('#'+id);if(control)control.onchange=()=>{lang=normalizeLanguage(control.value);localStorage.setItem('zanthos-language',lang);applyLanguage();if(androidShell){const link=document.createElement('a');link.href='zhishen-app://language-'+lang;document.body.append(link);link.click();link.remove();}};}$$('[data-theme-choice]').forEach(button=>button.onclick=()=>applyTheme(button.dataset.themeChoice));
$('#openCompliance').onclick=()=>activateTab('compliance');
$('#changeServer').onclick=async()=>{if(androidShell){location.href='zhishen-app://connection';return;}if(window.zanthosClient?.disconnect)await window.zanthosClient.disconnect();};
$('#accountTag').onchange=()=>{accountTag=$('#accountTag').value;render();};
$('#exportCsv').onclick=()=>{if(boot&&!sessionExpired)downloadBlob(accountCsv(boot.accounts),'text/csv;charset=utf-8','zanthos-accounts.csv');};
$('#exportJson').onclick=()=>{if(boot&&!sessionExpired)downloadBlob(JSON.stringify({exportedAt:Date.now(),market,accounts:accountExportRows(boot.accounts)},null,2),'application/json','zanthos-accounts.json');};
$('#checkUpdates').onclick=async()=>{
 if(updateBusy||typeof window.zanthosClient?.checkForUpdates!=='function')return;
 updateBusy=true;$('#checkUpdates').disabled=true;$('#updateResult').textContent=pw('checking');
 try{const result=await window.zanthosClient.checkForUpdates();$('#updateResult').textContent=pw({current:'updateCurrent',available:'updateAvailable',installing:'updateInstalling',busy:'updateBusy'}[result?.state]||'updateUnavailable');}
 catch{$('#updateResult').textContent=pw('updateUnavailable');}
 finally{updateBusy=false;$('#checkUpdates').disabled=false;}
};
$('#auditAccount').onchange=()=>{auditAccountId=$('#auditAccount').value;renderAudit();};
$('#loginAccount').onchange=()=>{loginAccountId=$('#loginAccount').value;renderLogin();};
$('#videoAccount').onchange=()=>{videoSync.cancel();videoSyncMessageKey='';videoAccountId=$('#videoAccount').value;renderVideos();};$('#operationsAccount').onchange=()=>{operationsAccountId=$('#operationsAccount').value;renderOperations();};
$('#refreshAll').onclick=async()=>{const button=$('#refreshAll');button.disabled=true;try{await api('/api/portal/accounts/refresh-all',{method:'POST'});await load();toast(t('refreshStarted'));}catch(error){toast(error.message);}finally{if(!sessionExpired)button.disabled=false;}};
$('#closeEditor').onclick=$('#cancelEditor').onclick=()=>$('#editor').close();
$('#accountForm [name=platform]').onchange=()=>{syncAccountIdentity();$('#formError').textContent='';};
$('#accountForm').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,d={platform:f.elements.platform.value,name:f.elements.name.value.trim(),uid:f.elements.uid.value.trim(),role:f.elements.role.value,tags:f.elements.tags.value.split(/[,，]/).map(x=>x.trim()).filter(Boolean),enabled:f.elements.enabled.checked},id=f.elements.id.value,b=e.submitter;b.disabled=true;try{if(d.platform==='weibo')d.uid=weiboUidInput(f.elements.uid.value);await api(id?`/api/portal/accounts/${id}`:'/api/portal/accounts',{method:id?'PUT':'POST',body:JSON.stringify(d)});$('#editor').close();toast(t('saved'));await load();}catch(error){$('#formError').textContent=localizedText(error.message,lang);}finally{b.disabled=false;}};
$('#complianceForm').addEventListener('input',e=>{if(e.target.name)complianceDirtyFields.add(e.target.name);});$('#complianceForm').addEventListener('change',e=>{if(e.target.name)complianceDirtyFields.add(e.target.name);});
$('#complianceForm').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=e.submitter;b.disabled=true;try{await loadCompliance();const d={controllerName:f.elements.controllerName.value.trim(),contactEmail:f.elements.contactEmail.value.trim(),storageRegion:f.elements.storageRegion.value,retentionDays:Number(f.elements.retentionDays.value),crossBorderTransfer:f.elements.crossBorderTransfer.value,purposes:[...f.querySelectorAll('[name=purposes]:checked')].map(x=>x.value),publicDataOnly:f.elements.publicDataOnly.checked,advertisingEvidenceRequired:f.elements.advertisingEvidenceRequired.checked,consentConfirmed:f.elements.consentConfirmed.checked};compliance=(await api('/api/portal/compliance',{method:'PUT',body:JSON.stringify(d)})).compliance;complianceDirtyFields.clear();toast(t('complianceSaved'));renderCompliance();}catch(error){toast(error.message);}finally{b.disabled=false;}};
$('#requestForm').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=e.submitter;b.disabled=true;try{compliance=(await api('/api/portal/compliance/requests',{method:'POST',body:JSON.stringify({type:f.elements.type.value,note:f.elements.note.value.trim()})})).compliance;f.reset();toast(t('requestSaved'));renderCompliance();}catch(error){toast(error.message);}finally{b.disabled=false;}};

applyTheme();applyLanguage();for(const id of ['addOwn','addCurrent','refreshAll'])$('#'+id).disabled=true;
const firstLoad=load(),firstGeneration=bootGeneration;
window.zanthosPortalReady=firstLoad.then(()=>{if(firstGeneration!==bootGeneration||sessionExpired)return{ok:false};applyLanguage();startupState.finishedAt=performance.now();return{ok:true};}).catch(error=>{if(firstGeneration===bootGeneration&&!sessionExpired){startupState.finishedAt=performance.now();toast(error.message);}return{ok:false};});
if(!window.zanthosClient?.nativeStartup)startLaunchIntro({ready:window.zanthosPortalReady,language:lang,minimumPlaybackMs:700,maxWaitMs:bootTimeoutMs+1000});
