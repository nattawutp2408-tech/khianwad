// ตัวอ่านลายมือ: ส่งลายเส้นไปที่บริการของ Google Input Tools (ไม่ใช่ API ทางการ)
// ถ้าวันหนึ่งใช้ไม่ได้ เปลี่ยนเฉพาะไฟล์นี้ ขอแค่ readInk คืนรายการคำเรียงจากน่าจะใช่ที่สุด
const READER_URLS = ['https://www.google.com/inputtools/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8', 'https://inputtools.google.com/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8'];
async function readInk(strokes, lang, size) { // ทางแรกต่อไม่ได้ให้ลองทางสำรอง
  try { return await askReader(READER_URLS[0], strokes, lang, size); } catch { return askReader(READER_URLS[1], strokes, lang, size); }
}
async function askReader(url, strokes, lang, [width, height]) {
  const r = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(12000),
    body: JSON.stringify({ options: 'enable_pre_space', requests: [{
      writing_guide: { writing_area_width: width, writing_area_height: height },
      ink: strokes.map(s => [s.map(p => p[0]), s.map(p => p[1]), s.map(p => p[2] || 0)]),
      language: lang, max_num_results: 6, max_completions: 0 }] })
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const a = await r.json();
  if (a[0] !== 'SUCCESS') throw new Error(String(a[0]));
  return [...new Set((a[1]?.[0]?.[1] || []).map(x => String(x).trim()))].filter(Boolean);
}
