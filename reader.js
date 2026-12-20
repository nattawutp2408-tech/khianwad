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
      language: lang, max_num_results: 10, max_completions: 0 }] })
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const a = await r.json();
  if (a[0] !== 'SUCCESS') throw new Error(String(a[0]));
  return [...new Set((a[1]?.[0]?.[1] || []).map(x => String(x).trim()))].filter(Boolean);
}

/* ---------- แยกบรรทัดและคำก่อนส่งอ่าน ---------- */
const span = (st, i) => { const v = st.flatMap(s => s.map(p => p[i])); return [Math.min(...v), Math.max(...v)]; };
const mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
function splitInk(strokes) {
  const b = strokes.map(s => { const [l, r] = span([s], 0), [t, d] = span([s], 1); return { s, l, r, t, d, h: d - t, w: r - l }; });
  const tall = b.map(x => x.h), top = Math.max(...tall), H = mid(tall.filter(h => h > top * 0.35)) || 1;
  // บรรทัดใหม่ = เส้นตัวใหญ่ที่เริ่มใต้ตัวอักษรเดิมทั้งเส้น ส่วนสระและวรรณยุกต์เล็ก ๆ อยู่กับบรรทัดที่ใกล้ที่สุด
  const lines = [];
  for (const x of b) {
    const L = lines[lines.length - 1], big = x.h > H * 0.45;
    const base = L && mid((L.filter(y => y.h > H * 0.45).length ? L.filter(y => y.h > H * 0.45) : L).map(y => y.d));
    if (!L || (big && x.t > base - H * 0.15)) { lines.push([x]); continue; }
    const c = (x.t + x.d) / 2, far = l => { const t = Math.min(...l.map(y => y.t)), d = Math.max(...l.map(y => y.d)); return c < t ? t - c : c > d ? c - d : 0; };
    let to = L; if (far(L) > H * 0.9) for (const l of lines) if (far(l) < far(to)) to = l;
    to.push(x);
  }
  const out = [];
  lines.forEach((l, n) => {
    l.sort((a, c) => a.l - c.l);
    let g = [];
    for (const x of l) {
      const G = g[g.length - 1];
      if (G && x.l - G.r < H * 0.6) { G.b.push(x); G.r = Math.max(G.r, x.r); } else g.push({ b: [x], l: x.l, r: x.r, gap: G ? x.l - G.r : 0 });
    }
    for (let i = 0; i < g.length && g.length > 1;) { // เส้นผอมโดด ๆ เช่น า หรือ เ ให้อยู่กับคำที่ใกล้กว่า
      if (g[i].r - g[i].l > H * 0.3) { i++; continue; }
      const pre = i ? g[i].gap : 1e9, nxt = g[i + 1] ? g[i + 1].gap : 1e9, a = pre <= nxt ? i - 1 : i;
      if (Math.min(pre, nxt) > H * 1.3) { i++; continue; }
      g.splice(a, 2, { b: g[a].b.concat(g[a + 1].b), l: g[a].l, r: Math.max(g[a].r, g[a + 1].r), gap: g[a].gap }); i = a;
    }
    const at = new Map(b.map((x, i) => [x, i]));
    g.forEach((w, i) => out.push({ st: w.b.sort((a, c) => at.get(a) - at.get(c)).map(x => x.s), line: i === 0 && n > 0, gap: w.gap / H }));
  });
  return out;
}
// เลื่อนคำอ่านที่ตรงกับคำที่ใช้บ่อยขึ้นมาก่อน
function rank(opts, words) {
  const score = (o, i) => words.reduce((m, w) => {
    if (o.toLowerCase() === w.toLowerCase()) return Math.max(m, w.length > 2 ? 9 : 5);
    return /[ก-๙]/.test(w) && w.length > 2 && o.includes(w) ? Math.max(m, 3) : m;
  }, 0) - i;
  return [...new Set(opts.map((o, i) => [words.find(w => w.toLowerCase() === o.toLowerCase()) || o, score(o, i)]).sort((a, c) => c[1] - a[1]).map(x => x[0]))];
}
const TH = /[ก-๙]/, NUM = /[0-9๐-๙]/;
function joiner(a, b, w) { // ไทยติดไทยไม่เว้น เลขติดเลขในบรรทัดเดียวกันไม่เว้น
  if (!a) return '';
  const x = a[a.length - 1], y = b[0];
  return NUM.test(x) && NUM.test(y) ? (w.line || w.gap > 1.3 ? ' ' : '') : TH.test(x) && TH.test(y) ? '' : ' ';
}
const joinWords = segs => segs.reduce((t, w) => t + joiner(t, w.now, w) + w.now, '');
async function readWords(strokes, lang, words) {
  const parts = splitInk(strokes);
  const got = await Promise.all(parts.map(w => {
    const [l, r] = span(w.st, 0), [t, d] = span(w.st, 1);
    return readInk(w.st.map(s => s.map(p => [p[0] - l + 10, p[1] - t + 10, p[2] || 0])), lang, [r - l + 20, d - t + 20]);
  }));
  return parts.map((w, i) => { const opts = rank(got[i], words); return { line: w.line, gap: w.gap, opts, now: opts[0] }; }).filter(w => w.now);
}
if (typeof module !== 'undefined') module.exports = { splitInk, rank, joinWords };
