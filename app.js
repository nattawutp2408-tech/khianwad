const ICONS = {
  file: 'M6 3h8l4 4v14H6zM9 12h6M9 16h6', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6',
  back: 'M15 5l-7 7 7 7', more: 'M5 12h.01M12 12h.01M19 12h.01', plus: 'M12 5v14M5 12h14', search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.8-4.8', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', key: 'M3 7h18v10H3zM7 10.5h.01M11 10.5h.01M15 10.5h.01M8 14h8', wave: 'M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4', mic: 'M12 4a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0v-5A2.5 2.5 0 0 1 12 4zM6 11a6 6 0 0 0 12 0M12 17v3', shape: 'M4 5h10v9H4zM10 17a5 5 0 1 0 10 0 5 5 0 1 0-10 0',
  play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', stop: 'M7 7h10v10H7z', x: 'M6 6l12 12M18 6L6 18', check: 'M4 4h16v16H4zM8 12l3 3 5-6', empty: 'M4 4h16v16H4z', pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7', cam: 'M4 8h4l1.5-2h5L16 8h4v11H4zM12 10.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', img: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5', tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
document.querySelectorAll('[data-ic]').forEach(e => e.insertAdjacentHTML('afterbegin', icon(e.dataset.ic)));

/* ---------- เปลี่ยนหน้า ปุ่มย้อนกลับของเครื่องใช้ได้ ---------- */
let view = 'list', cur = null, filter = '';
function show(v) {
  if ((v === 'note' && !cur) || (v === 'draw' && !D) || (v === 'photo' && !F)) v = cur ? 'note' : 'list';
  if (view === 'draw' && v !== 'draw') endDraw();
  if (view === 'photo' && v !== 'photo') endPhoto();
  if (cur && !['note', 'draw', 'photo'].includes(v)) leaveNote();
  view = v; for (const k of ['list', 'note', 'draw', 'photo', 'set', 'trash']) $('v-' + k).hidden = k !== v;
  if (v === 'list') drawList(); if (v === 'note') { renderNote(); paint(); } if (v === 'set') openSettings(); if (v === 'trash') { sureId = ''; drawTrash(); }
}
function go(v) { window.history.pushState({ v }, ''); show(v); }
addEventListener('popstate', e => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (!$('lk').hidden && !locked) closePad(); show(e.state?.v || 'list'); });
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => window.history.back());

/* ---------- รายการบันทึก ---------- */
function drawList() {
  remind();
  const tags = [...new Set(DB.notes.flatMap(n => n.tags))].sort((a, b) => a.localeCompare(b, 'th')); if (!tags.includes(filter)) filter = '';
  $('tags').hidden = !tags.length; $('tags').innerHTML = ['', ...tags].map(t => `<button data-t="${esc(t)}" aria-pressed="${t === filter}">${esc(t || 'ทั้งหมด')}</button>`).join('');
  const q = $('q').value.trim().toLowerCase();
  const r = DB.notes.filter(n => (!filter || n.tags.includes(filter)) && `${n.title} ${noteText(n)} ${n.tags.join(' ')} ${n.blocks.flatMap(b => b.shapes || []).map(s => s.name).join(' ')}`.toLowerCase().includes(q)).sort((a, b) => b.pin - a.pin || b.t - a.t);
  $('list').innerHTML = r.map(n => {
    const txt = noteText(n).replace(/\[[x ]\] /g, '').split('\n').filter(Boolean), head = n.title || txt.shift() || 'ไม่มีชื่อ';
    const has = [['audio', 'mic', 'เสียง'], ['img', 'img', 'รูปถ่าย'], ['draw', 'shape', 'รูปวาด']].map(([k, i, l]) => { const c = n.blocks.filter(b => b.k === k).length; return c ? `<span>${icon(i)}${l} ${c}</span>` : ''; }).join(''), ck = n.blocks.filter(b => b.k === 'check');
    const pic = n.blocks.find(b => b.k === 'img'), dr = n.blocks.find(b => b.k === 'draw' && b.shapes.length);
    return `<button class="item" data-o="${esc(n.id)}" style="--c:${COLORS[n.color] || 'transparent'}"><span class="tx"><b>${n.pin ? icon('pin') : ''}${esc(head.slice(0, 80))}</b>${txt.length ? `<span class="sn">${esc(txt.join(' ').slice(0, 160))}</span>` : ''}<span class="meta">${new Date(n.t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}${ck.length ? `<span>${icon('check')}${ck.filter(b => b.done).length}/${ck.length}</span>` : ''}${has}</span></span>${pic ? `<img class="th" data-m="${esc(pic.m)}" alt="">` : dr ? drawSvg(dr, 'th', true) : ''}</button>`;
  }).join('') || `<p class="none">${q || filter ? 'ไม่พบบันทึกที่ค้นหา' : 'ยังไม่มีบันทึก กด จดใหม่ เพื่อเริ่ม'}</p>`;
  if (DB.trash.length && !q && !filter) $('list').insertAdjacentHTML('beforeend', `<button class="tolist" data-trash>${icon('trash')} ถังขยะ ${DB.trash.length}</button>`);
  fillImgs($('list'));
}
const DAY = 86400000;
function remind() { // เตือนเมื่อมีบันทึกที่แก้หลังสำรองครั้งล่าสุด และเกิน 7 วัน
  const from = DB.backed || DB.since, days = Math.floor((Date.now() - from) / DAY), on = days >= 7 && Date.now() > DB.snooze && DB.notes.some(n => n.t > DB.backed);
  $('remind').hidden = !on; if (on) $('rtext').textContent = DB.backed ? `ไม่ได้สำรองข้อมูลมา ${days} วัน` : 'ยังไม่เคยสำรองข้อมูล ถ้าเครื่องเสียบันทึกจะหาย';
}
$('rgo').onclick = async () => { if (await backup()) { toast('สำรองข้อมูลแล้ว'); remind(); } else toast('ยังไม่ได้สำรอง'); };
$('rno').onclick = () => { DB.snooze = Date.now() + DAY; save(); remind(); };
async function backup() {
  try { const t = Date.now(), b = await backupBlob(); if (!await give([new File([b], `khianwad-backup-${stamp()}.json`, { type: 'application/json' })])) return false; DB.backed = t; await flush(); return true; } catch { return false; }
}
const fillImgs = el => el.querySelectorAll('img[data-m]').forEach(async i => { const u = await urlOf(i.dataset.m); if (u) i.src = u; else i.alt = 'ไม่พบรูป'; });
$('tags').onclick = e => { const b = e.target.closest('button'); if (b) { filter = b.dataset.t; drawList(); } };
$('q').oninput = drawList;
$('find').onclick = () => { const b = $('qbox'); b.hidden = !b.hidden; if (b.hidden) { $('q').value = ''; drawList(); } else $('q').focus(); };
$('list').onclick = e => { if (e.target.closest('[data-trash]')) return go('trash'); const b = e.target.closest('[data-o]'); if (b) openNote(DB.notes.find(n => n.id === b.dataset.o), ''); };
function create(p) { const n = newNote(); if (filter) n.tags = [filter]; DB.notes.push(n); openNote(n, p); }
$('new').onclick = () => create('write');
$('newmic').onclick = () => { create('voice'); };
$('gear').onclick = () => go('set');

