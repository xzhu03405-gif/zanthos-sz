// Customer-facing wording only. Internal identifiers, API payloads and stored data stay unchanged.
// Keep replacements literal and reversible so technical meaning is never silently changed.
const zhExact = new Map(Object.entries({
  '采集设置':'数据更新设置',
  '调度状态':'自动任务状态',
  '运行状态':'服务运行情况',
  '请求运行状态':'服务响应情况',
  '存储统计':'数据保存情况',
  '立即采集一轮':'立即更新一次数据',
  '外部数据推送':'接收外部数据',
  '复制推送地址':'复制接收地址',
  '重置 Token':'生成新的推送密钥',
  '自动化连接':'自动发送设置',
  '自动化连接状态':'自动发送状态',
  '启用自动化 Webhook':'启用自动发送',
  '选择需要发送的事件':'选择要自动发送的内容',
  '保存自动化连接':'保存自动发送设置',
  '发送测试事件':'发送一条测试消息',
  '生成新签名密钥':'生成新的安全密钥',
  '分析数据仓':'分析数据',
  '分析数据仓状态':'分析数据状态',
  '立即同步分析数据':'立即更新分析数据',
  '下载分析数据仓':'下载分析数据',
  '访问归因':'访问来源统计',
  '归因配置':'访问来源设置',
  '保存 Matomo 连接':'保存访问统计设置',
  '发送 Matomo 测试事件':'测试访问统计连接',
  '客户运营连接':'客户服务连接',
  '保存客户运营连接':'保存客户服务连接',
  '补同步全部网页用户':'重新同步全部网页用户',
  '内容库连接':'内容资料库连接',
  '保存 Strapi 连接':'保存内容库设置',
  '测试 Strapi':'测试内容库连接',
  '保存 API 配置':'保存智能服务设置',
  '官方 API 文档':'官方接入说明',
  '模型通道与运行状态':'智能服务状态',
  '资料来源与数据使用':'资料从哪里来、怎样使用',
  '本次外发用途与清单':'本次会发送什么、用于什么',
  '尚需核实的判断':'还需要人工确认的内容',
  '查看本次审核依据':'查看本次检查依据',
  '流程与词库':'内容规则',
  '保存流程提示词':'保存内容规则',
  '当前词库':'当前用词规则',
  '可用后台数据':'可以读取的数据',
  '读取并核验':'读取并检查',
  '查看采样数据':'查看详细数据',
  '查看采样数据（条）':'查看详细数据',
  '各平台账号状态数据来源':'账号状态从哪里获取',
  '口径与更新时间':'计算方式和更新时间',
  '立即同步作品数据':'立即更新作品数据',
  '同步作品数据':'更新作品数据',
  '数据图表':'查看数据图表',
  '图表下载':'下载图表',
  '导出最近 24 小时 CSV':'下载最近 24 小时表格',
  '导出最近 7 天 CSV':'下载最近 7 天表格',
  'CSV':'下载表格（CSV）',
  'JSON':'下载原始数据（JSON）',
  '最近作品与互动数据':'最近作品和观众互动',
  '扫码登录':'扫码重新登录',
  '本机重新登录':'在本机重新登录',
  '恢复登录':'继续登录',
  '管理登录':'登录管理',
  '前往本人登录 →':'去登录自己的账号 →',
  '登录 / 检查此频道后台':'登录并检查此频道',
  '清空风险提示记录':'清空提醒记录',
  '查看原因':'查看原因和处理方法',
  '没有恢复码，提交管理员协助':'没有恢复码，请管理员协助',
  '从网址导入':'从网页链接导入',
  '下载提取文本':'下载识别出的文字',
  '取消文件处理':'停止处理文件',
  '生成方式':'生成内容的方式',
  '整理选题':'整理可做的选题',
  '聚合后的问题与反馈':'整理后的问题和反馈',
  '本次创作依据':'本次内容参考了什么',
  '查看账号资料与历史依据':'查看账号资料和过去记录',
  '可复用的表达方法':'下次还能使用的方法',
  '从本次复盘保存候选方法':'保存本次总结出的可用方法',
  '确认复盘与下一次行动':'确认本次总结和下一步',
  '评论分类与纠正':'检查评论分类',
  '加入公开信号':'加入观众需求线索',
  '用当前模型拆解结构':'用智能服务分析结构',
  '将这份拆解用于拍摄方案':'把这份分析用于拍摄方案',
  '本地通用提纲，请补充自己的真实演示；尚非定稿':'这是本机生成的初稿。请补充真实演示后再定稿。',
  '模型草稿，发布前需审核':'这是智能服务生成的草稿，发布前请人工检查。',
  '保存为新版本':'保存新版本',
  '将已保存方案送审':'检查已保存的方案',
  '登记发布，按同一时长复盘':'登记已发布作品，并在相同时间后对比效果',
  '同账号较早作品（可选）':'选择一条过去作品作对比（可不选）',
  '复盘时点':'发布多久后对比',
  '读取历史快照对比':'读取过去记录并对比',
  '管理记录':'记录管理',
  '删除此内容记录':'删除这条内容记录',
  '显示密码':'显示密码',
  '记住我（30 天）':'自动登录（30 天）'
  ,'新建 IP 群组':'新建品牌或创作者分组'
  ,'大账号 IP 名称':'品牌或创作者名称'
  ,'关联旗下平台账号':'选择这个品牌或创作者包含的账号'
  ,'所属 IP 群组':'所属品牌或创作者分组'
  ,'UID':'平台账号编号'
  ,'房间号（B站用于取舰长数）':'B站直播间编号（用于读取舰长数）'
  ,'登录 Cookie（可选，本人账号可自动抓取）':'高级：手动填写网页登录信息（通常不用）'
  ,'抖音/快手填 Cookie 后可自动抓粉丝数；B站填 Cookie 可提升限流容错。留空则用公开接口。':'请优先使用运营站的登录窗口。只有技术人员明确指导时才手动填写；填写后会加密保存在本机。'
  ,'自有数据接口 URL':'自有数据接收地址'
  ,'需返回 JSON：{ followers, paidUsers, status }':'返回内容需包含粉丝数、付费用户数和账号状态。'
  ,'启用监控':'开始自动更新这个账号'
  ,'当前状态':'账号当前状态'
  ,'状态备注 / 处罚原因':'补充说明或平台处罚原因'
  ,'数据来源':'数据从哪里获取'
}));

