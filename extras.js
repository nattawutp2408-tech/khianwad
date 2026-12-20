/* แม่แบบ ถังขยะ สีบันทึก จัดลำดับ และ PIN */
const COLORS = ['', '#e4454f', '#f08c1a', '#e3c21c', '#2f9e58', '#3f6fe8', '#9a5bd6'], CNAME = ['ไม่มีสี', 'แดง', 'ส้ม', 'เหลือง', 'เขียว', 'น้ำเงิน', 'ม่วง'];

/* ---------- แม่แบบ ---------- */
const BUILTIN = [
  { name: 'รายการตรวจประจำวัน', day: true, items: ['ตรวจความพร้อมก่อนเริ่มงาน', 'พื้นที่สะอาดเรียบร้อย', 'อุปกรณ์ความปลอดภัยครบ', 'ส่งต่องานให้กะถัดไป'], after: 'สิ่งผิดปกติที่พบ:' },
  { name: 'บันทึกประชุม', day: true, text: 'ผู้เข้าประชุม:\n\nเรื่องที่คุย:\n\nข้อสรุป:', items: ['งานที่ต้องทำต่อ'] },
  { name: 'ของที่ต้องซื้อ', items: ['รายการที่ 1', 'รายการที่ 2'] }
];
const fresh = l => l.filter(b => ['text', 'check', 'draw'].includes(b.k)).map(b => ({ ...JSON.parse(JSON.stringify(b)), id: uid(), ...(b.k === 'check' ? { done: false } : {}) }));
function tplMenu() {
  $('tlist').innerHTML = `<button class="m" data-n="blank">${icon('plus')}หน้าว่าง</button>` + BUILTIN.map((t, i) => `<button class="m" data-n="b${i}">${icon(t.items ? 'check' : 'file')}${esc(t.name)}</button>`).join('') + DB.tpl.map(t => `<div class="trow"><button class="m" data-n="${esc(t.id)}">${icon('file')}${esc(t.name)}</button><button data-kill="${esc(t.id)}" aria-label="ลบแม่แบบ ${esc(t.name)}">${icon('x')}</button></div>`).join('') + '<p class="dimt">อยากได้แม่แบบเอง เปิดบันทึกแล้วกด ⋯ เลือก "ใช้เป็นแม่แบบ"</p>';
  if (!$('d-tpl').open) $('d-tpl').showModal();
}
$('fromtpl').onclick = tplMenu;
$('tlist').onclick = e => {
  const k = e.target.closest('[data-kill]')?.dataset.kill, n = e.target.closest('[data-n]')?.dataset.n;
  if (k) { const old = DB.tpl; DB.tpl = DB.tpl.filter(t => t.id !== k); save(); $('d-tpl').close(); return toast('ลบแม่แบบแล้ว', () => { DB.tpl = old; save(); }); }
  if (!n) return; $('d-tpl').close(); if (n === 'blank') return create('write');
  const b = /^b\d$/.test(n) ? BUILTIN[+n[1]] : null, t = b || DB.tpl.find(t => t.id === n); if (!t) return;
  const note = newNote(), T1 = s => ({ id: uid(), k: 'text', text: s }), C = s => ({ id: uid(), k: 'check', text: s, done: false });
  note.title = t.name + (b?.day ? ' ' + new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) : '');
  note.blocks = b ? [...(b.text ? [T1(b.text)] : []), ...b.items.map(C), ...(b.after ? [T1(b.after)] : [])] : fresh(t.blocks);
  if (filter) note.tags = [filter]; DB.notes.push(note); save(); openNote(note, '');
};
item('m-tpl', () => { const b = fresh(cur.blocks); if (!b.length) return toast('บันทึกนี้ยังไม่มีข้อความให้ทำแม่แบบ'); askText('ชื่อแม่แบบ', cur.title, t => { if (!t) return; DB.tpl.push({ id: uid(), name: t, blocks: b }); save(); toast('เก็บเป็นแม่แบบแล้ว ไม่รวมรูปถ่ายและเสียง'); }); });