/* ---------- หนึ่งบันทึก ---------- */
let act = null, pos = null, tgt = null, draft = null, panel = '', typing = null;
const blk = id => cur?.blocks.find(b => b.id === id);
const touch = () => { if (cur) cur.t = Date.now(); save(); };
function openNote(n, p) {
  cur = n; act = pos = tgt = draft = typing = null; sorting = false; $('sortbar').hidden = true; $('nbar').hidden = false; tint(); $('title').value = n.title; setPanel(p || ''); go('note');
  if (p) { writable(); renderNote(); }
}
function leaveNote() {
  if (typing) endType(); commit(); hush(); player.pause(); playing = null;
  cur.blocks = cur.blocks.filter(b => isW(b) ? b.text.trim() : b.k !== 'draw' || b.shapes.length);
  if (!cur.title.trim() && !cur.blocks.length) DB.notes = DB.notes.filter(n => n !== cur);
  cur = null; act = null; strokes = []; save();
}
function writable() { // ช่องข้อความที่กำลังเขียน ถ้าไม่มีให้ต่อท้าย
  let b = blk(act); if (isW(b)) return b;
  const i = b ? cur.blocks.indexOf(b) + 1 : cur.blocks.length; b = isW(cur.blocks[i]) ? cur.blocks[i] : !act && isW(cur.blocks[i - 1]) ? cur.blocks[i - 1] : null;
  if (!b) { b = { id: uid(), k: 'text', text: '' }; cur.blocks.splice(i, 0, b); }
  act = b.id; pos = null; return b;
}
function addBlock(b) {
  commit(); const a = blk(act), i = a ? cur.blocks.indexOf(a) : cur.blocks.length - 1;
  if (a && isW(a) && !a.text.trim()) cur.blocks.splice(i, 1, b); else cur.blocks.splice(i + 1, 0, b);
  act = b.id; pos = null; touch(); renderNote(); document.querySelector(`[data-b="${b.id}"]`)?.scrollIntoView({ block: 'nearest' });
}
const segm = self.Intl?.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
function tokens(text) { // แบ่งเป็นคำที่แตะได้ ใช้คำที่ตัวอ่านเคยให้มาก่อน
  const out = [], keys = Object.keys(cur.alts).filter(k => text.includes(k)).sort((a, b) => b.length - a.length), L = /[A-Za-z0-9]/;
  let i = 0, run = 0;
  const plain = to => { const t = text.slice(run, to); if (!t) return; if (segm) for (const g of segm.segment(t)) out.push({ s: g.segment, f: run + g.index, w: g.isWordLike }); else for (const m of t.matchAll(/\s+|\S+/g)) out.push({ s: m[0], f: run + m.index, w: /\S/.test(m[0]) }); };
  while (i < text.length) {
    const tag = /^⟨[^⟩]*⟩/.exec(text.slice(i, i + 30))?.[0];
    const k = tag || keys.find(k => text.startsWith(k, i) && !(L.test(k[0]) && L.test(text[i - 1] || '')) && !(L.test(k[k.length - 1]) && L.test(text[i + k.length] || '')));
    if (k) { plain(i); out.push({ s: k, f: i, w: true, tag: !!tag }); i += k.length; run = i; } else i++;
  }
  plain(i); return out;
}
function textHtml(b) {
  const me = act === b.id, d = draft?.bid === b.id ? draft : null, car = me && panel && !d && !tgt ? (pos ?? b.text.length) : -1; let h = '', done = false;
  for (const t of tokens(b.text)) {
    if (car >= 0 && !done && t.f >= car) { h += '<i class="car"></i>'; done = true; }
    const c = [t.w ? 'w' : '', d && t.f >= d.from && t.f < d.from + d.len ? 'dr' : '', tgt?.bid === b.id && t.f >= tgt.from && t.f < tgt.from + tgt.len ? 'tg' : '', t.tag ? 'wait' : ''].filter(Boolean).join(' ');
    h += c ? `<span class="${c}" ${t.w ? `data-f="${t.f}"` : ''}>${esc(t.s)}</span>` : esc(t.s);
  }
  return h + (car >= 0 && !done ? '<i class="car"></i>' : '') + (!b.text && !(car >= 0) ? '<span class="ph">แตะเพื่อเขียน</span>' : '');
}
function blockHtml(b) {
  if (isW(b)) return `<div class="bl ${b.k} ${b.done ? 'done' : ''}" data-b="${b.id}">${b.k === 'check' ? `<button class="box" data-tick aria-pressed="${b.done}" aria-label="ทำแล้ว">${icon(b.done ? 'check' : 'empty')}</button>` : ''}<div class="t">${textHtml(b)}</div></div>`;
  const x = `<button class="rm" data-rm aria-label="ลบ">${icon('x')}</button>`;
  if (b.k === 'img') return `<div class="bl med" data-b="${b.id}"><button class="ph0" data-photo aria-label="เปิดรูปและวาดบนรูป"${b.w ? ` style="aspect-ratio:${b.w}/${b.h}"` : ''}><img data-m="${b.m}" alt="รูปถ่าย">${marksSvg(b)}</button>${x}</div>`;
  if (b.k === 'audio') return `<div class="bl med au" data-b="${b.id}"><button data-play aria-label="เล่นหรือหยุดเสียง">${icon('play')}</button><input type="range" min="0" max="${Math.max(1, b.dur)}" step="0.1" value="0" aria-label="ตำแหน่งเสียง"><span class="tm">0:00 / ${clock(b.dur)}</span>${x}</div>`;
  return `<div class="bl med" data-b="${b.id}"><button class="dw" data-draw aria-label="แก้รูปวาด">${b.shapes.length ? drawSvg(b, 'pic') : 'รูปวาดว่าง แตะเพื่อวาด'}</button>${x}</div>`;
}
function renderNote() {
  if (!cur) return;
  $('ntags').hidden = !cur.tags.length; $('ntags').innerHTML = cur.tags.map(t => `<button>${esc(t)}</button>`).join('');
  $('blocks').classList.toggle('sorting', sorting);
  $('blocks').innerHTML = cur.blocks.map(b => sorting ? `<div class="mv">${blockHtml(b)}<span><button data-mv="-1" data-for="${b.id}" aria-label="เลื่อนขึ้น">${icon('up')}</button><button data-mv="1" data-for="${b.id}" aria-label="เลื่อนลง">${icon('down')}</button></span></div>` : blockHtml(b)).join('') || `<p class="none">กด เขียน พิมพ์ หรือ พูด เพื่อเริ่ม</p>`;
  fillImgs($('blocks')); drawPlayer(); see();
}
function renderBlock(id) {
  const b = blk(id), el = document.querySelector(`#blocks [data-b="${id}"]`); if (!b || !el) return renderNote();
  el.outerHTML = blockHtml(b); if (b.k === 'img') fillImgs($('blocks')); drawPlayer(); see();
}
const see = () => document.querySelector('#blocks .dr:last-of-type, #blocks .tg, #blocks .car')?.scrollIntoView({ block: 'nearest' });

