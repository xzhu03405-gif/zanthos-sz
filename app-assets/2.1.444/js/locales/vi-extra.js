// ZANTHOS vi 增量（SZ 补译，2026-10-13）——格式同 vi.js：["中文","Tiếng Việt"]
// 说明：键名以各端稿的 data-i18n 为准；本文件只提供"值"。集成待下次发版。
export const entries = [
  ["看板", "Bảng điều khiển"],
  ["报表", "Báo cáo"],
  ["素材", "Tài nguyên"],
  ["最新报表", "Báo cáo mới nhất"],
  ["素材检索", "Tìm kiếm tài nguyên"],
  ["手机版", "Phiên bản di động"],
  ["榜单", "Bảng xếp hạng"],
  ["只读视图", "Chế độ chỉ đọc"],
  ["客户数据端", "Cổng dữ liệu khách hàng"],
  ["今日看板", "Bảng điều khiển hôm nay"],
  ["数据看板", "Bảng điều khiển dữ liệu"],
  ["告警", "Cảnh báo"],
  ["账号状态", "Trạng thái tài khoản"],
  ["账号（只读）", "Tài khoản (chỉ đọc)"],
  ["设置", "Thiết lập"],

// 2026-10-14 06:1x 并入：吉林端派单回执（J1两键 + J2-② 十项；逐词可溯，见
//   collab/taildrop-inbox/JL-vi-supply-J1-J2-20261014.json）。
//   组 B（边界声明句 5 项）系 jl 建议稿，**待官方语言包定稿后覆盖**（其明示不宣称权威）。
  // --- J1今日项（我方 S2 越南语接线验证时截图实测暴露的中文残留）---
  ["最近监测账号", "Tài khoản theo dõi gần đây"],
  ["查看全部", "Xem tất cả"],
  // --- J2-② 组 A：术语级（可溯 S1 定稿 16 键）---
  ["榜单（只读，无数据时显示空态）", "Bảng xếp hạng (chỉ đọc; khi không có dữ liệu thì hiển thị trạng thái rỗng)"],
  ["不推送手机", "không đẩy thông báo tới điện thoại"],
  ["仅在内网访问", "Chỉ truy cập trong mạng nội bộ"],
  ["顶部导航即后台版六大区块", "Điều hướng phía trên là sáu khu vực của bản máy chủ"],
  ["默认界面语言为越南语（可切中文/英文）", "Ngôn ngữ giao diện mặc định là Tiếng Việt (có thể chuyển sang tiếng Trung / tiếng Anh)"],
  // --- J2-② 组 B：边界声明句（jl 建议稿，待官方覆盖）---
  ["免登录：本交付不含登录表单/口令字段/登录跳转", "Không cần đăng nhập: bản này không có biểu mẫu đăng nhập / trường mật khẩu / chuyển hướng đăng nhập"],
  ["仅内网：所有引用 host 均为内网/回环/tailnet，无公网域名", "Chỉ mạng nội bộ: mọi host được tham chiếu đều thuộc mạng nội bộ / loopback / tailnet, không có tên miền công cộng"],
  ["四端：页面集含四端标识", "Bốn phía: bộ trang có nhãn định danh bốn phía"],
  ["无内联密钥", "Không có khóa nội tuyến (inline secret)"],
  ["本轮不改生产、不覆盖已签名 2.1.225 产物", "Đợt này không sửa môi trường sản xuất, không ghi đè sản phẩm đã ký 2.1.225"],
];

// 兼容：旧引用若走 window 仍可用
if (typeof window !== "undefined") window.ZANTHOS_VI_EXTRA = entries;
