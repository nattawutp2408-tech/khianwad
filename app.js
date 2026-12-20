{
const $ = i => document.getElementById(i);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const sample0 = () => ({ id: 'ex', t: Date.now(), title: 'ตัวอย่าง: ห้องเก็บของ', text: 'ตัวอย่าง ลองลบหรือเขียนต่อได้\nวัดห้องก่อนสั่งชั้นวาง ', inks: [], cell: 0.5, shapes: [
  { id: 1, k: 'rect', x: 48, y: 72, w: 192, h: 144, name: 'ห้อง', raw: [[48, 72], [240, 72], [240, 216], [48, 216], [48, 72]] },
  { id: 2, k: 'oval', x: 312, y: 120, w: 48, h: 48, name: 'โต๊ะ', raw: [[312, 144], [336, 120], [360, 144], [336, 168], [312, 144]] }] });
const blank = () => ({ id: 'n' + Date.now(), t: Date.now(), title: '', text: '', inks: [], cell: 0.5, shapes: [] });

let words = ['เตรียม', 'ผล', 'Lab', 'cut', 'bale'];
let notes, cur, view = 'write', canSave = true;
let strokes = [], timer = 0, last = null, draft = false, seq = 0;
let tool = 'draw', picked = null, showDims = true, cam = { x: 0, y: 0, z: 1 }, undoLog = [], live = null;

// เก็บใน IndexedDB ของเครื่อง เขียนทีละครั้งตามลำดับ
const dbp = new Promise((ok, no) => { const r = indexedDB.open('khianwad', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { const st = (await dbp).transaction('kv', mode), q = f(st.objectStore('kv')); return new Promise((ok, no) => { st.oncomplete = () => ok(q.result); st.onerror = st.onabort = () => no(st.error); }); };
let saveT = 0;
function flush() {
  clearTimeout(saveT); saveT = 0;
  return tx('readwrite', o => o.put({ notes, cur: cur.id, words }, 'all')).then(() => { canSave = true; }, () => { canSave = false; $('lmsg').textContent = 'เก็บข้อมูลลงเครื่องไม่ได้ กดสำรองข้อมูลก่อนปิดแอป'; say('เก็บข้อมูลลงเครื่องไม่ได้ ไปหน้าบันทึกแล้วกดสำรองข้อมูล'); });
}
function save() { if (!saveT) saveT = setTimeout(flush, 250); }
document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) flush(); });
addEventListener('pagehide', () => { if (saveT) flush(); });
const touch = () => { cur.t = Date.now(); save(); };

/* ---------- เขียน ---------- */
const cv = $('ink'), cx = cv.getContext('2d');
const path = s => 'M' + s.map(p => p[0] + ' ' + p[1]).join('L') + (s.length < 2 ? 'l.1 0' : '');
function paint() {
  const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1;
  if (!r.width) return;
  cv.width = r.width * d; cv.height = r.height * d;
  cx.scale(d, d); cx.strokeStyle = getComputedStyle(cv).color;
  cx.lineWidth = 3.5; cx.lineCap = cx.lineJoin = 'round';
  strokes.forEach(s => cx.stroke(new Path2D(path(s))));
  $('hint').hidden = strokes.length > 0;
}
const say = t => { $('msg').textContent = t; };
let pen = null, t0 = 0;
$('pad').onpointerdown = e => {
  if (pen !== null) return;
  e.preventDefault(); document.activeElement?.blur(); clearTimeout(timer);
  if (!draft) forget();
  pen = e.pointerId; $('pad').setPointerCapture(pen);
  if (!strokes.length) t0 = e.timeStamp;
  strokes.push([at(e, cv)]); paint();
};
$('pad').onpointermove = e => {
  if (e.pointerId !== pen) return;
  const s = strokes[strokes.length - 1];
  for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const p = at(x, cv); if (dist(p, s[s.length - 1]) > 1) s.push(p);
  }
  paint();
};
$('pad').onpointerup = $('pad').onpointercancel = e => {
  if (e.pointerId !== pen) return;
  pen = null;
  wait();
};
function at(e, el) { const r = el.getBoundingClientRect(); return [Math.round(e.clientX - r.left), Math.round(e.clientY - r.top), Math.max(0, Math.round(e.timeStamp - t0))]; }