/* ร่างข้อความจากลายมือหรือเสียง: แทนที่ตัวเองได้จนกว่าจะ commit */
function setDraft(t, segs = null) {
  if (!cur) return;
  if (!draft) {
    const b = tgt && blk(tgt.bid) || writable(), p = tgt ? tgt.from : pos ?? b.text.length, n = tgt ? tgt.len : 0;
    const pre = !tgt && p > 0 && /\S/.test(b.text[p - 1]) ? ' ' : '', post = !tgt && p < b.text.length && /\S/.test(b.text[p]) ? ' ' : '';
    draft = { bid: b.id, from: p + pre.length, len: 0, pre, post, undo: b.text.slice(p, p + n) }; b.text = b.text.slice(0, p) + pre + post + b.text.slice(p + n);
  }
  const b = blk(draft.bid); b.text = b.text.slice(0, draft.from) + t + b.text.slice(draft.from + draft.len);
  draft.len = t.length; draft.segs = segs; touch(); renderBlock(b.id);
}
function remember(segs) { for (const w of segs || []) if (w.opts.length > 1) { delete cur.alts[w.now]; cur.alts[w.now] = w.opts.slice(0, 8); } const k = Object.keys(cur.alts); for (const x of k.slice(0, -400)) delete cur.alts[x]; }
function commit() {
  clearTimeout(timer); seq++; if (!draft || !cur) return;
  const d = draft, b = blk(d.bid); draft = null; tgt = null; remember(d.segs);
  if (b) { act = b.id; pos = d.from + d.len >= b.text.length ? null : d.from + d.len; }
  strokes = []; paint(); touch(); renderBlock(d.bid);
}
function dropDraft() {
  clearTimeout(timer); seq++; if (!draft) return; const d = draft, b = blk(d.bid); draft = null;
  if (b) b.text = b.text.slice(0, d.from - d.pre.length) + d.undo + b.text.slice(d.from + d.len + d.post.length); touch(); renderBlock(d.bid);
}
const snapshot = () => { const n = cur, s = JSON.stringify([n.blocks, n.wait]); return () => { if (!DB.notes.includes(n)) return; [n.blocks, n.wait] = JSON.parse(s); act = pos = tgt = draft = null; save(); if (cur === n) renderNote(); }; };