/* ---------- สี ---------- */
function colorRow() { $('m-col').innerHTML = COLORS.map((c, i) => `<button data-c="${i}" aria-label="${CNAME[i]}" aria-pressed="${cur.color === i}" style="--c:${c || 'var(--bg)'}"></button>`).join(''); }
$('m-col').onclick = e => { const c = e.target.dataset.c; if (c === undefined) return; cur.color = +c; save(); colorRow(); tint(); };
const tint = () => { $('strip').style.background = COLORS[cur?.color || 0] || 'transparent'; };

/* ---------- จัดลำดับ ---------- */
let sorting = false;
function setSorting(v) { sorting = v; if (v) setPanel(''); $('sortbar').hidden = !v; $('nbar').hidden = v; act = pos = tgt = null; renderNote(); }
item('m-sort', () => { if (cur.blocks.length < 2) return toast('มีรายการเดียว ยังไม่ต้องจัดลำดับ'); setSorting(true); });
$('sortdone').onclick = () => setSorting(false);
function shift(id, by) {
  const i = cur.blocks.findIndex(b => b.id === id), j = i + by; if (j < 0 || j >= cur.blocks.length) return;
  const [b] = cur.blocks.splice(i, 1); cur.blocks.splice(j, 0, b); touch(); renderNote(); const el = document.querySelector(`#blocks [data-b="${id}"]`); el?.scrollIntoView({ block: 'nearest' }); el?.querySelector(`[data-mv="${by}"]`)?.focus();
}

/* ---------- ถังขยะ ---------- */
const KEEP = 30 * DAY;
function bin(n) { DB.trash = DB.trash.filter(x => x.id !== n.id); DB.trash.push({ ...n, del: Date.now() }); DB.notes = DB.notes.filter(x => x !== n); save(); }
function unbin(id) { const n = DB.trash.find(x => x.id === id); if (!n) return; DB.trash = DB.trash.filter(x => x !== n); const { del, ...o } = n; DB.notes = DB.notes.filter(x => x.id !== id).concat(o); save(); return o; }
function purge() { const k = DB.trash.length; DB.trash = DB.trash.filter(n => Date.now() - n.del < KEEP); if (DB.trash.length !== k) save(); }
let sureId = '';
function drawTrash() {
  $('trlist').innerHTML = DB.trash.slice().sort((a, b) => b.del - a.del).map(n => `<div class="trs"><b>${esc((n.title || noteText(n).replace(/\[[x ]\] /g, '').split('\n')[0] || 'ไม่มีชื่อ').slice(0, 80))}</b><span class="dimt">ลบถาวรใน ${Math.max(1, Math.ceil((KEEP - (Date.now() - n.del)) / DAY))} วัน</span><div><button class="so" data-back1="${esc(n.id)}">กู้คืน</button> <button class="bad" data-gone="${esc(n.id)}">${sureId === n.id ? 'แตะอีกครั้งเพื่อลบถาวร' : 'ลบถาวร'}</button></div></div>`).join('') || '<p class="none">ถังขยะว่าง</p>';
  $('empty').hidden = !DB.trash.length; $('empty').textContent = sureId === '*' ? 'แตะอีกครั้งเพื่อล้างทั้งหมด' : 'ล้างถังขยะ';
}
$('trlist').onclick = e => {
  const a = e.target.dataset.back1, g = e.target.dataset.gone; if (a) { unbin(a); sureId = ''; toast('กู้คืนแล้ว'); } else if (g) { if (sureId !== g) sureId = g; else { DB.trash = DB.trash.filter(n => n.id !== g); sureId = ''; save(); sweep().catch(() => {}); } } else return; drawTrash();
};
$('empty').onclick = () => { if (sureId !== '*') sureId = '*'; else { DB.trash = []; sureId = ''; save(); sweep().catch(() => {}); } drawTrash(); };

