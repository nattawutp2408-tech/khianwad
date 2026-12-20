// หน้าวาดแบบเต็มจอ: แก้ที่ D ซึ่งเป็นรูปหนึ่งรูปในบันทึก
const path = s => 'M' + s.map(p => p[0] + ' ' + p[1]).join('L') + (s.length < 2 ? 'l.1 0' : '');
function shapeSvg(s, cell, { dims = true, names = true, on = false, size = 14 } = {}) {
  const cm = cell < 0.5, per = cell * (cm ? 100 : 1) / G, lab = v => (v * per).toFixed(cm ? 1 : 2) + (cm ? ' ซม.' : ' ม.');
  const b = bounds(s), X = (x, y, t, c, a = 'middle') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${a}" fill="var(--${c})">${esc(t)}</text>`;
  const st = `fill="none" stroke="var(--${on ? 'red' : 'ink'})" stroke-width="${s.k === 'free' ? 2.5 : 3}" stroke-linejoin="round" stroke-linecap="round"`;
  let o = '';
  if (s.k === 'rect') o = `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" ${st}/>`;
  else if (s.k === 'oval') o = `<ellipse cx="${s.x + s.w / 2}" cy="${s.y + s.h / 2}" rx="${s.w / 2}" ry="${s.h / 2}" ${st}/>`;
  else if (s.k === 'poly') o = `<path d="${path(s.v)}${s.closed ? 'Z' : ''}" ${st}/>`;
  else { let d = 'M' + s.v[0].join(' '); for (let i = 1; i < s.v.length - 1; i++) d += `Q${s.v[i].join(' ')} ${(s.v[i][0] + s.v[i + 1][0]) / 2} ${(s.v[i][1] + s.v[i + 1][1]) / 2}`; o = `<path d="${d}L${s.v[s.v.length - 1].join(' ')}" ${st}/>`; }
  if (dims) {
    if (s.k === 'rect') o += X(b.x + b.w / 2, b.y - 7, lab(b.w), 'bt') + X(b.x + b.w + 6, b.y + b.h / 2 + size / 3, lab(b.h), 'bt', 'start');
    if (s.k === 'oval') o += X(b.x + b.w / 2, b.y + b.h + size + 5, b.w === b.h ? '⌀ ' + lab(b.w) : lab(b.w) + ' × ' + lab(b.h), 'bt');
    if (s.k === 'poly') { const v = s.closed ? s.v.concat([s.v[0]]) : s.v; for (let i = 1; i < v.length; i++) { const up = Math.abs(v[i][0] - v[i - 1][0]) < Math.abs(v[i][1] - v[i - 1][1]); o += X((v[i][0] + v[i - 1][0]) / 2 + (up ? 6 : 0), (v[i][1] + v[i - 1][1]) / 2 + (up ? size / 3 : -7), lab(dist(v[i], v[i - 1])), 'bt', up ? 'start' : 'middle'); } }
  }
  if (names && s.name) o += X(b.x + b.w / 2, b.y + b.h / 2 + size / 3 + (isLine(s) ? size * 1.4 : 0), s.name, 'ink');
  return o;
}
function frame(d, pad = 1) { const b = box(d.shapes.flatMap(s => { const q = bounds(s); return [[q.x, q.y], [q.x + q.w, q.y + q.h]]; })); return { x: b.x - 70 * pad, y: b.y - 40 * pad, w: b.w + 140 * pad, h: b.h + 80 * pad }; }
function drawSvg(d, cls, small) { const b = frame(d, small ? 0.15 : 1); return `<svg class="${cls}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" ${small ? '' : `style="max-width:${Math.round(b.w * 1.3)}px"`} role="img" aria-label="รูปวาด">${d.shapes.map(s => shapeSvg(s, d.cell, { dims: !small, names: !small })).join('')}</svg>`; }
async function drawPng(d) {
  const b = frame(d), g = d.shapes.map(s => shapeSvg(s, d.cell)).join('').replace(/var\(--ink\)/g, '#141a2b').replace(/var\(--bt\)/g, '#1f48c9');
  const im = new Image();
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.w * 3}" height="${b.h * 3}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" font-family="sans-serif"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#fff"/>${g}</svg>`);
  await im.decode();
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
  return new Promise(r => c.toBlob(r, 'image/png'));
}

let D = null, before = '', tool = 'draw', picked = null, cam = { x: 0, y: 0, z: 1 }, steps = [], line = null, grab = null, pinch = null;
const bd = $('board'), fingers = new Map();
const unitCm = () => D.cell < 0.5, per = () => D.cell * (unitCm() ? 100 : 1) / G, num = v => (v * per()).toFixed(unitCm() ? 1 : 2);
const hintD = t => { $('dmsg').textContent = t; };
function startDraw(b) {
  D = b; before = JSON.stringify({ shapes: b.shapes, cell: b.cell }); steps = []; picked = null; setTool('draw');
  $('cell').value = String(D.cell); $('sel').hidden = true; hintD('วาดเส้น สี่เหลี่ยม หรือวงกลม แล้วแตะรูปเพื่อใส่ขนาด'); requestAnimationFrame(fit);
}
function paintD() {
  if (!D) return; const W = bd.clientWidth / cam.z, H = bd.clientHeight / cam.z;
  bd.setAttribute('viewBox', `${cam.x} ${cam.y} ${W} ${H}`);
  bd.innerHTML = `<defs><pattern id="g" width="${G}" height="${G}" patternUnits="userSpaceOnUse"><path d="M${G} 0H0V${G}" fill="none" stroke="var(--grid)"/></pattern></defs><rect x="${cam.x}" y="${cam.y}" width="${W}" height="${H}" fill="url(#g)"/>` +
    D.shapes.map(s => shapeSvg(s, D.cell, { on: s.id === picked, size: 14 / cam.z })).join('') + (line ? `<path d="${path(line)}" fill="none" stroke="var(--dim)" stroke-width="${3 / cam.z}" stroke-linecap="round"/>` : '');
}
const sel = () => D?.shapes.find(s => s.id === picked);
function pick(id) {
  picked = id; const s = sel(); $('sel').hidden = !s;
  if (s) { const b = bounds(s), ln = isLine(s); $('hl').hidden = ln; $('wt').textContent = ln ? 'ยาว' : 'กว้าง'; $('w').value = num(ln ? dist(...s.v) : b.w); $('h').value = num(b.h); $('unit').textContent = unitCm() ? 'ซม.' : 'ม.'; $('name').value = s.name || ''; }
  paintD();
}
const mark = () => { steps.push(JSON.stringify(D.shapes)); if (steps.length > 60) steps.shift(); };
const at2 = e => { const r = bd.getBoundingClientRect(); return [(e.clientX - r.left) / cam.z + cam.x, (e.clientY - r.top) / cam.z + cam.y]; };
const find = p => D.shapes.filter(s => hit(s, p, 14 / cam.z)).sort((a, b) => { const x = bounds(a), y = bounds(b); return x.w * x.h - y.w * y.h; })[0];
const two = () => { const [a, b] = [...fingers.values()]; return { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 }; };
function remove(id) { mark(); D.shapes = D.shapes.filter(s => s.id !== id); touch(); pick(null); hintD('ลบแล้ว กด ย้อน เพื่อเอากลับ'); }
bd.onpointerdown = e => {
  e.preventDefault(); document.activeElement?.blur(); bd.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e);
  if (fingers.size === 2) { // สองนิ้ว = ซูมหรือเลื่อน
    line = null; if (grab?.moved) D.shapes = JSON.parse(steps.pop()); grab = null;
    const m = two(); pinch = { d: m.d, z: cam.z, p: at2(m) }; return paintD();
  }
  if (fingers.size > 2 || pinch) return;
  const p = at2(e);
  if (tool === 'draw') { line = [p]; return; }
  const s = find(p);
  if (tool === 'del') { if (s) remove(s.id); return; }
  pick(s ? s.id : null); grab = s ? { s, p, dx: 0, dy: 0 } : { pan: [e.clientX, e.clientY], x: cam.x, y: cam.y };
};
bd.onpointermove = e => {
  if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, e);
  if (pinch) { if (fingers.size < 2) return; const m = two(), r = bd.getBoundingClientRect(); cam.z = Math.min(4, Math.max(0.25, pinch.z * m.d / pinch.d)); cam.x = pinch.p[0] - (m.clientX - r.left) / cam.z; cam.y = pinch.p[1] - (m.clientY - r.top) / cam.z; return paintD(); }
  if (line) { const p = at2(e); if (dist(p, line[line.length - 1]) > 1.5 / cam.z) line.push(p); return paintD(); }
  if (grab?.pan) { cam.x = grab.x - (e.clientX - grab.pan[0]) / cam.z; cam.y = grab.y - (e.clientY - grab.pan[1]) / cam.z; return paintD(); }
  if (grab) { const p = at2(e), dx = snap(p[0] - grab.p[0]), dy = snap(p[1] - grab.p[1]); if (dx === grab.dx && dy === grab.dy) return; if (!grab.moved) { mark(); grab.moved = true; } moveBy(grab.s, dx - grab.dx, dy - grab.dy); grab.dx = dx; grab.dy = dy; paintD(); }
};
bd.onpointerup = bd.onpointercancel = e => {
  if (!fingers.delete(e.pointerId)) return;
  if (pinch) { if (!fingers.size) pinch = null; return; }
  if (line) {
    const p = line, b = box(p); line = null;
    if (Math.hypot(b.w, b.h) < 10 / cam.z) return pick(find(p[0])?.id ?? null);
    if (e.type === 'pointercancel') return paintD();
    mark(); const s = { ...recognise(p), id: Date.now(), name: '', raw: p.map(a => a.map(n => Math.round(n))) };
    D.shapes.push(s); touch(); pick(s.id); hintD('ใส่ขนาดจริงได้ด้านล่าง ถ้าทรงไม่ใช่ กดเปลี่ยนทรง');
  }
  if (grab?.moved) touch(); grab = null;
};
bd.onwheel = e => { e.preventDefault(); const p = at2(e); cam.z = Math.min(4, Math.max(0.25, cam.z * Math.exp(-e.deltaY / 400))); const q = at2(e); cam.x += p[0] - q[0]; cam.y += p[1] - q[1]; paintD(); };
$('w').onchange = $('h').onchange = () => {
  const s = sel(); if (!s) return; const w = +$('w').value / per(), h = isLine(s) ? 1 : +$('h').value / per();
  if (!(w > 0 && h > 0)) { pick(s.id); return hintD('ขนาดต้องมากกว่า 0'); }
  mark(); resize(s, w, h); touch(); pick(s.id);
};
$('name').oninput = () => { const s = sel(); if (s) { s.name = $('name').value; touch(); paintD(); } };
$('undo').onclick = () => { if (!steps.length) return hintD('ไม่มีอะไรให้ย้อนแล้ว'); D.shapes = JSON.parse(steps.pop()); touch(); pick(null); };
$('cell').onchange = () => { D.cell = +$('cell').value; touch(); pick(picked); };
function fit() {
  if (!D) return;
  if (!D.shapes.length) cam = { x: 0, y: 0, z: 1 };
  else { const b = frame(D), z = Math.min(1.6, bd.clientWidth / b.w, bd.clientHeight / b.h); cam = { z, x: b.x - (bd.clientWidth / z - b.w) / 2, y: b.y - (bd.clientHeight / z - b.h) / 2 }; }
  paintD();
}
$('fit').onclick = fit;
const TOOLS = { draw: 'วาดด้วยนิ้ว แตะรูปเพื่อใส่ขนาด', move: 'ลากรูปเพื่อย้าย ลากพื้นว่างเพื่อเลื่อน', del: 'แตะรูปที่จะลบ' };
function setTool(t) { tool = t; document.querySelectorAll('[data-tool]').forEach(x => x.setAttribute('aria-pressed', x.dataset.tool === t)); hintD(TOOLS[t]); }
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));
document.querySelectorAll('[data-as]').forEach(b => b.onclick = () => { const s = sel(); if (!s) return; mark(); D.shapes[D.shapes.indexOf(s)] = { ...convert(s.raw, b.dataset.as), id: s.id, name: s.name, raw: s.raw }; touch(); pick(s.id); });
new ResizeObserver(paintD).observe(bd);
