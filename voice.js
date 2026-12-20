// เสียง: พูดเป็นข้อความ (Chrome ส่งเสียงไปแปลงที่เซิร์ฟเวอร์) และอัดเสียงเก็บในเครื่อง
const SR = self.SpeechRecognition || self.webkitSpeechRecognition;
let vmode = 'text', ear = null, rec = null, wake = null;
const vsay = t => { $('vmsg').textContent = t; };
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function vui() {
  const on = !!(ear || rec); $('mic').classList.toggle('live', on); $('mic').innerHTML = icon(on ? 'stop' : 'mic'); $('mic').setAttribute('aria-label', on ? 'หยุด' : 'เริ่ม');
  document.querySelectorAll('[data-vm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vm === vmode));
  if (!on) vsay(vmode === 'text' ? 'แตะไมค์แล้วพูด ข้อความจะขึ้นในบันทึก' : 'แตะไมค์เพื่ออัดเสียงเก็บไว้ฟัง');
}
function listen() {
  if (!SR) return vsay('เบราว์เซอร์นี้แปลงเสียงเป็นข้อความไม่ได้ ใช้ อัดเสียงเก็บ แทนได้');
  if (!navigator.onLine) return vsay('พูดเป็นข้อความต้องใช้เน็ต ตอนนี้ใช้ อัดเสียงเก็บ ได้');
  const me = ear = { heard: Date.now(), quick: 0 }; commit();
  const go = () => { // Chrome หยุดฟังเองเป็นพัก ๆ จึงเริ่มใหม่จนกว่าจะกดหยุด
    const r = me.r = new SR(), t0 = Date.now(); let got = false, bad = '';
    r.lang = DB.lang === 'th' ? 'th-TH' : 'en-US'; r.interimResults = true; r.continuous = false;
    r.onresult = e => { if (ear !== me && !me.ending) return; const t = [...e.results].map(x => x[0].transcript).join('').trim(); if (t) { got = true; me.heard = Date.now(); setDraft(t); } };
    r.onerror = e => { bad = e.error; };
    r.onend = () => {
      if (draft) commit();
      if (me.ending) { if (!ear) vui(); return; }
      if (ear !== me) return;
      const stop = { 'not-allowed': 'ยังไม่ได้อนุญาตไมค์ เปิดสิทธิ์ไมโครโฟนให้แอปก่อน', 'service-not-allowed': 'เครื่องนี้ไม่ให้ใช้ตัวแปลงเสียง ใช้ อัดเสียงเก็บ แทนได้', network: 'ต่อกับตัวแปลงเสียงไม่ได้ ลองใหม่อีกครั้ง', 'audio-capture': 'ไม่พบไมโครโฟน', 'language-not-supported': 'ตัวแปลงเสียงไม่รองรับภาษานี้' }[bad];
      me.quick = !got && Date.now() - t0 < 600 ? me.quick + 1 : 0;
      if (stop || me.quick > 3 || Date.now() - me.heard > 45000) { ear = null; vui(); vsay(stop || (me.quick > 3 ? 'ตัวแปลงเสียงไม่ตอบ ลองใหม่อีกครั้ง' : 'ไม่ได้ยินเสียงสักพัก จึงหยุดฟังให้ แตะไมค์เพื่อพูดต่อ')); return; }
      setTimeout(() => { if (ear === me) go(); }, 150);
    };
    try { r.start(); } catch { ear = null; vui(); vsay('เปิดไมค์ไม่ได้ ลองใหม่อีกครั้ง'); }
  };
  go(); vui(); vsay('กำลังฟัง พูดได้เลย แตะเพื่อหยุด');
}
async function record() {
  if (!navigator.mediaDevices?.getUserMedia || !self.MediaRecorder) return vsay('เบราว์เซอร์นี้อัดเสียงไม่ได้');
  const note = cur; let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return vsay(e.name === 'NotFoundError' ? 'ไม่พบไมโครโฟน' : 'ยังไม่ได้อนุญาตไมค์ เปิดสิทธิ์ไมโครโฟนให้แอปก่อน'); }
  if (cur !== note || rec || panel !== 'voice') return stream.getTracks().forEach(t => t.stop());
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  const m = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 }), chunks = [], t0 = Date.now();
  const b = { id: uid(), k: 'audio', m: uid(), dur: 0 }, blob = () => new Blob(chunks, { type: (m.mimeType || 'audio/webm').split(';')[0] });
  let kept = 0;
  const keep = async () => { b.dur = (Date.now() - t0) / 1000; try { await media.put(b.m, blob()); forgetUrl(b.m); save(); } catch { toast('ที่เก็บในเครื่องเต็ม เสียงอาจบันทึกไม่ครบ'); } };
  const me = rec = { m, stop: () => { if (m.state !== 'inactive') m.stop(); } };
  m.ondataavailable = e => { if (e.data.size) chunks.push(e.data); if (m.state !== 'inactive' && Date.now() - kept > 10000) { kept = Date.now(); keep(); } }; // เก็บเป็นระยะ กันแอปถูกปิดกลางคัน
  const tick = setInterval(() => vsay(`กำลังอัด ${clock((Date.now() - t0) / 1000)} แตะเพื่อหยุด`), 500);
  m.onstop = async () => { clearInterval(tick); stream.getTracks().forEach(t => t.stop()); wake?.release?.(); wake = null; if (rec === me) rec = null; await keep(); if (cur === note) { renderNote(); vui(); vsay(`เก็บเสียง ${clock(b.dur)} แล้ว`); } };
  stream.getTracks()[0].onended = me.stop;
  addBlock(b); m.start(1000); vui(); navigator.wakeLock?.request('screen').then(w => { if (rec === me) wake = w; else w.release(); }, () => {});
}
function hush() { if (ear) { const e = ear; ear = null; e.ending = true; try { e.r.stop(); } catch {} } rec?.stop(); }
$('mic').onclick = () => { if (ear || rec) { const t = !!ear; hush(); if (t) vui(); } else vmode === 'text' ? listen() : record(); };
document.querySelectorAll('[data-vm]').forEach(b => b.onclick = () => { hush(); vmode = b.dataset.vm; vui(); });

const player = new Audio(); let playing = null;
player.onended = player.onpause = player.onplay = player.ontimeupdate = () => drawPlayer();
function drawPlayer() {
  const el = playing && document.querySelector(`[data-b="${playing.id}"]`); if (!el) return;
  el.querySelector('[data-play]').innerHTML = icon(player.paused ? 'play' : 'pause');
  el.querySelector('.tm').textContent = `${clock(player.currentTime)} / ${clock(playing.dur)}`; const r = el.querySelector('input'); if (document.activeElement !== r) r.value = player.currentTime;
}
async function play(b) {
  if (playing?.id === b.id && player.src) { player.paused ? player.play().catch(() => toast('เล่นเสียงไม่ได้')) : player.pause(); return; }
  player.pause(); if (playing) { const o = playing; playing = null; renderBlock(o.id); }
  const u = await urlOf(b.m); if (!u) return toast('ไม่พบไฟล์เสียงนี้'); playing = b; player.src = u; player.play().catch(() => toast('เล่นเสียงไม่ได้'));
}
