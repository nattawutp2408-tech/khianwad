/* หน้าวาดแบบเต็มจอ: แก้ที่ D ซึ่งเป็นรูปหนึ่งรูปในบันทึก
   D.cell = เมตรต่อ 1 ช่อง  s.fix = ด้านที่ผู้ใช้ใส่ขนาดเอง
   ขนาดแรกที่ใส่กำหนดมาตราส่วนทั้งรูป (รูปไม่ขยาย) ขนาดถัดไปจึงปรับความยาวตามมาตราส่วนนั้น */
const path = s => 'M' + s.map(p => p[0] + ' ' + p[1]).join('L') + (s.length < 2 ? 'l.1 0' : '');

const UNITS = { 'มม.': 0.001, 'ซม.': 0.01, 'ม.': 1 };
const fixed = d => d.shapes.reduce((n, s) => n + Object.keys(s.fix || {}).length, 0);
const fmt = (d, len) => { const v = len / G * d.cell / UNITS[d.unit], k = d.unit === 'ม.' ? 2 : d.unit === 'ซม.' ? 1 : 0; return String(+v.toFixed(k)); };
// ทุกด้านที่ใส่ขนาดได้ของรูปหนึ่ง พร้อมตำแหน่งป้าย
const isFit = s => s.k === 'door' || s.k === 'win', isWall = s => s.k === 'rect' || s.k === 'poly';
const layers = d => d.shapes.filter(s => !isFit(s)).concat(d.shapes.filter(isFit)); // ประตูหน้าต่างทับผนัง
const COLS = { door: 0.8, win: 1.2 };
function areaText(s, d) {
  if (!fixed(d) && !d.old) return ''; const a = s.k === 'rect' ? s.w * s.h : s.k === 'oval' ? Math.PI * s.w * s.h / 4 : area(s.v), m = a / G / G * d.cell * d.cell, all = s.k === 'oval' && s.w === s.h ? 1 : s.v ? s.v.length : 2;
  const n = (v, k) => (+v.toFixed(k)).toLocaleString('en-US', { maximumFractionDigits: k });
  return (Object.keys(s.fix || {}).length >= all ? '' : '≈ ') + (d.unit === 'ม.' || m >= 1 ? n(m, 2) + ' ตร.ม.' : n(m * 1e4, 1) + ' ตร.ซม.');
}
function sides(s, z) {
  const b = bounds(s);
  if (isFit(s)) { const [p, q] = s.v, l = dist(p, q) || 1, sg = s.flip & 2 ? 1 : -1; return [{ k: '0', len: l, x: (p[0] + q[0]) / 2 + (p[1] - q[1]) / l * z * 1.4 * -sg, y: (p[1] + q[1]) / 2 + (q[0] - p[0]) / l * z * 1.2 * -sg + z / 3 }]; }
  if (s.k === 'rect') return [{ k: 'w', len: s.w, x: b.x + b.w / 2, y: b.y - z * 0.6 }, { k: 'h', len: s.h, x: b.x + b.w + z * 0.5, y: b.y + b.h / 2 + z / 3, a: 'start' }];
  if (s.k === 'oval') return s.w === s.h ? [{ k: 'w', len: s.w, x: b.x + b.w / 2, y: b.y + b.h + z * 1.3, pre: '⌀ ' }] : [{ k: 'w', len: s.w, x: b.x + b.w / 2, y: b.y - z * 0.6 }, { k: 'h', len: s.h, x: b.x + b.w + z * 0.5, y: b.y + b.h / 2 + z / 3, a: 'start' }];
  if (s.k !== 'poly') return [];
  const v = s.closed ? s.v.concat([s.v[0]]) : s.v, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  return v.slice(1).map((q, i) => {
    const p = v[i], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, up = Math.abs(q[0] - p[0]) < Math.abs(q[1] - p[1]);
    return up ? { k: String(i), len: dist(p, q), x: mx + (mx < cx ? -1 : 1) * z * 0.5, y: my + z / 3, a: mx < cx ? 'end' : 'start' } : { k: String(i), len: dist(p, q), x: mx, y: my + (my > cy ? z * 1.3 : -z * 0.6) };
  });
}
function shapeSvg(s, d, { dims = true, names = true, on = false, z = 14, w = 3, tags = null } = {}) {
  const b = bounds(s), X = (x, y, t, c, a = 'middle', g = '') => `<text x="${x}" y="${y}" font-size="${z}" style="stroke-width:${z * 0.3}" text-anchor="${a}" fill="var(--${c})" ${g}>${esc(t)}</text>`;
  const st = `fill="none" stroke="var(--${on ? 'bt' : 'ink'})" stroke-width="${s.k === 'free' ? w * 0.85 : w}" stroke-linejoin="round" stroke-linecap="round"`;
  let o = '';
  if (s.k === 'rect') o = `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" ${st}/>`;
  else if (s.k === 'oval') o = `<ellipse cx="${s.x + s.w / 2}" cy="${s.y + s.h / 2}" rx="${s.w / 2}" ry="${s.h / 2}" ${st}/>`;
  else if (s.k === 'poly') o = `<path d="${path(s.v)}${s.closed ? 'Z' : ''}" ${st}/>`;
  else if (s.k === 'label') return X(s.v[0][0], s.v[0][1], s.name, on ? 'bt' : 'ink');
  else if (s.k === 'arrow') { const [a, c] = s.v, l = dist(a, c) || 1, ux = (c[0] - a[0]) / l, uy = (c[1] - a[1]) / l, e = Math.min(z * 0.9, l / 2), q = r => `${c[0] - ux * e - uy * e * r} ${c[1] - uy * e + ux * e * r}`; o = `<path d="M${a.join(' ')}L${c.join(' ')}M${q(0.6)}L${c.join(' ')}L${q(-0.6)}" ${st}/>`; }
  else if (isFit(s)) {
    const [a, c] = s.v, l = dist(a, c) || 1, sg = s.flip & 2 ? -1 : 1, nx = (c[1] - a[1]) / l * sg, ny = -(c[0] - a[0]) / l * sg, ln = `fill="none" stroke="var(--${on ? 'bt' : 'ink'})" stroke-width="${w * 0.7}"`;
    o = `<path d="M${a.join(' ')}L${c.join(' ')}" stroke="var(--bg)" stroke-width="${w * 2.2}"/>`;
    if (s.k === 'win') { const g = w * 1.3; o += `<path d="M${a[0] + nx * g} ${a[1] + ny * g}L${c[0] + nx * g} ${c[1] + ny * g}L${c[0] - nx * g} ${c[1] - ny * g}L${a[0] - nx * g} ${a[1] - ny * g}ZM${a.join(' ')}L${c.join(' ')}" ${ln}/>`; }
    else { const [h, f] = s.flip & 1 ? [c, a] : [a, c], t = [h[0] + nx * l, h[1] + ny * l], cr = (t[0] - h[0]) * (f[1] - h[1]) - (t[1] - h[1]) * (f[0] - h[0]); o += `<path d="M${h.join(' ')}L${t.join(' ')}A${l} ${l} 0 0 ${cr > 0 ? 1 : 0} ${f.join(' ')}" ${ln}/>`; }
  }
  else { let p = 'M' + s.v[0].join(' '); for (let i = 1; i < s.v.length - 1; i++) p += `Q${s.v[i].join(' ')} ${(s.v[i][0] + s.v[i + 1][0]) / 2} ${(s.v[i][1] + s.v[i + 1][1]) / 2}`; o = `<path d="${p}L${s.v[s.v.length - 1].join(' ')}" ${st}/>`; }
  const known = fixed(d) || d.old;
  if (dims) for (const e of sides(s, z)) {
    const mine = s.fix?.[e.k]; if (!known && !on) continue; if (known && !mine && !on && !d.old) continue; // ด้านที่ยังไม่ได้ใส่ขนาด แสดงเฉพาะตอนเลือกรูปนั้น
    const t = known ? `${mine ? '' : '≈ '}${e.pre || ''}${fmt(d, e.len)} ${d.unit}` : 'ใส่ขนาด';
    o += X(e.x, e.y, t, mine ? 'bt' : 'dim', e.a, on ? 'text-decoration="underline"' : '');
    if (tags) { const wd = t.length * z * 0.56; tags.push({ s, k: e.k, x: e.a === 'start' ? e.x : e.a === 'end' ? e.x - wd : e.x - wd / 2, y: e.y - z, w: wd, h: z * 1.3 }); }
  }
  const ar = names && s.area && areaText(s, d);
  if (names && s.name) o += X(b.x + b.w / 2, b.y + b.h / 2 + z / 3 + (isLine(s) ? z * 1.5 : 0) - (ar ? z * 0.7 : 0), s.name, 'ink');
  if (ar) o += X(b.x + b.w / 2, b.y + b.h / 2 + z / 3 + (s.name ? z * 0.7 : 0), ar, 'bt');
  return o;
}
function frame(d, px, py) { const b = box(d.shapes.flatMap(s => { const q = bounds(s); return [[q.x, q.y], [q.x + q.w, q.y + q.h]]; })), m = Math.max(b.w, b.h, 24); return { x: b.x - m * px, y: b.y - m * py, w: b.w + 2 * m * px, h: b.h + 2 * m * py }; }
function drawSvg(d, cls, small) {
  const b = small ? frame(d, 0.06, 0.06) : frame(d, 0.28, 0.12), z = Math.max(b.w, b.h * 1.2) / 24;
  return `<svg class="${cls}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" role="img" aria-label="รูปวาด">${layers(d).map(s => shapeSvg(s, d, { dims: !small, names: !small, z, w: z * (small ? 0.7 : 0.18) })).join('')}</svg>`;
}
async function drawPng(d) {
  const b = frame(d, 0.28, 0.12), z = Math.max(b.w, b.h * 1.2) / 30, k = 1600 / Math.max(b.w, b.h), g = layers(d).map(s => shapeSvg(s, d, { z, w: z * 0.18 })).join('').replace(/var\(--ink\)/g, '#141a2b').replace(/var\(--bt\)/g, '#1f48c9').replace(/var\(--dim\)/g, '#56607a').replace(/var\(--bg\)/g, '#fff');
  const im = new Image();
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.w * k}" height="${b.h * k}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" font-family="sans-serif"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#fff"/>${g}</svg>`);
  await im.decode();
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
  return new Promise(r => c.toBlob(r, 'image/png'));
}

let D = null, before = '', tool = 'draw', picked = null, cam = { x: 0, y: 0, z: 1 }, steps = [], redo = [], line = null, grab = null, pinch = null, tags = [];
const bd = $('board'), fingers = new Map(), sel = () => D?.shapes.find(s => s.id === picked);
const hintD = t => { $('dmsg').textContent = t; };
const pack = () => JSON.stringify({ shapes: D.shapes, cell: D.cell, unit: D.unit, old: D.old });
const mark = () => { steps.push(pack()); if (steps.length > 80) steps.shift(); redo = []; };
const unpack = j => { Object.assign(D, JSON.parse(j)); $('cunit').value = D.unit; if (!sel()) picked = null; touch(); pick(picked); if (D.shapes.length) seeAll(); };
function startDraw(b) { D = b; before = pack(); steps = []; redo = []; picked = null; $('cunit').value = D.unit; setTool('draw'); pick(null); requestAnimationFrame(fit); }
const handles = s => s.k === 'free' || s.k === 'label' ? [] : s.v ? s.v.map((p, i) => ({ i, p })) : [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b], i) => ({ i, p: [s.x + a * s.w, s.y + b * s.h] }));
function paintD() {
  if (!D) return; const W = bd.clientWidth / cam.z, H = bd.clientHeight / cam.z, u = 1 / cam.z, s = sel(); tags = [];
  let g = G; while (g * cam.z < 14) g *= 2; while (g * cam.z > 60) g /= 2;
  bd.setAttribute('viewBox', `${cam.x} ${cam.y} ${W} ${H}`);
  bd.innerHTML = `<defs><pattern id="g" width="${g}" height="${g}" patternUnits="userSpaceOnUse"><path d="M${g} 0H0V${g}" fill="none" stroke="var(--grid)" stroke-width="${u}"/></pattern></defs><rect x="${cam.x}" y="${cam.y}" width="${W}" height="${H}" fill="url(#g)"/>` +
    layers(D).map(q => shapeSvg(q, D, { on: q === s, z: 15 * u, w: 3 * u, tags })).join('') + (s ? handles(s).map(h => `<circle cx="${h.p[0]}" cy="${h.p[1]}" r="${8 * u}" fill="var(--bg)" stroke="var(--bt)" stroke-width="${3 * u}"/>`).join('') : '') +
    (line ? `<path d="${path(line)}" fill="none" stroke="var(--dim)" stroke-width="${3 * u}" stroke-linecap="round"/>` : '');
  const sk = s ? s.sk : D.shapes.some(q => q.sk); $('tidy').hidden = !sk || !!line; $('tidy').textContent = s ? 'ปรับรูปนี้ให้ตรง' : 'ปรับให้ตรง';
  $('dempty').hidden = D.shapes.length > 0 || !!line;
}
function pick(id) { picked = id; const s = sel(); $('sel').hidden = !s; if (s) {
    const basic = !['door', 'win', 'arrow', 'label'].includes(s.k), shut = s.k === 'rect' || s.k === 'oval' || s.closed;
    $('s-dim').hidden = ['free', 'arrow', 'label'].includes(s.k); $('s-kind').hidden = !basic; $('s-area').hidden = !shut; $('s-area').setAttribute('aria-pressed', !!s.area);
    $('s-name').hidden = isFit(s) || s.k === 'arrow'; $('s-name').textContent = s.k === 'label' ? 'แก้ข้อความ' : 'ชื่อ'; $('s-turn').hidden = s.k === 'label'; $('s-turn').textContent = s.k === 'door' ? 'พลิกบาน' : 'หมุน';
  } paintD(); }
const at2 = e => { const r = bd.getBoundingClientRect(); return [(e.clientX - r.left) / cam.z + cam.x, (e.clientY - r.top) / cam.z + cam.y]; };
const hitS = (s, p) => { if (s.k !== 'label') return hit(s, p, (isFit(s) ? 20 : 14) / cam.z); const w = Math.max(20, s.name.length * 4.5) / cam.z, h = 22 / cam.z, [x, y] = s.v[0]; return Math.abs(p[0] - x) < w && p[1] > y - h && p[1] < y + h / 2; };
const find = p => layers(D).reverse().filter(s => hitS(s, p)).sort((a, b) => { const x = bounds(a), y = bounds(b); return x.w * x.h - y.w * y.h; })[0];
const edge = (s, p) => s.k === 'label' ? hitS(s, p) : polyDist(p, s.v ? (s.closed ? s.v.concat([s.v[0]]) : s.v) : [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h], [s.x, s.y]]) < 16 / cam.z;
const two = () => { const [a, b] = [...fingers.values()]; return { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 }; };
const corners = not => D.shapes.filter(s => s !== not && (isWall(s) || s.k === 'oval')).flatMap(s => s.v || handles(s).map(h => h.p));
function magnet(p, not) { // ปลายเส้นดูดเข้ามุมของรูปอื่นที่อยู่ใกล้
  let m = 15 / cam.z, r = null; for (const c of corners(not)) { const d = dist(c, p); if (d < m) { m = d; r = c; } } return r && r.slice();
}
function scaleS(s, k) { const o = { ...s }; if (s.v) o.v = s.v.map(a => [a[0] * k, a[1] * k]); else for (const x of ['x', 'y', 'w', 'h']) o[x] = s[x] * k; return o; }
const inView = (p, f) => scaleS(f(p.map(a => [a[0] * cam.z, a[1] * cam.z])), 1 / cam.z); // เดาทรงตามขนาดที่เห็นบนจอ

/* แปลงลายมือที่ร่างไว้เป็นเส้นตรงและรูปทรง ทั้งหมดหรือเฉพาะรูปที่เลือก */
function edgesOf(not) { return D.shapes.filter(s => !not.includes(s) && isWall(s)).flatMap(s => { const v = s.v || handles(s).map(h => h.p), c = s.v && !s.closed ? v : v.concat([v[0]]); return c.slice(1).map((q, i) => [c[i], q]); }); }
function toEdge(p, list) { let m = 22 / cam.z, r = null; for (const [a, b] of list) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)), q = [a[0] + t * dx, a[1] + t * dy], d = dist(p, q); if (d < m) { m = d; r = q; } } return r; }
function straighten() {
  const one = sel(), src = one ? [one] : D.shapes.filter(s => s.sk); if (!src.length) return; mark();
  const big = src.filter(s => { const b = box(s.raw); return Math.hypot(b.w, b.h) * cam.z > 26; }), small = src.filter(s => !big.includes(s)).map(s => ({ ...s, sk: false })); // รอยเล็ก เช่น ตัวหนังสือ คงเป็นลายมือ
  const made = joinStrokes(big.map(s => s.raw.map(a => [a[0] * cam.z, a[1] * cam.z]))).map((p, i) => ({ ...scaleS(recognise(p), 1 / cam.z), id: Date.now() + i, name: '', fix: {}, sk: false, raw: p.map(a => [a[0] / cam.z, a[1] / cam.z]) }));
  if (one && made.length === 1) Object.assign(made[0], { id: one.id, name: one.name });
  D.shapes = D.shapes.filter(s => !src.includes(s)).concat(small); const near = 12 / cam.z, order = s => s.k === 'rect' ? 0 : s.k === 'poly' && s.closed ? 1 : s.k === 'oval' ? 2 : 3;
  for (const s of made.sort((a, b) => order(a) - order(b))) {
    if (s.k === 'rect') { // ขอบที่ห่างกันนิดเดียวให้ชิดกัน
      const c = corners(s), pull = (v, i) => { let m = near, r = v; for (const q of c) if (Math.abs(q[i] - v) < m) { m = Math.abs(q[i] - v); r = q[i]; } return r; };
      const x = pull(s.x, 0), y = pull(s.y, 1), x2 = pull(s.x + s.w, 0), y2 = pull(s.y + s.h, 1); if (x2 > x && y2 > y) Object.assign(s, { x, y, w: x2 - x, h: y2 - y });
    } else if (s.k === 'poly' && !s.closed) {
      const n = s.v.length, flat = n === 2 && Math.abs(s.v[0][1] - s.v[1][1]) < 1e-6, up = n === 2 && Math.abs(s.v[0][0] - s.v[1][0]) < 1e-6, el = edgesOf([s]);
      for (const i of [0, n - 1]) { const m = magnet(s.v[i], s) || toEdge(s.v[i], el); if (!m) continue; if (flat) s.v[i] = [m[0], s.v[i][1]]; else if (up) s.v[i] = [s.v[i][0], m[1]]; else s.v[i] = m.slice(); }
    }
    D.shapes.push(s);
  }
  touch(); pick(one && made.length === 1 ? made[0].id : null); hintD('ปรับแล้ว แตะรูปเพื่อใส่ขนาด ถ้าไม่ถูกใจกด ย้อน');
}
$('tidy').onclick = straighten;

/* ประตูหน้าต่างเกาะผนัง: จำตำแหน่งบนด้านไว้ แล้วย้ายตามเมื่อผนังเปลี่ยน */
const wallEdges = s => { const v = s.v || handles(s).map(h => h.p), c = s.v && !s.closed ? v : v.concat([v[0]]); return c.slice(1).map((q, i) => [c[i], q]); };
function nearWall(p, reach) { let best = null; for (const s of D.shapes.filter(isWall)) wallEdges(s).forEach(([a, b], i) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)), d = dist(p, [a[0] + t * dx, a[1] + t * dy]); if (d < reach && (!best || d < best.d)) best = { d, id: s.id, i, t, a, b }; }); return best; }
function sit(f, a, b, t, len) { const L = dist(a, b) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, l = Math.min(len, L), m = Math.max(l / 2, Math.min(L - l / 2, t * L)); f.v = [[a[0] + ux * (m - l / 2), a[1] + uy * (m - l / 2)], [a[0] + ux * (m + l / 2), a[1] + uy * (m + l / 2)]]; }
const center = f => [(f.v[0][0] + f.v[1][0]) / 2, (f.v[0][1] + f.v[1][1]) / 2];
const hold = () => D.shapes.filter(isFit).map(f => ({ id: f.id, len: dist(...f.v), w: nearWall(center(f), 3 / cam.z) })).filter(x => x.w);
function follow(list, only) { for (const x of list) { const f = D.shapes.find(s => s.id === x.id), s = D.shapes.find(s => s.id === x.w.id); if (!f || !s || (only && s.id !== only)) continue; const e = wallEdges(s)[x.w.i]; if (e) sit(f, e[0], e[1], x.w.t, x.len); } }
function setSide(s, k, m) { const h = hold(), r = setSide1(s, k, m); if (!r) follow(h, s.id); return r; }
/* ใส่ขนาดด้านหนึ่ง คืนข้อความถ้าทำไม่ได้ */
function setSide1(s, k, metres) {
  const e = sides(s, 1).find(x => x.k === k); if (!e || !(e.len > 0)) return 'ใส่ขนาดด้านนี้ไม่ได้';
  const only = fixed(D) === (s.fix?.[k] ? 1 : 0);
  if (only) { mark(); D.cell = metres / (e.len / G); D.old = false; s.fix = { [k]: 1 }; return ''; }
  const L = metres / D.cell * G;
  if (L > e.len * 2000 || L < e.len / 2000) return 'ขนาดนี้ต่างจากรูปมากเกินไป ตรวจหน่วยอีกครั้ง';
  if (!s.v) { mark(); if (s.k === 'oval' && s.w === s.h) s.w = s.h = L; else s[k] = L; s.fix = { ...s.fix, [k]: 1 }; return ''; }
  const n = s.v.length, i = +k, a = s.v[i], c = s.v[(i + 1) % n], r = L / e.len - 1, dx = (c[0] - a[0]) * r, dy = (c[1] - a[1]) * r;
  const v = s.v.map(p => p.slice()), fix = { ...s.fix }, along = j => { const p = s.v[j], q = s.v[(j + 1) % n], l = dist(p, q) || 1; return Math.abs((q[0] - p[0]) * dy - (q[1] - p[1]) * dx) < 1e-6 + 0.02 * l * Math.hypot(dx, dy); };
  if (!s.closed) for (let j = i + 1; j < n; j++) v[j] = [v[j][0] + dx, v[j][1] + dy];
  else { // รูปปิด: เลื่อนด้านถัดไปจนถึงด้านที่ขนานกัน แล้วให้ด้านนั้นยืดหรือหดแทน เลือกด้านที่ยังไม่ได้ใส่ขนาดก่อน
    const par = []; for (let j = 1; j < n; j++) if (along((i + j) % n)) par.push(j);
    const stop = par.find(j => !s.fix?.[(i + j) % n]) ?? par[0] ?? 1;
    for (let j = 1; j <= stop; j++) { const q = (i + j) % n; v[q] = [v[q][0] + dx, v[q][1] + dy]; }
    for (let j = 1; j < n; j++) { const p = (i + j) % n, q = (p + 1) % n, was = [s.v[q][0] - s.v[p][0], s.v[q][1] - s.v[p][1]], now = [v[q][0] - v[p][0], v[q][1] - v[p][1]]; if (was[0] * now[0] + was[1] * now[1] <= 0) return 'ขนาดนี้ทำให้ด้านอื่นไขว้กัน แก้ด้านตรงข้ามก่อน'; if (Math.abs(Math.hypot(...was) - Math.hypot(...now)) > 1e-6) delete fix[p]; }
  }
  mark(); s.v = v; s.fix = { ...fix, [k]: 1 }; return '';
}
function askSide(s, k) {
  const e = sides(s, 1).find(x => x.k === k); if (!e) return; const d = $('d-dim'), known = fixed(D) || D.old; pick(s.id);
  $('dq').textContent = { w: s.k === 'oval' && s.w === s.h ? 'เส้นผ่านศูนย์กลาง' : 'ความกว้าง', h: 'ความสูง' }[k] || 'ความยาวด้านนี้';
  $('dv').value = known ? fmt(D, e.len) : ''; $('du').value = D.unit; $('de').textContent = fixed(D) ? '' : 'ขนาดแรกใช้กำหนดมาตราส่วน รูปบนจอจะไม่ขยาย'; d.showModal(); $('dv').focus(); $('dv').select();
  $('df').onsubmit = ev => {
    ev.preventDefault(); const v = parseFloat($('dv').value.replace(',', '.')); if (!(v > 0)) return void ($('de').textContent = 'ใส่ตัวเลขที่มากกว่า 0');
    const err = setSide(s, k, v * UNITS[$('du').value]); if (err) return void ($('de').textContent = err);
    D.unit = $('cunit').value = $('du').value; touch(); d.close(); seeAll(); pick(s.id); hintD('แตะตัวเลขเพื่อแก้ ลากจุดกลมเพื่อปรับ หรือวาดต่อได้เลย');
  };
}
function seeAll() { const b = frame(D, 0, 0), W = bd.clientWidth / cam.z, H = bd.clientHeight / cam.z; if (b.x < cam.x || b.y < cam.y || b.x + b.w > cam.x + W || b.y + b.h > cam.y + H || Math.max(b.w / W, b.h / H) < 0.12) fit(); }

bd.onpointerdown = e => {
  e.preventDefault(); document.activeElement?.blur(); bd.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e);
  if (fingers.size === 2) { // สองนิ้ว = ซูมหรือเลื่อน
    line = null; if (grab?.moved) Object.assign(D, JSON.parse(steps.pop())); grab = null;
    const m = two(); pinch = { d: m.d, z: cam.z, p: at2(m) }; return paintD();
  }
  if (fingers.size > 2 || pinch) return;
  const p = at2(e), s = sel(), at = [e.clientX, e.clientY], h = s && handles(s).map(h => ({ ...h, d: dist(h.p, p) })).sort((a, b) => a.d - b.d)[0];
  if (h && h.d < 20 / cam.z) grab = { at, s, h: h.i, was: JSON.parse(JSON.stringify(s)) };
  else if (s && edge(s, p)) grab = { at, s, p, was: JSON.parse(JSON.stringify(s)) };
  else if (tool === 'draw' || tool === 'arrow') { line = [p]; grab = null; }
  else if (tool !== 'move') grab = { at };
  else { const q = find(p); grab = q ? { at, s: q, p, was: JSON.parse(JSON.stringify(q)) } : { at, pan: true, x: cam.x, y: cam.y }; }
};
const inTag = (t, p) => { const m = 8 / cam.z; return p[0] > t.x - m && p[0] < t.x + t.w + m && p[1] > t.y - m && p[1] < t.y + t.h + m; };
bd.onpointermove = e => {
  if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, e);
  if (pinch) { if (fingers.size < 2) return; const m = two(), r = bd.getBoundingClientRect(); cam.z = Math.min(12, Math.max(0.02, pinch.z * m.d / pinch.d)); cam.x = pinch.p[0] - (m.clientX - r.left) / cam.z; cam.y = pinch.p[1] - (m.clientY - r.top) / cam.z; return paintD(); }
  if (line && tool === 'arrow') { line[1] = at2(e); return paintD(); }
  if (line) { const p = at2(e); if (dist(p, line[line.length - 1]) > 1.5 / cam.z) line.push(p); return paintD(); }
  if (!grab || (!grab.moved && Math.hypot(e.clientX - grab.at[0], e.clientY - grab.at[1]) < 7)) return;
  if (grab.pan) { grab.moved = false; cam.x = grab.x - (e.clientX - grab.at[0]) / cam.z; cam.y = grab.y - (e.clientY - grab.at[1]) / cam.z; return paintD(); }
  if (!grab.s) return;
  if (!grab.moved) { mark(); grab.moved = true; grab.hold = isWall(grab.s) ? hold() : []; picked = grab.s.id; $('sel').hidden = false; }
  const p = at2(e), s = D.shapes.find(q => q.id === grab.s.id), w = grab.was; if (!s) return;
  if (isFit(s) && grab.h === undefined) { const e = nearWall(p, 40 / cam.z), l = dist(...w.v); if (e) sit(s, e.a, e.b, e.t, l); else s.v = w.v.map(q => [q[0] + p[0] - grab.p[0], q[1] + p[1] - grab.p[1]]); return paintD(); }
  if (isFit(s)) { const o = w.v[1 - grab.h], e = nearWall(center(w), 6 / cam.z), q = e ? (() => { const L = dist(e.a, e.b) || 1, t = Math.max(0, Math.min(1, ((p[0] - e.a[0]) * (e.b[0] - e.a[0]) + (p[1] - e.a[1]) * (e.b[1] - e.a[1])) / L / L)); return [e.a[0] + t * (e.b[0] - e.a[0]), e.a[1] + t * (e.b[1] - e.a[1])]; })() : p; if (dist(o, q) > 10 / cam.z) { s.v = grab.h ? [o, q] : [q, o]; s.fix = {}; } return paintD(); }
  if (grab.h === undefined) {
    let dx = p[0] - grab.p[0], dy = p[1] - grab.p[1]; const b = bounds(w), near = (a, i) => { let m = 8 / cam.z, r = 0; for (const c of corners(s)) for (const x of a) { const d = c[i] - x; if (Math.abs(d) < m) { m = Math.abs(d); r = d; } } return r; };
    dx += near([b.x + dx, b.x + b.w + dx], 0); dy += near([b.y + dy, b.y + b.h + dy], 1); Object.assign(s, JSON.parse(JSON.stringify(w))); moveBy(s, dx, dy);
  } else if (s.v) {
    const n = s.v.length, i = grab.h, q = magnet(p, s) || p.slice(), m = 8 / cam.z; for (const o of [w.v[(i + n - 1) % n], w.v[(i + 1) % n]]) { if (Math.abs(o[0] - q[0]) < m) q[0] = o[0]; if (Math.abs(o[1] - q[1]) < m) q[1] = o[1]; }
    s.v = w.v.map((a, j) => j === i ? q : a); s.fix = { ...w.fix }; delete s.fix[i]; delete s.fix[(i + n - 1) % n];
  } else {
    const c = magnet(p, s) || p, o = [w.x + ([1, 2].includes(grab.h) ? 0 : w.w), w.y + (grab.h > 1 ? 0 : w.h)], min = 8 / cam.z; let a = Math.max(min, Math.abs(c[0] - o[0])), b = Math.max(min, Math.abs(c[1] - o[1])); if (w.k === 'oval' && w.w === w.h) a = b = Math.max(a, b);
    Object.assign(s, { w: a, h: b, x: [1, 2].includes(grab.h) ? o[0] : o[0] - a, y: grab.h > 1 ? o[1] : o[1] - b }); s.fix = {};
  }
  if (grab.hold?.length) follow(grab.hold, s.id);
  paintD();
};
bd.onpointerup = bd.onpointercancel = e => {
  if (!fingers.delete(e.pointerId)) return; if (pinch) { if (!fingers.size) pinch = null; return; }
  const p = at2(e), off = e.type === 'pointercancel';
  if (line) {
    const l = line, b = box(l); line = null; if (off) return paintD();
    if (Math.hypot(b.w, b.h) < 10 / cam.z) return tap(p);
    if (tool === 'arrow') return addOne({ k: 'arrow', v: [l[0], l[l.length - 1]] });
    mark(); D.shapes.push({ ...inView(l, makeFree), id: Date.now() + Math.random(), name: '', fix: {}, raw: l, sk: true }); touch(); pick(null); // เก็บเป็นลายมือก่อน ยังไม่จัดทรง
    return hintD('วาดต่อได้เลย ครบแล้วค่อยกด ปรับให้ตรง');
  }
  const g = grab; grab = null; if (g?.moved) { touch(); return pick(picked); } if (g && !off && Math.hypot(e.clientX - g.at[0], e.clientY - g.at[1]) < 7) tap(p);
};
function addOne(o) { mark(); const s = { id: Date.now() + Math.random(), name: '', fix: {}, raw: o.v, flip: 0, ...o }; D.shapes.push(s); touch(); setTool('draw'); pick(s.id); hintD(s.k === 'door' ? 'ลากเพื่อเลื่อนบนผนัง กด พลิกบาน เพื่อเปลี่ยนทางเปิด' : s.k === 'win' ? 'ลากเพื่อเลื่อนบนผนัง ลากจุดกลมเพื่อปรับความกว้าง' : 'ลากเพื่อย้าย'); }
function putFit(k, p) {
  const e = nearWall(p, 45 / cam.z), want = fixed(D) ? COLS[k] / D.cell * G : e ? dist(e.a, e.b) * 0.35 : 60 / cam.z, f = { k, v: [[p[0] - want / 2, p[1]], [p[0] + want / 2, p[1]]] };
  if (!e) return hintD('แตะให้โดนเส้นผนัง ถ้ายังเป็นลายมือ กด ปรับให้ตรง ก่อน'); sit(f, e.a, e.b, e.t, Math.min(want, dist(e.a, e.b) * 0.8)); addOne(f);
}
$('put').onclick = () => $('d-put').showModal();
document.querySelectorAll('[data-put]').forEach(b => b.onclick = () => { $('d-put').close(); pick(null); setTool(b.dataset.put); });
$('s-area').onclick = () => { const s = sel(); if (!s) return; if (!fixed(D) && !D.old) return hintD('ใส่ขนาดอย่างน้อยหนึ่งด้านก่อน จึงคำนวณพื้นที่ได้'); mark(); s.area = !s.area; touch(); pick(s.id); if (s.area && areaText(s, D)[0] === '≈') hintD('≈ คือค่าประมาณ ใส่ขนาดให้ครบทุกด้านเพื่อให้แม่น'); };
function tap(p) {
  if (tool === 'door' || tool === 'win') return putFit(tool, p); if (tool === 'arrow') return hintD('ลากจากต้นลูกศรไปจุดที่จะชี้');
  if (tool === 'label') return askText('ข้อความ', '', t => { if (t) addOne({ k: 'label', v: [p], name: t }); else setTool('draw'); });
  const t = tags.filter(t => inTag(t, p)).sort((a, b) => (b.s.id === picked) - (a.s.id === picked))[0]; if (t) return askSide(t.s, t.k); pick(find(p)?.id ?? null); if (sel()) hintD('แตะตัวเลขเพื่อใส่ขนาด ลากจุดกลมเพื่อปรับ ลากเส้นเพื่อย้าย'); }
bd.onwheel = e => { e.preventDefault(); const p = at2(e); cam.z = Math.min(12, Math.max(0.02, cam.z * Math.exp(-e.deltaY / 400))); const q = at2(e); cam.x += p[0] - q[0]; cam.y += p[1] - q[1]; paintD(); };
$('undo').onclick = () => { if (!steps.length) return hintD('ไม่มีอะไรให้ย้อนแล้ว'); redo.push(pack()); unpack(steps.pop()); };
$('redo').onclick = () => { if (!redo.length) return hintD('ไม่มีอะไรให้ทำคืนแล้ว'); steps.push(pack()); unpack(redo.pop()); };
$('cunit').onchange = () => { D.unit = $('cunit').value; touch(); paintD(); };
function fit() {
  if (!D) return;
  if (!D.shapes.length) cam = { x: 0, y: 0, z: 1 };
  else { const b = frame(D, 0, 0), W = bd.clientWidth, H = bd.clientHeight, z = Math.min(12, 2.2 * G / Math.max(1, Math.min(b.w || 1e9, b.h || 1e9)) + 1.2, (W - 170) / Math.max(b.w, 1), (H - 90) / Math.max(b.h, 1)); cam = { z, x: b.x - (W / z - b.w) / 2, y: b.y - (H / z - b.h) / 2 }; }
  paintD();
}
$('fit').onclick = fit;
const TOOLS = { draw: 'ร่างด้วยมือได้เลย ใช้สองนิ้วเพื่อซูมหรือเลื่อน', door: 'แตะผนังตรงที่จะใส่ประตู', win: 'แตะผนังตรงที่จะใส่หน้าต่าง', arrow: 'ลากไปหาจุดที่จะชี้', label: 'แตะจุดที่จะวางข้อความ', move: 'ลากรูปเพื่อย้าย ลากพื้นว่างเพื่อเลื่อนกระดาน' };
function setTool(t) { tool = t; $('put').setAttribute('aria-pressed', !['draw', 'move'].includes(t)); document.querySelectorAll('[data-tool]').forEach(x => x.setAttribute('aria-pressed', x.dataset.tool === t)); hintD(TOOLS[t]); }
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));
$('s-dim').onclick = () => { const s = sel(), l = s && sides(s, 1); if (l?.length) askSide(s, (l.find(x => !s.fix?.[x.k]) || l[0]).k); };
function askText(title, v, done) { $('nh').textContent = title; $('nv').value = v; $('d-name').showModal(); $('nf').onsubmit = e => { e.preventDefault(); $('d-name').close(); done($('nv').value.trim().slice(0, 200)); }; }
$('s-name').onclick = () => { const s = sel(); if (s) askText(s.k === 'label' ? 'ข้อความ' : 'ชื่อรูป', s.name || '', t => { if (!t && s.k === 'label') return; mark(); sel().name = t.slice(0, 60); touch(); paintD(); }); };
$('s-copy').onclick = () => { const s = sel(); if (!s) return; mark(); const c = { ...JSON.parse(JSON.stringify(s)), id: Date.now() }; moveBy(c, 24 / cam.z, 24 / cam.z); D.shapes.push(c); touch(); pick(c.id); hintD('ทำซ้ำแล้ว ลากเส้นเพื่อย้าย'); };
$('s-turn').onclick = () => {
  const s = sel(); if (!s) return; mark(); if (s.k === 'door') { s.flip = (s.flip + 1) & 3; touch(); return pick(s.id); } const ho = hold(), b = bounds(s), cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = a => [cx - (a[1] - cy), cy + (a[0] - cx), ...a.slice(2)];
  s.raw = s.raw.map(r); if (s.v) s.v = s.v.map(r); else { Object.assign(s, { x: cx - s.h / 2, y: cy - s.w / 2, w: s.h, h: s.w }); s.fix = { ...(s.fix?.h ? { w: 1 } : {}), ...(s.fix?.w ? { h: 1 } : {}) }; if (s.k === 'oval' && s.w === s.h && s.fix.h) s.fix = { w: 1 }; } if (isWall(s) && s.v) follow(ho, s.id); touch(); pick(s.id);
};
$('s-kind').onclick = () => $('d-kind').showModal();
document.querySelectorAll('[data-as]').forEach(b => b.onclick = () => {
  $('d-kind').close(); const s = sel(); if (!s) return; mark(); const a = box(s.raw), c = bounds(s), raw = isLine(s) ? s.raw : s.raw.map(p => [c.x + (p[0] - a.x) * (a.w ? c.w / a.w : 1), c.y + (p[1] - a.y) * (a.h ? c.h / a.h : 1)]);
  D.shapes[D.shapes.indexOf(s)] = { ...inView(raw, p => convert(p, b.dataset.as)), id: s.id, name: s.name, raw: s.raw, fix: {}, sk: false }; touch(); pick(s.id);
});
$('s-del').onclick = () => { if (!sel()) return; mark(); D.shapes = D.shapes.filter(s => s.id !== picked); touch(); pick(null); hintD('ลบแล้ว กด ย้อน เพื่อเอากลับ'); };
new ResizeObserver(paintD).observe(bd);
