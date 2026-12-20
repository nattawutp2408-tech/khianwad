// แก้ไฟล์ใดก็ตามแล้วต้องเปลี่ยนเลขรุ่นนี้ มือถือจึงจะโหลดของใหม่
const V = 'khianwad-6';
const FILES = ['./', 'index.html', 'app.js', 'shapes.js', 'reader.js', 'store.js', 'draw.js', 'voice.js', 'photo.js', 'extras.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mask.png',
  ...['thai', 'latin'].flatMap(s => [400, 500, 700].map(w => `font-${s}-${w}.woff2`))];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('khianwad-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// รับรูปหรือข้อความที่แชร์มาจากแอปอื่น พักไว้ให้หน้าแอปเปิดอ่าน
async function shared(req) {
  try {
    const d = await req.formData(), c = await caches.open('kw-share'); for (const k of await c.keys()) await c.delete(k);
    await c.put('info', new Response(JSON.stringify({ title: d.get('title') || '', text: d.get('text') || '', url: d.get('url') || '' })));
    let n = 0; for (const f of d.getAll('photos')) if (f.size && f.type.startsWith('image/')) await c.put(`file-${n++}`, new Response(f, { headers: { 'Content-Type': f.type } }));
  } catch { /* หน้าแอปจะแจ้งเองว่าไม่มีข้อมูล */ }
  return Response.redirect('./?go=share', 303);
}
self.addEventListener('fetch', e => {
  if (e.request.method === 'POST' && new URL(e.request.url).pathname.endsWith('/share') && new URL(e.request.url).origin === location.origin) return e.respondWith(shared(e.request));
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