/* ---------- ช่องเขียนมือ ---------- */
let strokes = [], timer = 0, seq = 0, pen = null, t0 = 0;
const READ_MS = 300, SPEED = { fast: 450, mid: 1000, slow: 2000 }, cv = $('ink'), cx = cv.getContext('2d');
const doneMs = () => SPEED[DB.speed] || SPEED.fast;
/* ล้างช่องทันทีที่อ่านเสร็จ แต่จำลายมือไว้ครู่หนึ่ง (ghost)
   เขียนต่อทางขวาหรือเติมวรรณยุกต์ = คำเดิม  เริ่มใหม่ทับที่เดิม = คำใหม่ */
let ghost = null, ghostT = 0;
const noGhost = () => { clearTimeout(ghostT); if (ghost) { ghost = null; paint(); } };
function autoCommit() {
  if (!draft) return; const d = { ...draft }, st = strokes; commit();
  ghost = { d, st, note: cur, t: blk(d.bid)?.text }; paint(); clearTimeout(ghostT); ghostT = setTimeout(noGhost, 1600);
}
function restart(old, s) { // เส้นใหม่ตัวเต็มที่เขียนทับต้นบรรทัดเดิม = เริ่มคำใหม่  ส่วนสระ วรรณยุกต์ และบรรทัดถัดไปไม่นับ
  const all = old.map(x => box(x)), top = Math.max(...all.map(x => x.h)), core = all.filter(x => x.h > top * 0.4), md = f => mid(core.map(f)), b = box(old.flat()), n = box(s);
  const t = md(x => x.y), d = md(x => x.y + x.h), over = Math.min(d, n.y + n.h) - Math.max(t, n.y);
  return b.w > cv.clientWidth * 0.15 && n.x + n.w / 2 < b.x + b.w * 0.3 && n.h > (d - t) * 0.45 && over > n.h * 0.5;
}
function paint() {
  const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; $('hint').hidden = strokes.length > 0; if (!r.width) return;
  cv.width = r.width * d; cv.height = r.height * d; cx.scale(d, d); cx.strokeStyle = getComputedStyle(cv).color; cx.lineWidth = 3.5; cx.lineCap = cx.lineJoin = 'round';
  if (ghost) { cx.globalAlpha = 0.13; ghost.st.forEach(s => cx.stroke(new Path2D(path(s)))); cx.globalAlpha = 1; }
  strokes.forEach(s => cx.stroke(new Path2D(path(s))));
}
const say = t => { $('msg').textContent = t; };
const at = e => { const r = cv.getBoundingClientRect(); return [Math.round(e.clientX - r.left), Math.round(e.clientY - r.top), Math.max(0, Math.round(e.timeStamp - t0))]; };
$('pad').onpointerdown = e => {
  if (pen !== null) return; e.preventDefault(); clearTimeout(timer);
  clearTimeout(ghostT); const p = at(e);
  pen = e.pointerId; $('pad').setPointerCapture(pen); if (!strokes.length) t0 = e.timeStamp; p[2] = Math.max(0, Math.round(e.timeStamp - t0)); strokes.push([p]); paint();
};
$('pad').onpointermove = e => {
  if (e.pointerId !== pen) return; const s = strokes[strokes.length - 1], c = e.getCoalescedEvents?.() || [];
  for (const x of c.length ? c : [e]) { const p = at(x); if (dist(p, s[s.length - 1]) > 1) s.push(p); } paint();
};
$('pad').onpointerup = $('pad').onpointercancel = e => {
  if (e.pointerId !== pen) return; pen = null; clearTimeout(timer); const s = strokes[strokes.length - 1];
  if (ghost) { // ช่องเพิ่งล้างไป: เส้นนี้ต่อคำเดิมหรือขึ้นคำใหม่
    const g = ghost, b = blk(g.d.bid); ghost = null;
    if (g.note === cur && b?.text === g.t && act === b.id && !restart(g.st, s)) { const dt = (g.st.flat().pop()[2] || 0) + 300; strokes = g.st.concat(strokes.map(x => x.map(q => [q[0], q[1], q[2] + dt]))); draft = g.d; seq++; }
  } else if (draft && draft.n === strokes.length - 1 && restart(strokes.slice(0, -1), s)) { strokes.pop(); commit(); strokes = [s]; }
  paint(); timer = setTimeout(read, READ_MS); };