function put(t) { // ใส่ที่ท้ายข้อความ เว้นวรรคจากของเดิมให้
  if (t.trim() && /\S$/.test(cur.text)) cur.text += ' ';
  const from = cur.text.length;
  cur.text += t; $('text').value = cur.text; $('text').scrollTop = 1e6;
  touch(); return from;
}
function take(st) { strokes = strokes.filter(s => !st.includes(s)); paint(); drawInks(); touch(); }
const padSize = () => [cv.clientWidth, cv.clientHeight];
/* เขียนแล้วหยุดครู่เดียว ข้อความขึ้นเป็นร่าง (draft) และอ่านใหม่ทั้งช่องทุกครั้งที่เขียนเพิ่ม
   หยุดนานขึ้นจึงจบคำแล้วล้างช่องให้ */
const READ_MS = 450, DONE_MS = 1800;
function wait() { clearTimeout(timer); if ($('auto').checked && strokes.length) timer = setTimeout(() => read(), READ_MS); }
function setDraft(t) { // แทนที่ร่างเดิม หรือเริ่มร่างใหม่ที่ท้ายข้อความ
  if (draft) { cur.text = cur.text.slice(0, last.from) + t + cur.text.slice(last.from + last.len); $('text').value = cur.text; $('text').scrollTop = 1e6; touch(); return last.from; }
  draft = true; return put(t);
}
function commit() { // จบคำ: เก็บลายมือแล้วล้างช่อง
  clearTimeout(timer); seq++;
  if (!draft) return;
  draft = false;
  cur.inks.push({ st: strokes, text: cur.text.slice(last.from, last.from + last.len) });
  strokes = []; paint(); drawInks(); touch();
}
function dropDraft() {
  seq++; clearTimeout(timer);
  if (draft) { cur.text = cur.text.slice(0, last.from) + cur.text.slice(last.from + last.len); $('text').value = cur.text; touch(); }
  draft = false; forget();
}
async function read(done = false) {
  clearTimeout(timer);
  if (pen !== null) return;
  if (!strokes.length) return say('ยังไม่มีลายมือ ลองเขียนในช่องก่อน');
  if (!navigator.onLine) { if (done) return later(); timer = setTimeout(later, DONE_MS); return; }
  const my = ++seq, st = strokes.slice();
  if (!draft) say('กำลังอ่าน…');
  try {
    const segs = await readWords(st, lang, words);
    if (my !== seq) return; // มีเส้นใหม่หรือเปลี่ยนหน้าไปแล้ว
    if (!segs.length) return say('อ่านไม่ออก ลองเขียนตัวใหญ่ขึ้น ลายมือยังอยู่');
    const t = joinWords(segs), from = setDraft(t);
    last = { from, len: t.length, segs }; drawAlts();
    say('ถ้าผิดแตะคำอื่นได้');
    if (done) commit(); else if (pen === null) timer = setTimeout(commit, DONE_MS);
  } catch {
    if (my !== seq) return;
    say('ต่อกับตัวอ่านลายมือไม่ได้ ลายมือยังอยู่ ');
    const b = document.createElement('button'); b.id = 'keep'; b.textContent = 'เก็บไว้แปลงทีหลัง'; b.onclick = later; $('msg').append(b);
  }
}
// ไม่มีเน็ต: ใส่ที่ว่างไว้ในข้อความ แล้วแปลงแทนที่เมื่อมีเน็ต
function later() {
  if (!strokes.length) return;
  dropDraft();
  const st = strokes.slice(); let n = 1;
  while (cur.inks.some(i => i.wait === tag(n)) || cur.text.includes(tag(n))) n++;
  put(tag(n)); cur.inks.push({ st, wait: tag(n), lang, size: padSize() });
  forget(); take(st); say('เก็บลายมือแล้ว จะแปลงให้เองเมื่อมีเน็ต');
}
const tag = n => `⟨รอแปลง ${n}⟩`;
let catching = false;
async function catchUp() {
  if (catching || !navigator.onLine) return;
  catching = true;
  try {
    for (const n of notes.slice()) for (const k of n.inks.filter(i => i.wait)) {
      const o = joinWords(await readWords(k.st, k.lang, words));
      if (!o || !notes.includes(n) || !k.wait) continue;
      const at = n.text.indexOf(k.wait), was = k.wait.length;
      if (at >= 0) n.text = n.text.slice(0, at) + o + n.text.slice(at + k.wait.length);
      k.text = o; delete k.wait; save();
      if (n === cur) { const f = $('text'), c = f.selectionStart; f.value = cur.text; if (document.activeElement === f) f.setSelectionRange(c, c); if (last && at >= 0 && at < last.from) last.from += o.length - was; drawInks(); }
    }
  } catch { /* ยังต่อไม่ได้ รอรอบหน้า */ } finally { catching = false; }
}
addEventListener('online', catchUp);
document.addEventListener('visibilitychange', () => { if (!document.hidden) catchUp(); });
let lang = 'th';
$('lang').onclick = () => { lang = lang === 'th' ? 'en' : 'th'; $('lang').textContent = lang === 'th' ? 'ไทย' : 'อังกฤษ'; };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(cur.text); say('คัดลอกข้อความแล้ว'); } catch { say('คัดลอกไม่ได้ แตะค้างที่ข้อความแล้วเลือกคัดลอก'); } };
function drawAlts() { // ตัวเลือกแยกทีละคำ
  $('alts').hidden = !last || last.segs.every(w => w.opts.length < 2);
  $('alts').innerHTML = last ? last.segs.map((w, n) => `<div class="seg" role="group" aria-label="คำที่ ${n + 1}">${w.opts.slice(0, 5).map((o, i) => `<button data-n="${n}" data-i="${i}" aria-pressed="${o === w.now}">${esc(o)}</button>`).join('')}</div>`).join('') : '';
}
$('alts').onclick = e => {
  const { i, n } = e.target.dataset; if (i === undefined || !last) return;
  if (draft) commit();
  const w = last.segs[n], x = $('alts').scrollLeft; if (w.now === w.opts[i]) return;
  w.now = w.opts[i];
  if (w.now.length > 1 && !/^[\d\s.,]+$/.test(w.now) && !words.includes(w.now)) words.push(w.now); // จำคำที่ผู้ใช้เลือกเอง
  const t = joinWords(last.segs);
  cur.text = cur.text.slice(0, last.from) + t + cur.text.slice(last.from + last.len);
  last.len = t.length; $('text').value = cur.text; touch(); drawAlts(); $('alts').scrollLeft = x;
  say(`เปลี่ยนเป็น "${w.now}" แล้ว`);
};
function drawInks() {
  $('inks').hidden = !cur.inks.length;
  $('inks').innerHTML = cur.inks.length ? `<span class="note">${cur.inks.some(i => i.wait) ? 'มีลายมือรอแปลง' : 'ลายมือเดิม'}</span>` + cur.inks.map(({ st }) => {
    const b = box(st.flat());
    return `<svg viewBox="${b.x - 4} ${b.y - 4} ${b.w + 8} ${b.h + 8}" width="${Math.min(150, Math.max(44, 44 * (b.w + 8) / (b.h + 8)))}"><path d="${st.map(path).join('')}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }).join('') : '';
}
const forget = () => { last = null; drawAlts(); };
$('read').onclick = () => { if (draft && pen === null) { commit(); say(''); } else read(true); };
$('auto').onchange = () => { try { localStorage.setItem('khianwad-auto', $('auto').checked ? 1 : 0); } catch {} if (!$('auto').checked) clearTimeout(timer); label(); };
const label = () => { $('read').textContent = $('auto').checked ? 'จบคำ เขียนต่อ' : 'แปลงเป็นข้อความ'; };
try { if (localStorage.getItem('khianwad-auto') === '0') $('auto').checked = false; } catch {}
label();
$('iundo').onclick = () => { strokes.pop(); paint(); if (strokes.length) { seq++; wait(); } else dropDraft(); };
$('iclear').onclick = () => { strokes = []; dropDraft(); paint(); say(''); };
$('sp').onclick = () => { commit(); put(' '); };
$('nl').onclick = () => { commit(); put('\n'); };
$('bs').onclick = () => { commit(); cur.text = Array.from(cur.text).slice(0, -1).join(''); $('text').value = cur.text; forget(); touch(); };
$('text').onfocus = () => commit();
$('text').oninput = () => { cur.text = $('text').value; forget(); touch(); };
$('title').oninput = () => { cur.title = $('title').value; touch(); };

/* ---------- วาด ---------- */
const bd = $('board');
const cm = () => cur.cell < 0.5, per = () => cur.cell * (cm() ? 100 : 1) / G; // หน่วยจริงต่อ 1 หน่วยกระดาน
const num = v => (v * per()).toFixed(cm() ? 1 : 2);
const lab = v => num(v) + (cm() ? ' ซม.' : ' ม.');
function shapeSvg(s, dims, size) {
  const on = s.id === picked && dims !== null, b = bounds(s), T = (x, y, t, c, a = 'middle') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${a}" fill="var(--${c})">${esc(t)}</text>`;
  const st = `fill="none" stroke="var(--${on ? 'red' : 'ink'})" stroke-width="${s.k === 'free' ? 2.5 : 3}" stroke-linejoin="round" stroke-linecap="round"`;
  let o = '';
  if (s.k === 'rect') o = `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" ${st}/>`;
  else if (s.k === 'oval') o = `<ellipse cx="${s.x + s.w / 2}" cy="${s.y + s.h / 2}" rx="${s.w / 2}" ry="${s.h / 2}" ${st}/>`;
  else if (s.k === 'poly') o = `<path d="M${s.v.map(a => a.join(' ')).join('L')}${s.closed ? 'Z' : ''}" ${st}/>`;
  else { let d = 'M' + s.v[0].join(' '); for (let i = 1; i < s.v.length - 1; i++) d += `Q${s.v[i].join(' ')} ${(s.v[i][0] + s.v[i + 1][0]) / 2} ${(s.v[i][1] + s.v[i + 1][1]) / 2}`; o = `<path d="${d}L${s.v[s.v.length - 1].join(' ')}" ${st}/>`; }
  if (dims) {
    if (s.k === 'rect') o += T(b.x + b.w / 2, b.y - 7, lab(b.w), 'bt') + T(b.x + b.w + 6, b.y + b.h / 2 + size / 3, lab(b.h), 'bt', 'start');
    if (s.k === 'oval') o += T(b.x + b.w / 2, b.y + b.h + size + 5, b.w === b.h ? '⌀ ' + lab(b.w) : lab(b.w) + ' × ' + lab(b.h), 'bt');
    if (s.k === 'poly') { const v = s.closed ? s.v.concat([s.v[0]]) : s.v; for (let i = 1; i < v.length; i++) { const up = Math.abs(v[i][0] - v[i - 1][0]) < Math.abs(v[i][1] - v[i - 1][1]); o += T((v[i][0] + v[i - 1][0]) / 2 + (up ? 6 : 0), (v[i][1] + v[i - 1][1]) / 2 + (up ? size / 3 : -7), lab(dist(v[i], v[i - 1])), 'bt', up ? 'start' : 'middle'); } }
  }
  if (s.name && dims !== null) o += T(b.x + b.w / 2, b.y + b.h / 2 + size / 3 + (isLine(s) ? size * 1.4 : 0), s.name, 'ink');
  return o;
}
function draw() {
  const W = bd.clientWidth, H = bd.clientHeight;
  bd.setAttribute('viewBox', `${cam.x} ${cam.y} ${W / cam.z} ${H / cam.z}`);
  bd.innerHTML = `<defs><pattern id="g" width="${G}" height="${G}" patternUnits="userSpaceOnUse"><path d="M${G} 0H0V${G}" fill="none" stroke="var(--grid)"/></pattern></defs><rect x="${cam.x}" y="${cam.y}" width="${W / cam.z}" height="${H / cam.z}" fill="url(#g)"/>` +
    cur.shapes.map(s => shapeSvg(s, showDims, 14 / cam.z)).join('') +
    (live ? `<path d="${path(live)}" fill="none" stroke="var(--dim)" stroke-width="${3 / cam.z}" stroke-linecap="round"/>` : '');
}
function pick(id) {
  picked = id; const s = cur.shapes.find(x => x.id === id);
  $('sel').hidden = !s;
  if (s) {
    const b = bounds(s), ln = isLine(s);
    $('hl').hidden = ln; $('wl').firstChild.data = ln ? 'ยาว ' : 'กว้าง ';
    $('w').value = num(ln ? dist(...s.v) : b.w); $('h').value = num(b.h);
    $('unit').textContent = cm() ? 'ซม.' : 'ม.'; $('name').value = s.name || '';
  }
  draw();
}
const mark = () => { undoLog.push(JSON.stringify(cur.shapes)); if (undoLog.length > 60) undoLog.shift(); };
const board = e => { const r = bd.getBoundingClientRect(); return [(e.clientX - r.left) / cam.z + cam.x, (e.clientY - r.top) / cam.z + cam.y]; };
const find = p => cur.shapes.filter(s => hit(s, p, 14 / cam.z)).sort((a, b) => { const A = bounds(a), B = bounds(b); return A.w * A.h - B.w * B.h; })[0];
const fingers = new Map(); let grab = null, pinch = null;
bd.onpointerdown = e => {
  e.preventDefault(); document.activeElement?.blur(); bd.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, e);
  if (fingers.size === 2) { // สองนิ้ว = ซูมหรือเลื่อน ไม่ใช่วาด
    live = null; if (grab?.moved) cur.shapes = JSON.parse(undoLog.pop()); grab = null;
    const [a, b] = [...fingers.values()], r = bd.getBoundingClientRect();
    pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, z: cam.z, p: board({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }), r };
    return draw();
  }
  if (fingers.size > 2 || pinch) return;
  const p = board(e);
  if (tool === 'draw') { live = [p]; return; }
  const s = find(p); pick(s ? s.id : null);
  grab = s ? { s, p, dx: 0, dy: 0 } : { pan: [e.clientX, e.clientY], x: cam.x, y: cam.y };
};
bd.onpointermove = e => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, e);
  if (pinch) {
    if (fingers.size < 2) return;
    const [a, b] = [...fingers.values()];
    cam.z = Math.min(4, Math.max(0.25, pinch.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.d));
    cam.x = pinch.p[0] - ((a.clientX + b.clientX) / 2 - pinch.r.left) / cam.z; cam.y = pinch.p[1] - ((a.clientY + b.clientY) / 2 - pinch.r.top) / cam.z;
    return draw();
  }
  if (live) { const p = board(e); if (dist(p, live[live.length - 1]) > 1.5 / cam.z) live.push(p); return draw(); }
  if (grab?.pan) { cam.x = grab.x - (e.clientX - grab.pan[0]) / cam.z; cam.y = grab.y - (e.clientY - grab.pan[1]) / cam.z; return draw(); }
  if (grab) {
    const p = board(e), dx = snap(p[0] - grab.p[0]), dy = snap(p[1] - grab.p[1]);
    if (dx === grab.dx && dy === grab.dy) return;
    if (!grab.moved) { mark(); grab.moved = true; }
    moveBy(grab.s, dx - grab.dx, dy - grab.dy); grab.dx = dx; grab.dy = dy; draw();
  }
};
bd.onpointerup = bd.onpointercancel = e => {
  if (!fingers.delete(e.pointerId)) return;
  if (pinch) { if (!fingers.size) pinch = null; return; }
  if (live) {
    const p = live, b = box(p); live = null;
    if (Math.hypot(b.w, b.h) < 10 / cam.z) return pick(find(p[0])?.id ?? null);
    if (e.type === 'pointercancel') return draw();
    mark();
    const s = { ...recognise(p), id: Date.now(), raw: p.map(a => a.map(n => Math.round(n))) };
    cur.shapes.push(s); touch(); pick(s.id);
    $('dmsg').textContent = 'ได้เป็น' + (s.k === 'rect' ? 'สี่เหลี่ยม' : s.k === 'oval' ? 'วงกลม' : s.k === 'free' ? 'เส้นอิสระ' : isLine(s) ? 'เส้นตรง' : s.closed ? 'รูปหลายเหลี่ยม' : 'เส้นหัก') + ' ถ้าไม่ใช่ เปลี่ยนได้ด้านล่าง';
  }
  if (grab?.moved) touch();
  grab = null;
};
bd.onwheel = e => { e.preventDefault(); const p = board(e); cam.z = Math.min(4, Math.max(0.25, cam.z * Math.exp(-e.deltaY / 400))); const q = board(e); cam.x += p[0] - q[0]; cam.y += p[1] - q[1]; draw(); };
const sel = () => cur.shapes.find(s => s.id === picked);
$('w').onchange = $('h').onchange = () => {
  const s = sel(), w = +$('w').value / per(), h = +$('h').value / per(); if (!s) return;
  if (!(w > 0) || (!isLine(s) && !(h > 0))) { if (!(isLine(s) && w > 0)) { $('dmsg').textContent = 'ขนาดต้องมากกว่า 0'; return pick(s.id); } }
  mark(); resize(s, w, h); touch(); pick(s.id);
};
$('name').oninput = () => { const s = sel(); if (s) { s.name = $('name').value; touch(); draw(); } };
$('del').onclick = () => { mark(); cur.shapes = cur.shapes.filter(s => s.id !== picked); touch(); pick(null); $('dmsg').textContent = 'ลบแล้ว กด ย้อน เพื่อเอากลับมา'; };
$('undo').onclick = () => { if (!undoLog.length) return void ($('dmsg').textContent = 'ไม่มีอะไรให้ย้อนแล้ว'); cur.shapes = JSON.parse(undoLog.pop()); touch(); pick(null); };
$('dims').onclick = () => { showDims = !showDims; $('dims').setAttribute('aria-pressed', showDims); draw(); };
$('cell').onchange = () => { cur.cell = +$('cell').value; touch(); pick(picked); };
function all() { const b = box(cur.shapes.flatMap(s => { const q = bounds(s); return [[q.x, q.y], [q.x + q.w, q.y + q.h]]; })); return { x: b.x - 70, y: b.y - 45, w: b.w + 140, h: b.h + 90 }; }
$('fit').onclick = () => {
  if (!cur.shapes.length) { cam = { x: 0, y: 0, z: 1 }; return draw(); }
  const b = all(), z = Math.min(2, bd.clientWidth / b.w, bd.clientHeight / b.h);
  cam = { z, x: b.x - (bd.clientWidth / z - b.w) / 2, y: b.y - (bd.clientHeight / z - b.h) / 2 }; draw();
};
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { tool = b.dataset.tool; document.querySelectorAll('[data-tool]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('dmsg').textContent = tool === 'draw' ? 'วาดด้วยนิ้ว แตะรูปเพื่อใส่ขนาด' : 'ลากรูปเพื่อย้าย ลากพื้นว่างเพื่อเลื่อนกระดาน'; });
document.querySelectorAll('[data-as]').forEach(b => b.onclick = () => { const s = sel(); if (!s) return; mark(); const n = { ...convert(s.raw, b.dataset.as), id: s.id, name: s.name, raw: s.raw }; cur.shapes[cur.shapes.indexOf(s)] = n; touch(); pick(n.id); });
const thumb = n => { const keep = cur; cur = n; if (!n.shapes.length) { cur = keep; return '<svg class="th"></svg>'; } const b = all(), o = `<svg class="th" viewBox="${b.x + 45} ${b.y + 30} ${b.w - 90} ${b.h - 60}">${n.shapes.map(s => shapeSvg(s, null, 14)).join('')}</svg>`; cur = keep; return o; };

async function give(blob, name) { // แชร์ถ้าเครื่องรองรับ ไม่งั้นดาวน์โหลด
  const f = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) {
    try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
const day = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; };
$('png').onclick = async () => {
  if (!cur.shapes.length) return void ($('dmsg').textContent = 'ยังไม่มีรูปให้ส่งออก');
  const b = all(), was = picked; picked = null;
  let g = cur.shapes.map(s => shapeSvg(s, showDims, 14)).join(''); picked = was;
  g = g.replace(/var\(--ink\)/g, '#141a2b').replace(/var\(--bt\)/g, '#1f48c9');
  const im = new Image();
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.w * 3}" height="${b.h * 3}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" font-family="sans-serif"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#fff"/>${g}</svg>`);
  try {
    await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
    if (await give(await new Promise(r => c.toBlob(r, 'image/png')), `sketch-${day()}.png`)) $('dmsg').textContent = 'ส่งออกรูปแล้ว';
  } catch { $('dmsg').textContent = 'ยังไม่ได้บันทึกรูป กดส่งออกอีกครั้งได้'; }
};

/* ---------- รายการบันทึก ---------- */
let sure = null;
function drawList() {
  const q = $('q').value.trim().toLowerCase();
  const r = notes.filter(n => (n.title + ' ' + n.text + ' ' + n.shapes.map(s => s.name || '').join(' ')).toLowerCase().includes(q)).sort((a, b) => b.t - a.t);
  $('list').innerHTML = (r.map(n => `<div class="it"><button class="open" data-o="${esc(n.id)}">${thumb(n)}<span><b>${esc(n.title || 'ไม่มีชื่อ')}</b><p>${esc(n.text || 'ไม่มีข้อความ')}</p><span class="note">${new Date(n.t).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}</span></span></button><button data-d="${esc(n.id)}" style="color:var(--red)">${sure === n.id ? 'ยืนยันลบ' : 'ลบ'}</button></div>`).join('') || '<p class="note">ไม่พบบันทึกที่ค้นหา</p>');
}
$('q').oninput = drawList;
$('list').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.o) { open(notes.find(n => n.id === b.dataset.o)); return go('write'); }
  if (sure !== b.dataset.d) sure = b.dataset.d;
  else { notes = notes.filter(n => n.id !== sure); sure = null; if (!notes.length) notes = [blank()]; if (!notes.includes(cur)) open(notes[0]); save(); }
  drawList();
};
function open(n) {
  if (cur) commit();
  cur = n; strokes = []; undoLog = []; picked = null; $('sel').hidden = true; cam = { x: 0, y: 0, z: 1 };
  $('title').value = n.title; $('text').value = n.text; $('cell').value = String(n.cell);
  forget(); drawInks(); say(''); paint();
}
$('new').onclick = () => { const n = blank(); notes.push(n); open(n); save(); go(view === 'draw' ? 'draw' : 'write'); };
function go(v) {
  view = v; sure = null;
  for (const k of ['write', 'draw', 'list']) $('v-' + k).hidden = k !== v;
  document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  if (v === 'write') paint(); if (v === 'draw') pick(picked); if (v === 'list') drawList();
}
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => go(b.dataset.v));

/* ---------- สำรอง นำเข้า พิมพ์ ติดตั้ง ---------- */
$('bak').onclick = async () => { if (await give(new Blob([JSON.stringify({ app: 'khianwad', v: 1, notes, words })], { type: 'application/json' }), `khianwad-backup-${day()}.json`)) $('lmsg').textContent = `สำรอง ${notes.length} บันทึกแล้ว`; };
$('imp').onclick = () => $('file').click();
// ไฟล์ที่นำเข้าอาจถูกแก้มา จึงรับเฉพาะรูปแบบที่รู้จัก
const N = (v, d = 0) => Number.isFinite(+v) ? +v : d, S = v => typeof v === 'string' ? v : '', L = v => Array.isArray(v) ? v : [];
const pts = v => L(v).map(a => L(a).slice(0, 3).map(x => N(x))).filter(a => a.length >= 2);
function clean(n) {
  const cells = [0.01, 0.1, 0.5, 1];
  return { id: S(n.id) || 'n' + Date.now() + Math.random(), t: N(n.t, Date.now()), title: S(n.title), text: S(n.text), cell: cells.includes(n.cell) ? n.cell : 0.5,
    inks: L(n.inks).map(i => ({ st: L(i?.st).map(pts).filter(s => s.length), text: S(i?.text), ...(i?.wait ? { wait: S(i.wait), lang: i.lang === 'en' ? 'en' : 'th', size: [N(i.size?.[0], 360), N(i.size?.[1], 240)] } : {}) })).filter(i => i.st.length),
    shapes: L(n.shapes).map((s, i) => {
      const o = { id: N(s?.id, i + 1), k: s?.k, name: S(s?.name), raw: pts(s?.raw) };
      if (o.k === 'rect' || o.k === 'oval') Object.assign(o, { x: N(s.x), y: N(s.y), w: Math.max(1, N(s.w, 24)), h: Math.max(1, N(s.h, 24)) });
      else if (o.k === 'poly' || o.k === 'free') { o.v = pts(s.v).map(a => a.slice(0, 2)); o.closed = !!s.closed; if (o.v.length < 2) return null; } else return null;
      return o.raw.length ? o : null;
    }).filter(Boolean) };
}
$('file').onchange = async () => {
  const f = $('file').files[0]; $('file').value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (d.app !== 'khianwad' || !Array.isArray(d.notes)) throw 0;
    let add = 0, upd = 0;
    for (const n of d.notes.map(clean)) { const i = notes.findIndex(x => x.id === n.id); if (i < 0) { notes.push(n); add++; } else if (n.t > notes[i].t) { const was = notes[i] === cur; notes[i] = n; if (was) open(n); upd++; } }
    setWords(words.concat(L(d.words).map(S)));
    save(); drawList(); $('lmsg').textContent = `นำเข้าแล้ว เพิ่ม ${add} อัปเดต ${upd} บันทึก`; catchUp();
  } catch { $('lmsg').textContent = 'ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปเขียนวาด'; }
};
const setWords = a => { words = [...new Set(a.map(w => w.trim()).filter(Boolean))].slice(0, 500); };
$('vocab').onclick = () => { const p = $('vbox'); p.hidden = !p.hidden; $('vocab').setAttribute('aria-pressed', !p.hidden); if (!p.hidden) $('words').value = words.join('\n'); };
$('words').oninput = () => { setWords($('words').value.split('\n')); save(); };
$('pdf').onclick = () => {
  const b = cur.shapes.length ? all() : null, was = picked; picked = null;
  $('print').innerHTML = `<h1>${esc(cur.title || 'บันทึก')}</h1><p>${esc(cur.text)}</p>` + (b ? `<svg width="${b.w * 1.5}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}">${cur.shapes.map(s => shapeSvg(s, showDims, 14)).join('').replace(/var\(--(ink|bt)\)/g, '#111')}</svg>` : '');
  picked = was; window.print();
};
let ask = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; $('inst').hidden = false; });
addEventListener('appinstalled', () => { $('inst').hidden = true; });
$('inst').onclick = async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; $('inst').hidden = true; };

async function start() {
  let d = null;
  try { d = await tx('readonly', o => o.get('all')); } catch { canSave = false; }
  if (Array.isArray(d?.words)) setWords(d.words.map(S));
  notes = d?.notes?.length ? d.notes : [sample0()];
  open(notes.find(n => n.id === d?.cur) || notes[0]);
  go('write');
  if (!canSave) say('เครื่องนี้ไม่ยอมให้เก็บข้อมูล บันทึกจะหายเมื่อปิดแอป');
  const ro = new ResizeObserver(() => { if (view === 'write') paint(); if (view === 'draw') draw(); });
  ro.observe($('pad')); ro.observe(bd);
  navigator.storage?.persist?.(); catchUp();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
}
