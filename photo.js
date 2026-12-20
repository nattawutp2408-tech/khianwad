/* วาดบนรูปถ่าย: F คือรูปหนึ่งรูปในบันทึก รูปต้นฉบับไม่ถูกแก้ รอยวาดเก็บแยกใน F.marks
   marks: {id, k: dim|arrow|oval|text|pen, p: จุดเป็นพิกเซลของรูป, t: ข้อความหรือขนาด} */
const unitOf = b => Math.max(b.w, b.h) / 26;
function markSvg(m, z, on = false) {
  const c = m.k === 'dim' ? '#1746e0' : '#d8141f', [a, b] = m.p, lw = z * 0.17;
  const ln = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${lw * 2.3}" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${lw * (on ? 1.4 : 1)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const tx = (x, y, t, k = c) => `<text x="${x}" y="${y}" font-size="${z * 1.15}" font-weight="700" text-anchor="middle" style="stroke:#fff;stroke-width:${z * 0.34}px;paint-order:stroke;stroke-linejoin:round" fill="${k}">${esc(t)}</text>`;
  if (m.k === 'text') return tx(a[0], a[1], m.t);
  if (m.k === 'pen') return ln(path(m.p));
  if (m.k === 'oval') { const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(a[0] - b[0]), h = Math.abs(a[1] - b[1]); return ln(`M${x} ${y + h / 2}a${w / 2} ${h / 2} 0 1 0 ${w} 0a${w / 2} ${h / 2} 0 1 0 ${-w} 0`); }
  const l = dist(a, b) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
  if (m.k === 'arrow') { const s = Math.min(z, l * 0.5), w = (q, r) => `${b[0] - ux * s * q - uy * s * r} ${b[1] - uy * s * q + ux * s * r}`; return ln(`M${a.join(' ')}L${b.join(' ')}M${w(0.9, 0.6)}L${b.join(' ')}L${w(0.9, -0.6)}`); }
  const e = z * 0.45, tick = q => `M${q[0] - uy * e} ${q[1] + ux * e}L${q[0] + uy * e} ${q[1] - ux * e}`, up = Math.abs(ux) < 0.5; // ขนาด: เส้นมีขีดหัวท้าย
  return ln(`M${a.join(' ')}L${b.join(' ')}${tick(a)}${tick(b)}`) + tx((a[0] + b[0]) / 2 + (up ? z * 2.4 : 0), (a[1] + b[1]) / 2 + (up ? z * 0.4 : -z * 0.6), m.t || 'ใส่ขนาด', m.t ? c : '#555');
}
const marksSvg = b => b.marks?.length && b.w ? `<svg class="ov" viewBox="0 0 ${b.w} ${b.h}" aria-hidden="true">${b.marks.map(m => markSvg(m, unitOf(b))).join('')}</svg>` : '';
async function photoBlob(b) { // รวมรูปกับรอยวาดเป็นไฟล์เดียว
  const raw = await media.get(b.m); if (!raw) throw new Error('missing'); if (!b.marks?.length) return raw;
  const i = await createImageBitmap(raw), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); i.close();
  const s = new Image(); s.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.w}" height="${b.h}" viewBox="0 0 ${b.w} ${b.h}" font-family="sans-serif">${b.marks.map(m => markSvg(m, unitOf(b))).join('')}</svg>`);
  await s.decode(); g.drawImage(s, 0, 0, c.width, c.height); return new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(), 'image/jpeg', 0.9));
}