async function read() {
  if (pen !== null || !strokes.length || !cur) return;
  if (!navigator.onLine) { timer = setTimeout(later, doneMs()); return; }
  const my = ++seq, st = strokes.slice();
  try {
    const segs = await readWords(st, DB.lang, DB.words); if (my !== seq) return;
    if (!segs.length) return say('อ่านไม่ออก ลองเขียนตัวใหญ่ขึ้น');
    setDraft(joinWords(segs), segs); draft.n = st.length; say(''); if (pen === null) timer = setTimeout(autoCommit, doneMs());
  } catch { if (my !== seq) return; say('ต่อกับตัวอ่านไม่ได้ ลายมือยังอยู่ '); const b = document.createElement('button'); b.textContent = 'แปลงทีหลัง'; b.onclick = later; $('msg').append(b); }
}
function later() { // ไม่มีเน็ต: ใส่ที่ว่างไว้ แล้วแปลงแทนที่เมื่อมีเน็ต
  if (!strokes.length || !cur) return; dropDraft(); let n = 1; const all = noteText(cur); while (all.includes(`⟨รอแปลง ${n}⟩`) || cur.wait.some(w => w.wait === `⟨รอแปลง ${n}⟩`)) n++;
  cur.wait.push({ st: strokes.slice(), wait: `⟨รอแปลง ${n}⟩`, lang: DB.lang }); setDraft(`⟨รอแปลง ${n}⟩`); commit(); say('เก็บลายมือไว้แล้ว จะแปลงให้เมื่อมีเน็ต');
}
let catching = false;
async function catchUp() {
  if (catching || !navigator.onLine) return; catching = true;
  try {
    for (const n of DB.notes.slice()) for (const k of n.wait.slice()) {
      const b = n.blocks.find(b => isW(b) && b.text.includes(k.wait)); if (!b) { n.wait = n.wait.filter(x => x !== k); continue; }
      const segs = await readWords(k.st, k.lang, DB.words); if (!segs.length || typing === b.id) continue;
      const o = joinWords(segs), f = b.text.indexOf(k.wait), sh = o.length - k.wait.length; if (f < 0) continue;
      b.text = b.text.slice(0, f) + o + b.text.slice(f + k.wait.length); n.wait = n.wait.filter(x => x !== k);
      for (const x of [draft, tgt]) if (x?.bid === b.id && x.from > f) x.from += sh; if (act === b.id && pos > f) pos += sh;
      for (const w of segs) if (w.opts.length > 1) n.alts[w.now] = w.opts.slice(0, 8);
      save(); if (n === cur) renderBlock(b.id); else if (view === 'list') drawList();
    }
  } catch { /* ยังต่อไม่ได้ รอรอบหน้า */ } finally { catching = false; }
}
addEventListener('online', catchUp);

/* ปุ่มใต้ช่องเขียน */
$('sp').onclick = () => { noGhost(); commit(); const b = writable(), p = pos ?? b.text.length; b.text = b.text.slice(0, p) + ' ' + b.text.slice(p); if (pos !== null) pos++; touch(); renderBlock(b.id); };
$('nl').onclick = () => { noGhost(); commit(); newline(); };
function newline() {
  const b = writable(), p = pos ?? b.text.length;
  if (b.k === 'text') { b.text = b.text.slice(0, p) + '\n' + b.text.slice(p); if (pos !== null) pos++; }
  else if (!b.text.trim()) b.k = 'text'; // ข้อว่าง = จบเช็กลิสต์
  else { const n = { id: uid(), k: 'check', text: b.text.slice(p).trim(), done: false }; b.text = b.text.slice(0, p); cur.blocks.splice(cur.blocks.indexOf(b) + 1, 0, n); act = n.id; pos = n.text ? 0 : null; }
  touch(); renderNote(); return act;
}
$('bs').onclick = () => {
  noGhost();
  if (strokes.length) { strokes = []; dropDraft(); tgt = null; paint(); say(''); renderNote(); return; }
  const b = writable(), p = pos ?? b.text.length, undo = snapshot();
  if (!p) { const i = cur.blocks.indexOf(b); if (!b.text && i > 0) { cur.blocks.splice(i, 1); act = cur.blocks[i - 1].id; pos = null; touch(); renderNote(); } return; }
  const t = tokens(b.text).filter(t => t.f < p), f = t.length ? t[t.length - 1].f : 0, cut = b.text.slice(f, p); b.text = b.text.slice(0, f) + b.text.slice(p); if (pos !== null) pos = f;
  touch(); renderBlock(b.id); if (cut.trim()) toast(`ลบ "${cut.trim()}"`, undo);
};

/* ---------- แถบเครื่องมือ ---------- */
function setPanel(p) {
  noGhost(); if (panel === 'voice' && p !== 'voice') hush(); if (panel === 'write' && p !== 'write') commit();
  panel = p; $('p-write').hidden = p !== 'write'; $('p-voice').hidden = p !== 'voice';
  document.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === p)); say(''); if (p === 'voice') vui(); if (p === 'write') paint();
}
document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { if (typing) endType(); const p = panel === b.dataset.p ? '' : b.dataset.p; setPanel(p); if (p) writable(); tgt = null; renderNote(); });
$('type').onclick = () => { commit(); tgt = null; setPanel(''); const b = writable(); renderNote(); startType(b.id, pos ?? b.text.length); };
$('dodraw').onclick = () => { if (typing) endType(); setPanel(''); const b = newDraw(); addBlock(b); D = b; go('draw'); startDraw(b); };
function endDraw() { const d = D; D = null; if (d && !d.shapes.length && cur) { cur.blocks = cur.blocks.filter(b => b !== d); act = null; } save(); }
$('dcancel').onclick = () => { unpack(before); window.history.back(); };

