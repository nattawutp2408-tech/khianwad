// เก็บข้อมูลในเครื่อง: kv = บันทึกทั้งหมด, media = รูปและเสียง
const $ = i => document.getElementById(i);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const dbp = new Promise((ok, no) => {
  const r = indexedDB.open('khianwad', 2);
  r.onupgradeneeded = () => { for (const s of ['kv', 'media']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
  r.onblocked = () => toast('ปิดหน้าแอปเขียนวาดที่เปิดค้างในแท็บอื่นก่อน');
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
  r.onerror = () => no(r.error);
});
const tx = async (store, mode, f) => { const t = (await dbp).transaction(store, mode), q = f(t.objectStore(store)); return new Promise((ok, no) => { t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
const media = {
  put: (id, blob) => tx('media', 'readwrite', o => o.put(blob, id)),
  get: id => tx('media', 'readonly', o => o.get(id)),
  del: id => tx('media', 'readwrite', o => o.delete(id)),
  keys: () => tx('media', 'readonly', o => o.getAllKeys())
};
const urls = new Map(); // ที่อยู่ชั่วคราวของรูปและเสียงที่เปิดแล้ว
async function urlOf(id) {
  if (!urls.has(id)) { const b = await media.get(id); if (!b) return ''; urls.set(id, URL.createObjectURL(b)); }
  return urls.get(id);
}
const forgetUrl = id => { if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } };

const DB = { notes: [], words: ['เตรียม', 'ผล', 'Lab', 'cut', 'bale'], lang: 'th', speed: 'fast', since: 0, backed: 0, snooze: 0, trash: [], tpl: [], pin: null };
let saveT = 0, broken = false;
function flush() {
  clearTimeout(saveT); saveT = 0;
  return tx('kv', 'readwrite', o => o.put({ ...DB }, 'v3')).then(() => { broken = false; }, () => { if (!broken) toast('เก็บข้อมูลลงเครื่องไม่ได้ ไปที่ตั้งค่าแล้วกดสำรองข้อมูล'); broken = true; });
}
function save() { if (!saveT) saveT = setTimeout(flush, 250); }
document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) flush(); });
addEventListener('pagehide', () => { if (saveT) flush(); });

const isW = b => b && (b.k === 'text' || b.k === 'check');
const noteText = n => n.blocks.filter(isW).map(b => (b.k === 'check' ? (b.done ? '[x] ' : '[ ] ') : '') + b.text).filter(s => s.trim()).join('\n');
const newNote = () => ({ id: uid(), t: Date.now(), title: '', color: 0, tags: [], pin: false, alts: {}, wait: [], blocks: [] });

/* ไฟล์ที่นำเข้าและข้อมูลรุ่นเก่า ผ่านตัวนี้ทั้งหมด จึงรับเฉพาะรูปแบบที่รู้จัก */
const N = (v, d = 0) => Number.isFinite(+v) ? +v : d, T = v => typeof v === 'string' ? v : '', A = v => Array.isArray(v) ? v : [];
const ID = v => /^[\w-]{1,60}$/.test(v) ? v : uid();
const pts = v => A(v).map(a => A(a).slice(0, 3).map(x => N(x))).filter(a => a.length >= 2);
const cellOf = v => N(v) > 1e-7 && N(v) < 1e5 ? N(v) : 0.5;
const newDraw = () => ({ id: uid(), k: 'draw', shapes: [], cell: 0.5, unit: 'ซม.', old: false });
// old = รูปจากรุ่นก่อนที่ยังไม่ได้แยกว่าด้านไหนใส่ขนาดเอง
const drawOf = b => { const c = cellOf(b.cell); return { shapes: cleanShapes(b.shapes), cell: c, unit: ['มม.', 'ซม.', 'ม.'].includes(b.unit) ? b.unit : c < 0.5 ? 'ซม.' : 'ม.', old: b.unit ? !!b.old : true }; };
const cleanShapes = v => A(v).map((s, i) => {
  const o = { id: N(s?.id, i + 1), k: s?.k, name: T(s?.name), raw: pts(s?.raw), fix: {}, sk: !!s?.sk, area: !!s?.area };
  for (const k of Object.keys(s?.fix || {})) if (/^(w|h|\d{1,3})$/.test(k)) o.fix[k] = 1;
  if (o.k === 'rect' || o.k === 'oval') Object.assign(o, { x: N(s.x), y: N(s.y), w: Math.max(1e-3, N(s.w, 24)), h: Math.max(1e-3, N(s.h, 24)) });
  else if (['door', 'win', 'arrow', 'label'].includes(o.k)) { o.v = pts(s.v).map(a => a.slice(0, 2)).slice(0, o.k === 'label' ? 1 : 2); if (o.v.length < (o.k === 'label' ? 1 : 2)) return null; o.flip = N(s.flip) & 3; if (!o.raw.length) o.raw = o.v; }
  else if (o.k === 'poly' || o.k === 'free') { o.v = pts(s.v).map(a => a.slice(0, 2)); o.closed = !!s.closed; if (o.v.length < 2) return null; } else return null;
  return o.raw.length ? o : null;
}).filter(Boolean);
const cleanWait = v => A(v).filter(i => i?.wait).map(i => ({ st: A(i.st).map(pts).filter(s => s.length), wait: T(i.wait), lang: i.lang === 'en' ? 'en' : 'th' })).filter(i => i.st.length && i.wait);
const cleanMarks = v => A(v).map((m, i) => ({ id: N(m?.id, i + 1), k: T(m?.k), p: pts(m?.p).map(a => a.slice(0, 2)), t: T(m?.t).slice(0, 200) })).filter(m => ['dim', 'arrow', 'oval', 'text', 'pen'].includes(m.k) && m.p.length >= (m.k === 'text' || m.k === 'pen' ? 1 : 2));
function cleanNote(n) {
  const o = { ...newNote(), id: ID(n?.id), t: N(n?.t, Date.now()), title: T(n?.title) };
  if (!Array.isArray(n?.blocks)) { // รุ่น 1 และ 2
    if (T(n?.text).trim()) o.blocks.push({ id: uid(), k: 'text', text: n.text });
    const sh = cleanShapes(n?.shapes); if (sh.length) o.blocks.push({ id: uid(), k: 'draw', ...drawOf(n) });
    o.wait = cleanWait(n?.inks);
    return o;
  }
  o.tags = [...new Set(A(n.tags).map(T).map(s => s.trim()).filter(Boolean))]; o.pin = !!n.pin; o.color = [1, 2, 3, 4, 5, 6].includes(n.color) ? n.color : 0; o.wait = cleanWait(n.wait);
  for (const [k, v] of Object.entries(n.alts || {}).slice(-400)) o.alts[k] = A(v).map(T).filter(Boolean).slice(0, 8);
  o.blocks = n.blocks.map(b => {
    const id = ID(b?.id);
    if (b?.k === 'text') return { id, k: 'text', text: T(b.text) };
    if (b?.k === 'check') return { id, k: 'check', text: T(b.text), done: !!b.done };
    if (b?.k === 'img') return { id, k: 'img', m: ID(b.m), w: Math.max(0, N(b.w)), h: Math.max(0, N(b.h)), marks: cleanMarks(b.marks) };
    if (b?.k === 'audio') return { id, k: 'audio', m: ID(b.m), dur: Math.max(0, N(b.dur)) };
    if (b?.k === 'draw') return { id, k: 'draw', ...drawOf(b) };
  }).filter(Boolean);
  return o;
}
const setWords = a => { DB.words = [...new Set(a.map(w => w.trim()).filter(Boolean))].slice(0, 500); };
const cleanTpl = v => A(v).map(t => ({ id: ID(t?.id), name: T(t?.name).slice(0, 200) || 'แม่แบบ', blocks: cleanNote({ ...t, blocks: A(t?.blocks) }).blocks.filter(b => b.k !== 'img' && b.k !== 'audio') }));
async function loadAll() {
  const d = await tx('kv', 'readonly', o => o.get('v3'));
  if (d) { DB.notes = A(d.notes).map(cleanNote); setWords(A(d.words).map(T)); DB.lang = d.lang === 'en' ? 'en' : 'th'; DB.trash = A(d.trash).map(n => ({ ...cleanNote(n), del: N(n.del, Date.now()) })); DB.tpl = cleanTpl(d.tpl); DB.pin = /^[0-9a-f]{32}$/.test(d.pin?.s) && /^[0-9a-f]{64}$/.test(d.pin?.h) ? { s: d.pin.s, h: d.pin.h, n: N(d.pin.n, 4), bad: N(d.pin.bad), until: N(d.pin.until) } : null; DB.speed = ['fast', 'mid', 'slow'].includes(d.speed) ? d.speed : 'fast'; for (const k of ['since', 'backed', 'snooze']) DB[k] = N(d[k]); if (!DB.since) { DB.since = Date.now(); save(); } return; }
  DB.since = Date.now();
  const old = await tx('kv', 'readonly', o => o.get('all')); // ของเดิมเก็บไว้ที่เดิม ไม่ลบ
  if (old) { DB.notes = A(old.notes).map(cleanNote).filter(n => n.title || n.blocks.length); if (old.words) setWords(DB.words.concat(A(old.words).map(T))); }
  else DB.notes = [{ ...newNote(), title: 'ลองใช้แอป', blocks: [
    { id: uid(), k: 'text', text: 'แตะคำไหนก็ได้เพื่อแก้' }, { id: uid(), k: 'check', text: 'กด เขียน แล้วเขียนด้วยนิ้ว', done: false }, { id: uid(), k: 'check', text: 'กด พูด แล้วพูดให้เป็นข้อความ', done: false },
    { ...newDraw(), cell: 0.3, shapes: [{ id: 1, k: 'rect', x: 48, y: 48, w: 96, h: 48, name: 'ตัวอย่าง', fix: { w: 1, h: 1 }, raw: [[48, 48], [144, 48], [144, 96], [48, 96], [48, 48]] }] }] }];
  save();
}
async function sweep() { // ลบรูปและเสียงที่ไม่มีบันทึกไหนใช้แล้ว
  const used = new Set(DB.notes.concat(DB.trash).flatMap(n => n.blocks.map(b => b.m)));
  for (const k of await media.keys()) if (!used.has(k)) await media.del(k);
}

/* สำรองและนำเข้า */
const toData = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
function fromData(s) {
  const m = /^data:(image\/(?:jpeg|png|webp)|audio\/(?:webm|mp4|ogg|mpeg))(?:;[^,;]*)*;base64,([A-Za-z0-9+/=]+)$/.exec(T(s)); if (!m) return null;
  const b = atob(m[2]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return new Blob([u], { type: m[1] });
}
async function backupBlob() {
  const parts = [`{"app":"khianwad","v":3,"words":${JSON.stringify(DB.words)},"tpl":${JSON.stringify(DB.tpl)},"notes":${JSON.stringify(DB.notes)},"media":{`]; let c = '';
  for (const b of DB.notes.flatMap(n => n.blocks)) if (b.m) { const m = await media.get(b.m); if (m) { parts.push(new Blob([`${c}${JSON.stringify(b.m)}:${JSON.stringify(await toData(m))}`])); c = ','; } }
  parts.push('}}'); return new Blob(parts, { type: 'application/json' });
}
async function restore(file) {
  const d = JSON.parse(await file.text()); if (d?.app !== 'khianwad' || !Array.isArray(d.notes)) throw new Error('not a backup');
  let add = 0, upd = 0;
  for (const n of d.notes.map(cleanNote)) {
    const i = DB.notes.findIndex(x => x.id === n.id); if (i >= 0 && DB.notes[i].t >= n.t) continue;
    for (const b of n.blocks) if (b.m) { const m = fromData(d.media?.[b.m]); if (m) { await media.put(b.m, m); forgetUrl(b.m); } }
    DB.trash = DB.trash.filter(x => x.id !== n.id); if (i < 0) { DB.notes.push(n); add++; } else { DB.notes[i] = n; upd++; }
  }
  for (const t of cleanTpl(d.tpl)) if (!DB.tpl.some(x => x.id === t.id)) DB.tpl.push(t);
  setWords(DB.words.concat(A(d.words).map(T))); save(); return { add, upd };
}
async function give(files) { // แชร์ถ้าเครื่องรองรับ ไม่งั้นดาวน์โหลด
  if (navigator.canShare?.({ files }) && matchMedia('(pointer:coarse)').matches) {
    try { await navigator.share({ files }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  return true;
}
const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; };

let toastT = 0;
function toast(msg, undo) {
  const t = $('toast'); clearTimeout(toastT); t.textContent = msg; t.hidden = false;
  if (undo) { const b = document.createElement('button'); b.textContent = 'เลิกทำ'; b.onclick = () => { t.hidden = true; undo(); }; t.append(b); }
  toastT = setTimeout(() => { t.hidden = true; }, undo ? 7000 : 3500);
}