let F = null, fWas = '', fTool = '', fSel = null, fCam = { x: 0, y: 0, z: 1 }, fSteps = [], fNew = null, fGrab = null, fPinch = null, fUrl = '';
const pb = $('pboard'), fF = new Map(), hintP = t => { $('pmsg').textContent = t; };
const PT = { '': 'เลือกเครื่องมือด้านล่าง หรือแตะรอยเดิมเพื่อแก้', dim: 'ลากจากปลายหนึ่งไปอีกปลาย แล้วใส่ขนาด', arrow: 'ลากไปหาจุดที่จะชี้', oval: 'ลากครอบจุดที่จะวง', text: 'แตะจุดที่จะวางข้อความ', pen: 'ขีดเขียนด้วยนิ้ว' };
function photoTool(t) { fTool = t; document.querySelectorAll('[data-pt]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pt === t)); hintP(PT[t]); }
document.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { pickP(null); photoTool(fTool === b.dataset.pt ? '' : b.dataset.pt); });
async function startPhoto(b) {
  F = b; b.marks ||= []; fWas = JSON.stringify(b.marks); fSteps = []; fSel = null; fUrl = await urlOf(b.m); if (F !== b) return;
  if (!fUrl) { toast('ไม่พบไฟล์รูปนี้'); return window.history.back(); }
  if (!b.w) { const i = new Image(); i.src = fUrl; try { await i.decode(); } catch { toast('เปิดรูปนี้ไม่ได้'); return window.history.back(); } b.w = i.naturalWidth; b.h = i.naturalHeight; save(); }
  photoTool(''); pickP(null); requestAnimationFrame(fitP);
}
function fitP() { if (!F?.w) return; const W = pb.clientWidth, H = pb.clientHeight, z = Math.min(W / F.w, H / F.h); fCam = { z, x: (F.w - W / z) / 2, y: (F.h - H / z) / 2 }; paintP(); }
const selP = () => F?.marks.find(m => m.id === fSel);
function paintP() {
  if (!F?.w) return; const z = unitOf(F), s = selP(), all = fNew ? F.marks.concat(fNew) : F.marks;
  if (pb.dataset.src !== fUrl) { pb.innerHTML = `<image href="${fUrl}" width="${F.w}" height="${F.h}"/><g></g>`; pb.dataset.src = fUrl; }
  pb.setAttribute('viewBox', `${fCam.x} ${fCam.y} ${pb.clientWidth / fCam.z} ${pb.clientHeight / fCam.z}`);
  pb.lastElementChild.innerHTML = all.map(m => markSvg(m, z, m === s)).join('') + (s && s.k !== 'pen' ? s.p.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${9 / fCam.z}" fill="#fff" stroke="#1746e0" stroke-width="${3 / fCam.z}"/>`).join('') : '');
}
function pickP(id) { fSel = id; const s = selP(); $('psel').hidden = !s; if (s) { $('p-edit').hidden = !['dim', 'text'].includes(s.k); $('p-edit').textContent = s.k === 'dim' ? 'แก้ขนาด' : 'แก้ข้อความ'; } paintP(); }
const markP = () => { fSteps.push(JSON.stringify(F.marks)); if (fSteps.length > 60) fSteps.shift(); };
const atP = e => { const r = pb.getBoundingClientRect(); return [(e.clientX - r.left) / fCam.z + fCam.x, (e.clientY - r.top) / fCam.z + fCam.y]; };
function hitP(m, p) {
  const r = 18 / fCam.z, z = unitOf(F), [a, b] = m.p;
  if (m.k === 'text') { const w = Math.max(r, m.t.length * z * 0.36); return Math.abs(p[0] - a[0]) < w && p[1] > a[1] - z * 1.2 - r / 3 && p[1] < a[1] + r; }
  if (m.k === 'oval') return p[0] > Math.min(a[0], b[0]) - r && p[0] < Math.max(a[0], b[0]) + r && p[1] > Math.min(a[1], b[1]) - r && p[1] < Math.max(a[1], b[1]) + r;
  return polyDist(p, m.p) < r || (m.k === 'dim' && dist(p, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) < Math.max(r, z * 1.6));
}
const twoP = () => { const [a, b] = [...fF.values()]; return { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 }; };
pb.onpointerdown = e => {
  if (!F?.w) return; e.preventDefault(); pb.setPointerCapture(e.pointerId); fF.set(e.pointerId, e);
  if (fF.size === 2) { fNew = null; if (fGrab?.moved && fGrab.s) F.marks = JSON.parse(fSteps.pop()); fGrab = null; const m = twoP(); fPinch = { d: m.d, z: fCam.z, p: atP(m) }; return paintP(); }
  if (fF.size > 2 || fPinch) return;
  const p = atP(e), at = [e.clientX, e.clientY], s = selP(), i = s && s.k !== 'pen' ? s.p.findIndex(q => dist(q, p) < 22 / fCam.z) : -1;
  if (i >= 0) fGrab = { at, s, i, was: s.p.map(q => q.slice()), p };
  else if (s && hitP(s, p)) fGrab = { at, s, was: s.p.map(q => q.slice()), p };
  else if (fTool && fTool !== 'text') { fNew = { id: Date.now(), k: fTool, p: fTool === 'pen' ? [p] : [p, p], t: '' }; fGrab = { at }; }
  else fGrab = { at, pan: !fTool, x: fCam.x, y: fCam.y };
};
pb.onpointermove = e => {
  if (!fF.has(e.pointerId)) return; fF.set(e.pointerId, e);
  if (fPinch) { if (fF.size < 2) return; const m = twoP(), r = pb.getBoundingClientRect(); fCam.z = Math.min(20, Math.max(0.05, fPinch.z * m.d / fPinch.d)); fCam.x = fPinch.p[0] - (m.clientX - r.left) / fCam.z; fCam.y = fPinch.p[1] - (m.clientY - r.top) / fCam.z; return paintP(); }
  const g = fGrab, p = atP(e); if (!g) return; if (!g.moved && Math.hypot(e.clientX - g.at[0], e.clientY - g.at[1]) < 7) return;
  if (fNew) { g.moved = true; if (fNew.k === 'pen') { if (dist(p, fNew.p[fNew.p.length - 1]) > 2 / fCam.z) fNew.p.push(p); } else fNew.p[1] = p; return paintP(); }
  if (g.pan) { g.moved = true; fCam.x = g.x - (e.clientX - g.at[0]) / fCam.z; fCam.y = g.y - (e.clientY - g.at[1]) / fCam.z; return paintP(); }
  if (!g.s) return; if (!g.moved) { markP(); g.moved = true; }
  const dx = p[0] - g.p[0], dy = p[1] - g.p[1]; g.s.p = g.was.map((q, i) => g.i === undefined || g.i === i ? [q[0] + dx, q[1] + dy] : q); paintP();
};
pb.onpointerup = pb.onpointercancel = e => {
  if (!fF.delete(e.pointerId)) return; if (fPinch) { if (!fF.size) fPinch = null; return; }
  const p = atP(e), g = fGrab, n = fNew, off = e.type === 'pointercancel'; fGrab = fNew = null; if (!g || off) return paintP();
  if (n && g.moved) { markP(); n.p = n.p.map(q => q.map(v => Math.round(v * 10) / 10)); F.marks.push(n); touch(); if (n.k === 'pen') return paintP(); photoTool(''); pickP(n.id); if (n.k === 'dim') editP(); return; }
  if (g.moved) { touch(); return paintP(); }
  const hit = F.marks.slice().reverse().find(m => hitP(m, p)); if (hit) { photoTool(''); const again = hit.id === fSel; pickP(hit.id); hintP('ลากเพื่อย้าย ลากจุดกลมเพื่อปรับ'); if (again && !$('p-edit').hidden) editP(); return; }
  if (fTool === 'text') return askText('ข้อความบนรูป', '', t => { if (!t) return; markP(); const m = { id: Date.now(), k: 'text', p: [p], t }; F.marks.push(m); touch(); photoTool(''); pickP(m.id); });
  pickP(null); hintP(PT[fTool]);
};
pb.onwheel = e => { e.preventDefault(); const p = atP(e); fCam.z = Math.min(20, Math.max(0.05, fCam.z * Math.exp(-e.deltaY / 400))); const q = atP(e); fCam.x += p[0] - q[0]; fCam.y += p[1] - q[1]; paintP(); };
let lastUnit = 'ซม.';
function editP() {
  const m = selP(); if (!m) return;
  if (m.k === 'text') return askText('ข้อความบนรูป', m.t, t => { if (!t) return; markP(); selP().t = t; touch(); paintP(); });
  const v = /^([\d.]+) (มม\.|ซม\.|ม\.)$/.exec(m.t); $('dq').textContent = 'ขนาดจริง'; $('dv').value = v?.[1] || ''; $('du').value = v?.[2] || lastUnit; $('de').textContent = ''; $('d-dim').showModal(); $('dv').focus(); $('dv').select();
  $('df').onsubmit = e => { e.preventDefault(); const n = parseFloat($('dv').value.replace(',', '.')); if (!(n > 0)) return void ($('de').textContent = 'ใส่ตัวเลขที่มากกว่า 0'); markP(); lastUnit = $('du').value; selP().t = `${n} ${lastUnit}`; touch(); $('d-dim').close(); paintP(); hintP('ใส่ขนาดแล้ว กด ขนาด เพื่อวัดจุดต่อไป'); };
}
$('p-edit').onclick = editP;
$('p-del').onclick = () => { markP(); F.marks = F.marks.filter(m => m.id !== fSel); touch(); pickP(null); hintP('ลบแล้ว กด ย้อน เพื่อเอากลับ'); };
$('pundo').onclick = () => { if (!fSteps.length) return hintP('ไม่มีอะไรให้ย้อนแล้ว'); F.marks = JSON.parse(fSteps.pop()); touch(); pickP(null); };
$('pcancel').onclick = () => { F.marks = JSON.parse(fWas); touch(); window.history.back(); };
function endPhoto() { F = null; fNew = fGrab = fPinch = null; fF.clear(); pb.innerHTML = ''; delete pb.dataset.src; save(); }
new ResizeObserver(() => paintP()).observe(pb);