/* ---------- พิมพ์ ---------- */
function startType(id, a = null, n = 0) {
  const b = blk(id), el = document.querySelector(`#blocks [data-b="${id}"] .t`); if (!b || !el) return;
  typing = act = id; el.innerHTML = '<textarea rows="1" aria-label="ข้อความ"></textarea>'; const f = el.firstChild, grow = () => { f.style.height = 'auto'; f.style.height = f.scrollHeight + 'px'; };
  f.value = b.text; grow(); f.focus(); if (a !== null) f.setSelectionRange(a, a + n);
  f.oninput = () => { b.text = f.value; grow(); touch(); };
  f.onkeydown = e => {
    if (b.k !== 'check' || e.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); pos = f.selectionStart; f.onblur = null; typing = null; startType(newline(), 0); }
    else if (e.key === 'Backspace' && !f.value) { e.preventDefault(); f.onblur = null; b.k = 'text'; renderNote(); startType(id, 0); }
  };
  f.onblur = () => { if (typing === id) endType(); };
}
function endType() { const id = typing, f = document.querySelector('#blocks textarea'); typing = null; pos = f && f.selectionEnd < f.value.length ? f.selectionEnd : null; if (f) f.onblur = null; if (blk(id)) renderBlock(id); }
$('title').oninput = () => { cur.title = $('title').value; touch(); };
$('title').onfocus = () => commit();

/* ---------- แตะในบันทึก ---------- */
$('blocks').onclick = e => {
  if (e.target.closest('textarea')) return;
  if (sorting) { const m = e.target.closest('[data-mv]'); if (m) shift(m.dataset.for, +m.dataset.mv); return; }
  const el = e.target.closest('[data-b]'), b = el && blk(el.dataset.b);
  if (!b) { if (!cur.blocks.length || typing) return; commit(); act = cur.blocks[cur.blocks.length - 1].id; pos = null; tgt = null; if (panel) writable(); return renderNote(); }
  if (e.target.closest('[data-tick]')) { b.done = !b.done; touch(); return renderBlock(b.id); }
  if (e.target.closest('[data-rm]')) { if (b.k === 'audio') { if (rec) return toast('หยุดอัดเสียงก่อน'); if (playing?.id === b.id) { player.pause(); playing = null; } } const u = snapshot(); cur.blocks = cur.blocks.filter(x => x !== b); if (act === b.id) act = null; touch(); renderNote(); return toast('ลบแล้ว', u); }
  if (e.target.closest('[data-play]')) return play(b);
  if (e.target.closest('[data-draw]')) { commit(); D = b; go('draw'); startDraw(b); return; }
  if (e.target.closest('[data-photo]')) { commit(); F = b; go('photo'); startPhoto(b); return; }
  if (!isW(b)) return;
  const w = e.target.closest('[data-f]'); commit(); act = b.id; pos = null; tgt = null;
  if (w) return wordMenu(b, +w.dataset.f);
  if (panel) renderNote(); else if (!b.text) { setPanel('write'); renderNote(); }
};
$('blocks').oninput = e => { const el = e.target.closest('.au'); if (!el) return; const b = blk(el.dataset.b); if (playing?.id === b.id) player.currentTime = +e.target.value; else play(b).then(() => { player.currentTime = +e.target.value; }); };
function wordMenu(b, f) {
  noGhost();
  const k = tokens(b.text).find(t => t.f === f) || tokens(b.text).find(t => f >= t.f && f < t.f + t.s.length); if (!k) return;
  tgt = { bid: b.id, from: k.f, len: k.s.length }; renderNote();
  const alt = k.tag ? [] : (cur.alts[k.s] || []).filter(o => o !== k.s);
  $('wh').textContent = k.s; $('wo').innerHTML = alt.map((o, i) => `<button data-i="${i}">${esc(o)}</button>`).join(''); $('wo').hidden = !alt.length;
  const D1 = $('d-word'); let keep = false;
  const swap = t => { b.text = b.text.slice(0, k.f) + t + b.text.slice(k.f + k.s.length); touch(); };
  const done = () => { keep = true; D1.close(); };
  $('wo').onclick = e => { const i = e.target.dataset.i; if (i === undefined) return; const o = alt[i], opts = [o, ...cur.alts[k.s].filter(x => x !== o)]; swap(o); cur.alts[o] = opts; if (o.length > 1 && !/^[\d\s.,]+$/.test(o) && !DB.words.includes(o)) DB.words.push(o); tgt = null; done(); renderNote(); };
  $('wr').hidden = $('wt2').hidden = k.tag;
  $('wr').onclick = () => { done(); setPanel('write'); tgt = { bid: b.id, from: k.f, len: k.s.length }; renderNote(); say(`เขียนคำใหม่แทน "${k.s}"`); };
  $('wt2').onclick = () => { done(); tgt = null; setPanel(''); renderNote(); startType(b.id, k.f, k.s.length); };
  $('wa').onclick = () => { done(); tgt = null; pos = k.f + k.s.length; if (pos >= b.text.length) pos = null; if (!panel) setPanel('write'); renderNote(); };
  $('wd').onclick = () => { const u = snapshot(); swap(''); b.text = b.text.replace(/ {2,}/g, ' '); tgt = null; done(); renderNote(); toast(`ลบ "${k.s}"`, u); };
  D1.onclose = () => { if (!keep) { tgt = null; renderNote(); } }; D1.showModal();
}
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close(); }));

