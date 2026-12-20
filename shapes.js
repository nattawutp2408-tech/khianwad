// แปลงเส้นที่วาดด้วยมือเป็นรูปทรง: ไม่มีส่วนที่แตะหน้าจอ จึงทดสอบแยกได้
const G = 24; // ขนาด 1 ช่องตาราง (หน่วยกระดาน)
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const snap = v => Math.round(v / (G / 2)) * (G / 2);
const box = p => {
  const xs = p.map(a => a[0]), ys = p.map(a => a[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
}
function rdp(p, e) {
  if (p.length < 3) return p.slice();
  let m = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = segDist(p[i], p[0], p[p.length - 1]);
    if (d > m) { m = d; k = i; }
  }
  return m > e ? rdp(p.slice(0, k + 1), e).slice(0, -1).concat(rdp(p.slice(k), e)) : [p[0], p[p.length - 1]];
}
function area(p) {
  let s = 0;
  p.forEach((a, i) => { const b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; });
  return Math.abs(s) / 2;
}
const polyDist = (p, v) => Math.min(...v.slice(1).map((b, i) => segDist(p, v[i], b)));

// ทำขอบที่เกือบตั้งหรือเกือบนอนให้ตรง แล้วดูดเข้าตาราง
function square(v, closed) {
  v = v.map(a => a.slice());
  const fix = (a, b) => {
    const dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]);
    if (dx < dy * 0.22) b[0] = a[0]; else if (dy < dx * 0.22) b[1] = a[1];
  };
  for (let i = 1; i < v.length; i++) fix(v[i - 1], v[i]);
  if (closed) fix(v[0], v[v.length - 1]);
  return v.map(a => [snap(a[0]), snap(a[1])]).filter((a, i, all) => !i || dist(a, all[i - 1]) > 0);
}
function makeLine(p) { return { k: 'poly', closed: false, v: square([p[0], p[p.length - 1]], false) }; }
function makeBox(p, k) {
  const b = box(p), x = snap(b.x), y = snap(b.y);
  let w = Math.max(G / 2, snap(b.x + b.w) - x), h = Math.max(G / 2, snap(b.y + b.h) - y);
  if (k === 'oval' && Math.abs(b.w - b.h) < 0.22 * Math.max(b.w, b.h)) w = h = Math.max(G / 2, snap((b.w + b.h) / 2));
  return { k, x, y, w, h };
}
function makePoly(p) {
  const b = box(p), dg = Math.hypot(b.w, b.h), closed = dist(p[0], p[p.length - 1]) < 0.22 * dg;
  let v;
  if (closed) { // แบ่งที่จุดไกลสุดก่อน เพื่อไม่ให้จุดเริ่มกับจุดจบทับกัน
    let k = 0; p.forEach((a, i) => { if (dist(a, p[0]) > dist(p[k], p[0])) k = i; });
    v = rdp(p.slice(0, k + 1), dg * 0.07).slice(0, -1).concat(rdp(p.slice(k), dg * 0.07));
    v.pop();
    for (let i = 0; i < v.length && v.length > 3;) { // ตัดจุดที่อยู่กลางขอบตรง
      const a = v[(i + v.length - 1) % v.length], c = v[(i + 1) % v.length];
      if (segDist(v[i], a, c) < dg * 0.07) v.splice(i, 1); else i++;
    }
  } else v = rdp(p, dg * 0.07);
  v = square(v, closed);
  return v.length < 2 ? makeFree(p) : { k: 'poly', closed: closed && v.length > 2, v };
}
function makeFree(p) { return { k: 'free', v: rdp(p, 0.8).map(a => a.map(n => Math.round(n * 10) / 10)) }; }

function recognise(p) {
  const b = box(p), dg = Math.hypot(b.w, b.h);
  let len = 0;
  for (let i = 1; i < p.length; i++) len += dist(p[i - 1], p[i]);
  const gap = dist(p[0], p[p.length - 1]);
  const dev = Math.max(...p.map(a => segDist(a, p[0], p[p.length - 1])));
  if (dev < 0.08 * gap + 2 && gap > 0.85 * len) return makeLine(p);
  if (gap < 0.22 * dg && len < 5 * dg) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const off = p.reduce((s, a) => s + Math.abs(Math.hypot((a[0] - cx) / (b.w / 2 || 1), (a[1] - cy) / (b.h / 2 || 1)) - 1), 0) / p.length;
    if (off < 0.09) return makeBox(p, 'oval');
    if (area(p) / (b.w * b.h) > 0.84) return makeBox(p, 'rect');
    const s = makePoly(p);
    return s.k === 'poly' && s.v.length <= 9 ? s : makeFree(p);
  }
  const v = rdp(p, dg * 0.07);
  const mean = p.reduce((s, a) => s + polyDist(a, v), 0) / p.length;
  return v.length <= 7 && mean < 0.005 * dg + 1.5 ? makePoly(p) : makeFree(p);
}
const convert = (raw, as) => as === 'line' ? makeLine(raw) : as === 'poly' ? makePoly(raw) : as === 'free' ? makeFree(raw) : makeBox(raw, as);
const bounds = s => s.v ? box(s.v) : { x: s.x, y: s.y, w: s.w, h: s.h };
const isLine = s => s.k === 'poly' && s.v.length === 2;
function moveBy(s, dx, dy) {
  if (s.v) s.v = s.v.map(a => [a[0] + dx, a[1] + dy]); else { s.x += dx; s.y += dy; }
  s.raw = s.raw.map(a => [a[0] + dx, a[1] + dy]);
}
function resize(s, w, h) {
  if (isLine(s)) {
    const [a, b] = s.v, r = w / (dist(a, b) || 1);
    s.v = [a, [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]];
  } else if (s.v) {
    const b = bounds(s), rx = b.w ? w / b.w : 1, ry = b.h ? h / b.h : 1;
    s.v = s.v.map(a => [b.x + (a[0] - b.x) * rx, b.y + (a[1] - b.y) * ry]);
  } else { s.w = w; s.h = h; }
}
function hit(s, p, r) {
  const b = bounds(s);
  if (s.v) return polyDist(p, s.closed ? s.v.concat([s.v[0]]) : s.v) < r;
  return p[0] > b.x - r && p[0] < b.x + b.w + r && p[1] > b.y - r && p[1] < b.y + b.h + r;
}
// ต่อเส้นร่างที่ปลายชนกันให้เป็นเส้นเดียว เช่น สี่เหลี่ยมที่วาดทีละด้าน
const lenOf = p => p.slice(1).reduce((s, a, i) => s + dist(a, p[i]), 0);
function joinStrokes(list) {
  const l = list.map(p => p.slice()), open = p => dist(p[0], p[p.length - 1]) > 0.2 * lenOf(p);
  for (;;) {
    let best = null;
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j]; if (!open(a) || !open(b)) continue;
      const tol = Math.min(34, Math.max(12, 0.25 * Math.min(lenOf(a), lenOf(b))));
      for (const ra of [0, 1]) for (const rb of [0, 1]) { const d = dist(ra ? a[0] : a[a.length - 1], rb ? b[b.length - 1] : b[0]); if (d < tol && (!best || d < best.d)) best = { d, i, j, ra, rb }; }
    }
    if (!best) return l;
    const a = best.ra ? l[best.i].reverse() : l[best.i], b = best.rb ? l[best.j].reverse() : l[best.j]; l.splice(best.j, 1); l[best.i] = a.concat(b);
  }
}
if (typeof module !== 'undefined') module.exports = { joinStrokes, recognise, resize, bounds, isLine, dist };