/* ---------- PIN: กันคนหยิบเครื่องมาเปิดดู ไม่ได้เข้ารหัสข้อมูล ---------- */
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), unhex = s => new Uint8Array(s.match(/../g).map(x => parseInt(x, 16)));
async function pinHash(p, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(p), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(salt), iterations: 150000 }, k, 256)); }
let locked = false, typed = '', onPin = null, away = 0, onOpen = [];
function pad(title, done, cancel) { typed = ''; onPin = done; $('lk').hidden = false; $('lkt').textContent = title; $('lkm').textContent = ''; $('lkx').hidden = !cancel; $('lkf').hidden = !locked; dots(); }
const dots = () => { const n = locked ? DB.pin?.n || 4 : Math.max(4, typed.length); $('lkd').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < typed.length ? 'on' : ''}"></i>`).join(''); $('lkok').hidden = locked || typed.length < 4; };
const closePad = () => { $('lk').hidden = true; typed = ''; onPin = null; };
let checking = false;
async function digit(d) {
  if ($('lk').hidden || checking) return; if (d === 'del') typed = typed.slice(0, -1); else if (typed.length < 6) typed += d; $('lkm').textContent = ''; dots();
  if (locked && typed.length === DB.pin.n) { checking = true; try { await onPin(typed); } finally { checking = false; } }
}
$('lkp').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map(d => d ? `<button data-d="${d}" ${d === 'del' ? 'aria-label="ลบเลข"' : ''}>${d === 'del' ? icon('back') : d}</button>` : '<span></span>').join('');
$('lkp').onclick = e => { const d = e.target.closest('[data-d]')?.dataset.d; if (d) digit(d); };
addEventListener('keydown', e => { if ($('lk').hidden) return; if (/^\d$/.test(e.key)) digit(e.key); else if (e.key === 'Backspace') digit('del'); else if (e.key === 'Enter' && !$('lkok').hidden) $('lkok').click(); });
$('lkok').onclick = () => onPin?.(typed); $('lkx').onclick = closePad;
$('lkf').onclick = () => { $('lkm').textContent = 'กู้ PIN ไม่ได้ ต้องล้างข้อมูลแอปแล้วนำเข้าจากไฟล์สำรอง บันทึกหลังสำรองครั้งล่าสุดจะหาย'; };
function lock() {
  if (!DB.pin || locked) return; locked = true; document.body.classList.add('locked'); document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.activeElement?.blur();
  pad('ใส่ PIN', async p => {
    const w = DB.pin.until - Date.now(); if (w > 0) { typed = ''; dots(); $('lkm').textContent = `ใส่ผิดหลายครั้ง รออีก ${Math.ceil(w / 1000)} วินาที`; return; }
    if (await pinHash(p, DB.pin.s) === DB.pin.h) { DB.pin.bad = 0; save(); locked = false; document.body.classList.remove('locked'); closePad(); onOpen.splice(0).forEach(f => f()); return; }
    DB.pin.bad++; if (DB.pin.bad % 5 === 0) DB.pin.until = Date.now() + 30000; await flush(); typed = ''; dots(); $('lkm').textContent = DB.pin.until > Date.now() ? 'ใส่ผิด 5 ครั้ง รอ 30 วินาที' : 'PIN ไม่ถูก ลองใหม่';
  });
}
const whenOpen = f => locked ? onOpen.push(f) : f();
document.addEventListener('visibilitychange', () => { if (document.hidden) away = Date.now(); else if (away && Date.now() - away > 60000) lock(); });
const pinUi = () => { $('pinset').textContent = DB.pin ? 'เปลี่ยน PIN' : 'ตั้ง PIN'; $('pinoff').hidden = !DB.pin; };
const askOld = next => DB.pin ? pad('ใส่ PIN เดิม', async p => { if (await pinHash(p, DB.pin.s) !== DB.pin.h) { typed = ''; dots(); $('lkm').textContent = 'PIN ไม่ถูก'; return; } next(); }, true) : next();
$('pinset').onclick = () => askOld(() => pad('ตั้ง PIN ใหม่ 4 ถึง 6 หลัก', p => pad('ใส่อีกครั้งให้ตรงกัน', async q => {
  if (p !== q) { typed = ''; dots(); $('lkm').textContent = 'ไม่ตรงกับครั้งแรก ลองใหม่'; return; }
  const s = hex(crypto.getRandomValues(new Uint8Array(16))); DB.pin = { s, h: await pinHash(p, s), n: p.length, bad: 0, until: 0 }; await flush(); closePad(); pinUi(); toast('ตั้ง PIN แล้ว จำให้ดี เพราะกู้คืนไม่ได้');
}, true), true));
$('pinoff').onclick = () => askOld(() => { DB.pin = null; save(); closePad(); pinUi(); toast('ปิด PIN แล้ว'); });

boot();