/* ---------- เพิ่ม ---------- */
$('add').onclick = () => { if (typing) endType(); commit(); $('d-add').showModal(); };
$('a-rec').onclick = () => { $('d-add').close(); writable(); setPanel('voice'); renderNote(); startVoice('rec'); };
$('a-check').onclick = () => {
  $('d-add').close(); const b = blk(act);
  if (b?.k === 'text' && !b.text.trim()) { b.k = 'check'; b.text = ''; b.done = false; touch(); renderNote(); } else addBlock({ id: uid(), k: 'check', text: '', done: false });
  if (!panel) setPanel('write'); renderNote();
};
for (const [a, f] of [['a-cam', 'f-cam'], ['a-img', 'f-img']]) {
  $(a).onclick = () => { $('d-add').close(); $(f).click(); };
  $(f).onchange = async () => { const l = [...$(f).files], n = cur; $(f).value = ''; for (const x of l) try { const b = await keepPhoto(x); if (cur !== n) return; addBlock(b); } catch { toast('ใส่รูปนี้ไม่ได้ ไฟล์อาจเสียหรือที่เก็บเต็ม'); } };
}
async function keepPhoto(f) { const r = await shrink(f), m = uid(); await media.put(m, r.b); return { id: uid(), k: 'img', m, w: r.w, h: r.h, marks: [] }; }
async function shrink(f) {
  const i = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k);
  c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i.close(); return new Promise((ok, no) => c.toBlob(b => b ? ok({ b, w: c.width, h: c.height }) : no(), 'image/jpeg', 0.82));
}
function tagMenu() {
  const all = [...new Set(['งาน', 'บ้าน', ...DB.notes.flatMap(n => n.tags)])];
  $('tl').innerHTML = all.map(t => `<button data-t="${esc(t)}" aria-pressed="${cur.tags.includes(t)}">${esc(t)}</button>`).join(''); $('tn').value = ''; if (!$('d-tag').open) $('d-tag').showModal();
}
const flip = t => { cur.tags = cur.tags.includes(t) ? cur.tags.filter(x => x !== t) : cur.tags.concat(t); touch(); renderNote(); tagMenu(); };
$('tl').onclick = e => { const t = e.target.dataset.t; if (t) flip(t); };
$('tf').onsubmit = e => { e.preventDefault(); const t = $('tn').value.trim().slice(0, 30); if (t && !cur.tags.includes(t)) flip(t); };
$('a-tag').onclick = () => { $('d-add').close(); tagMenu(); }; $('ntags').onclick = tagMenu;

/* ---------- เมนู ⋯ ---------- */
$('menu').onclick = () => { if (sorting) setSorting(false); colorRow(); if (typing) endType(); commit(); $('m-pin').textContent = cur.pin ? 'เลิกปักหมุด' : 'ปักหมุดไว้บนสุด'; $('m-lang').textContent = `ภาษาลายมือและเสียง: ${DB.lang === 'th' ? 'ไทย' : 'อังกฤษ'}`; $('m-png').hidden = !cur.blocks.some(b => b.k === 'img' || b.k === 'draw' && b.shapes.length); $('d-menu').showModal(); };
const item = (id, f) => { $(id).onclick = () => { $('d-menu').close(); f(); }; };
const full = () => [cur.title, noteText(cur)].filter(Boolean).join('\n');
item('m-pin', () => { cur.pin = !cur.pin; save(); toast(cur.pin ? 'ปักหมุดแล้ว' : 'เลิกปักหมุดแล้ว'); });
item('m-tag', tagMenu);
item('m-copy', async () => { try { await navigator.clipboard.writeText(full()); toast('คัดลอกข้อความแล้ว'); } catch { toast('คัดลอกไม่ได้'); } });
item('m-share', async () => { if (!navigator.share) return toast('เครื่องนี้แชร์ไม่ได้ ใช้คัดลอกแทน'); try { await navigator.share({ text: full() }); } catch (e) { if (e.name !== 'AbortError') toast('แชร์ไม่ได้'); } });
item('m-png', async () => { try { const f = []; for (const b of cur.blocks) if (b.k === 'img') f.push(new File([await photoBlob(b)], `photo-${stamp()}-${f.length + 1}.jpg`, { type: 'image/jpeg' })); else if (b.k === 'draw' && b.shapes.length) f.push(new File([await drawPng(b)], `sketch-${stamp()}-${f.length + 1}.png`, { type: 'image/png' })); await give(f); } catch { toast('ส่งออกรูปไม่ได้'); } });
item('m-lang', () => { DB.lang = DB.lang === 'th' ? 'en' : 'th'; save(); toast(`เปลี่ยนเป็นภาษา${DB.lang === 'th' ? 'ไทย' : 'อังกฤษ'}แล้ว`); });
item('m-pdf', async () => {
  const h = []; for (const b of cur.blocks) h.push(isW(b) ? `<p>${b.k === 'check' ? (b.done ? '☑ ' : '☐ ') : ''}${esc(b.text)}</p>` : b.k === 'img' ? await photoBlob(b).then(x => `<img src="${URL.createObjectURL(x)}">`, () => '') : b.k === 'draw' && b.shapes.length ? drawSvg(b, '').replace(/var\(--(ink|bt|dim)\)/g, '#111').replace(/var\(--bg\)/g, '#fff') : b.k === 'audio' ? `<p>[เสียง ${clock(b.dur)}]</p>` : '');
  $('print').innerHTML = `<h1>${esc(cur.title || 'บันทึก')}</h1>${h.join('')}`; await Promise.all([...$('print').querySelectorAll('img')].map(i => i.decode().catch(() => {}))); window.print();
});
item('m-del', () => { const n = cur; leaveNote(); const had = DB.notes.includes(n); if (had) bin(n); window.history.back(); toast(had ? 'ย้ายไปถังขยะแล้ว' : 'ลบบันทึกว่างแล้ว', had ? () => { unbin(n.id); if (view === 'list') drawList(); } : undefined); });

