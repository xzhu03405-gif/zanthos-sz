// 2026-12-04 用户令：趋势折线改平滑曲线（单调三次，不会过冲）。
// 纯函数，不依赖 DOM；调用方按断档 segment 分别传入，避免把空档连成假曲线。
export function smoothPath(points, xOf, yOf) {
  const pts = (points || []).filter(p => p && Number.isFinite(xOf(p)) && Number.isFinite(yOf(p)))
    .map(p => ({x: xOf(p), y: yOf(p)}));
  if (!pts.length) return '';
  if (pts.length === 1) return 'M' + fmt(pts[0].x) + ' ' + fmt(pts[0].y);
  if (pts.length === 2) return 'M' + fmt(pts[0].x) + ' ' + fmt(pts[0].y) + 'L' + fmt(pts[1].x) + ' ' + fmt(pts[1].y);
  let d = 'M' + fmt(pts[0].x) + ' ' + fmt(pts[0].y);
  const tangents = monotoneTangents(pts);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    const h = p1.x - p0.x;
    if (!(h > 0)) { d += 'L' + fmt(p1.x) + ' ' + fmt(p1.y); continue; }
    const c1x = p0.x + h / 3, c1y = p0.y + tangents[i] * h / 3;
    const c2x = p1.x - h / 3, c2y = p1.y - tangents[i + 1] * h / 3;
    d += 'C' + fmt(c1x) + ' ' + fmt(c1y) + ' ' + fmt(c2x) + ' ' + fmt(c2y) + ' ' + fmt(p1.x) + ' ' + fmt(p1.y);
  }
  return d;
}

function monotoneTangents(pts) {
  const n = pts.length, delta = new Array(n - 1), m = new Array(n);
  for (let i = 0; i < n - 1; i++) delta[i] = (pts[i + 1].y - pts[i].y) / (pts[i + 1].x - pts[i].x);
  m[0] = delta[0];
  m[n - 1] = delta[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = delta[i - 1] * delta[i] <= 0 ? 0 : (delta[i - 1] + delta[i]) / 2;
  // Fritsch-Carlson 修正：限制切线，保证每段单调且不过冲。
  for (let i = 0; i < n - 1; i++) {
    if (delta[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / delta[i], b = m[i + 1] / delta[i], s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * delta[i];
      m[i + 1] = t * b * delta[i];
    }
  }
  return m;
}

const fmt = v => Math.abs(v) < 1e-9 ? '0' : Number(v.toFixed(2)).toString();