const zhRules = [
  [/Webhook/g,'自动通知'],
  [/Token/g,'访问密钥'],
  [/API Key/g,'接口访问密钥'],
  [/API/g,'接口'],
  [/RPA/g,'自动化工具'],
  [/SQLite 数据仓/g,'分析数据文件'],
  [/数据仓/g,'分析数据'],
  [/P95/g,'大多数成功请求'],
  [/当前在途/g,'正在处理'],
  [/在途/g,'处理中'],
  [/快照/g,'历史记录'],
  [/采集/g,'获取数据'],
  [/调度/g,'自动任务'],
  [/凭据/g,'登录信息'],
  [/归因/g,'来源统计'],
  [/复盘/g,'效果对比'],
  [/基线/g,'对比数据'],
  [/口径/g,'计算方式'],
  [/模型通道/g,'智能服务'],
  [/模型/g,'智能服务'],
  [/IP 群组/g,'品牌或创作者分组'],
  [/去重样本/g,'去除重复后的记录'],
  [/样本/g,'记录']
];

const zhTwRules = [
  [/Webhook/g,'自動通知'],[/Token/g,'存取金鑰'],[/API/g,'介面'],[/RPA/g,'自動化工具'],
  [/P95/g,'大多數成功請求'],[/快照/g,'歷史記錄'],[/採集/g,'取得資料'],[/調度/g,'自動工作'],
  [/憑據/g,'登入資訊'],[/歸因/g,'來源統計'],[/復盤/g,'效果比較'],[/基線/g,'比較資料'],[/口徑/g,'計算方式'],[/模型/g,'智慧服務']
];

const enRules = [
  [/Webhook/g,'automatic notification'],[/Token/g,'access key'],[/credentials/gi,'sign-in information'],
  [/snapshot/gi,'saved data record'],[/P95/g,'time for most successful requests'],[/baseline/gi,'comparison'],
  [/attribution/gi,'visit source'],[/model channel/gi,'AI service']
];

const zhStandalone=new Map(Object.entries({
  'Webhook':'自动通知','Token':'访问密钥','API':'接口','RPA':'自动化工具','P95':'大多数成功请求',
  'SQLite 数据仓':'分析数据文件','数据仓':'分析数据','当前在途':'正在处理','在途':'处理中',
  '快照':'历史记录','采集':'获取数据','调度':'自动任务','凭据':'登录信息','归因':'来源统计',
  '复盘':'效果对比','基线':'对比数据','口径':'计算方式','模型':'智能服务'
}));
const zhTwStandalone=new Map(Object.entries({
  'Webhook':'自動通知','Token':'存取金鑰','API':'介面','RPA':'自動化工具','P95':'大多數成功請求',
  '快照':'歷史記錄','採集':'取得資料','調度':'自動工作','憑據':'登入資訊','歸因':'來源統計',
  '復盤':'效果比較','基線':'比較資料','口徑':'計算方式','模型':'智慧服務'
}));
const enStandalone=new Map(Object.entries({
  'Webhook':'automatic notification','Token':'access key','credentials':'sign-in information',
  'snapshot':'saved data record','P95':'time for most successful requests','baseline':'comparison',
  'attribution':'visit source','model channel':'AI service'
}));

// DOM text may include account names and customer-authored content. Only whole-label
// replacements are safe there; broader phrase rules are reserved for strings that
// the application deliberately passes through t().
export function plainLanguageExactText(value,language='zh'){
  if(typeof value!=='string'||!value)return value;
  if(language==='zh')return zhExact.get(value)||zhStandalone.get(value)||value;
  if(language==='zh-TW')return zhTwStandalone.get(value)||value;
  if(language==='en')return enStandalone.get(value)||enStandalone.get(value.toLowerCase())||value;
  return value;
}

export function plainLanguageText(value,language='zh'){
  if(typeof value!=='string'||!value)return value;
  let output=plainLanguageExactText(value,language);
  if(language==='zh'){
    for(const [pattern,replacement] of zhRules)output=output.replace(pattern,replacement);
  }else if(language==='zh-TW'){
    for(const [pattern,replacement] of zhTwRules)output=output.replace(pattern,replacement);
  }else if(language==='en'){
    for(const [pattern,replacement] of enRules)output=output.replace(pattern,replacement);
  }
  return output;
}

export const plainLanguageDictionary=Object.freeze(Object.fromEntries(zhExact));