/* ---------- ตั้งค่า ---------- */
async function openSettings() { $('words').value = DB.words.join('\n'); $('smsg').textContent = ''; lastBak(); pinUi(); $('speed').value = DB.speed; try { const e = await navigator.storage.estimate(); $('used').textContent = `ใช้ที่เก็บไป ${(e.usage / 1048576).toFixed(1)} MB`; } catch { $('used').textContent = ''; } }
$('speed').onchange = () => { DB.speed = $('speed').value; save(); };
$('words').oninput = () => { setWords($('words').value.split('\n')); save(); };
$('bak').onclick = async () => { $('smsg').textContent = 'กำลังเตรียมไฟล์…'; $('smsg').textContent = await backup() ? `สำรอง ${DB.notes.length} บันทึกแล้ว เก็บไฟล์ไว้นอกเครื่องนี้ด้วย เช่น ใน Google Drive` : 'ยังไม่ได้สำรอง ลองอีกครั้ง'; lastBak(); };
const lastBak = () => { $('when').textContent = DB.backed ? `สำรองล่าสุด ${new Date(DB.backed).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}` : 'ยังไม่เคยสำรอง'; };
$('imp').onclick = () => $('file').click();
$('file').onchange = async () => { const f = $('file').files[0]; $('file').value = ''; if (!f) return; $('smsg').textContent = 'กำลังนำเข้า…'; try { const r = await restore(f); $('words').value = DB.words.join('\n'); $('smsg').textContent = `นำเข้าแล้ว เพิ่ม ${r.add} อัปเดต ${r.upd} บันทึก`; catchUp(); } catch { $('smsg').textContent = 'นำเข้าไม่ได้ ไฟล์อาจไม่ใช่ไฟล์สำรองของเขียนวาด หรือที่เก็บเต็ม'; } };
let ask = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; $('inst').hidden = false; }); addEventListener('appinstalled', () => { $('inst').hidden = true; });
$('inst').onclick = async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; $('inst').hidden = true; };

/* ---------- เปิดจากทางลัด หรือแชร์มาจากแอปอื่น ---------- */
async function arrive(how) {
  if (how === 'new') return create('write');
  if (how === 'rec') { create('voice'); return startVoice('rec'); }
  if (how !== 'share') return;
  const c = await caches.open('kw-share'), n = newNote(), info = await c.match('info').then(r => r?.json()).catch(() => null), keys = (await c.keys()).filter(k => /\/file-\d+$/.test(k.url));
  const text = [info?.text, info?.url].map(T).filter((s, i, a) => s && (i === 0 || !a[0].includes(s))).join('\n'); n.title = T(info?.title).slice(0, 120); if (text) n.blocks.push({ id: uid(), k: 'text', text });
  for (const k of keys) try { n.blocks.push(await keepPhoto(await (await c.match(k)).blob())); } catch { toast('รับรูปบางไฟล์ไม่ได้'); }
  await caches.delete('kw-share'); if (!n.title && !n.blocks.length) return toast('ไม่มีข้อความหรือรูปที่รับได้');
  DB.notes.push(n); save(); openNote(n, ''); toast('เก็บเป็นบันทึกใหม่แล้ว');
}

/* ---------- เริ่ม ---------- */
function boot() {
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (ear) { hush(); vui(); } } else catchUp(); });
new ResizeObserver(paint).observe($('pad'));
(async () => {
  const how = new URLSearchParams(location.search).get('go'); window.history.replaceState({ v: 'list' }, '', location.pathname);
  try { await loadAll(); purge(); sweep().catch(() => {}); } catch { broken = true; toast('เครื่องนี้ไม่ยอมให้เก็บข้อมูล บันทึกจะหายเมื่อปิดแอป'); }
  show('list'); navigator.storage?.persist?.(); catchUp(); lock(); document.body.classList.remove('boot'); if (how) whenOpen(() => arrive(how).catch(() => toast('รับข้อมูลที่แชร์มาไม่ได้')));
  if ('serviceWorker' in navigator) {
    const had = navigator.serviceWorker.controller, t = Date.now();
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && view === 'list' && Date.now() - t < 20000) location.reload(); });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
}
