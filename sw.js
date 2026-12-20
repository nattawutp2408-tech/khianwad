// แก้ไฟล์ใดก็ตามแล้วต้องเปลี่ยนเลขรุ่นนี้ มือถือจึงจะโหลดของใหม่
const V = 'khianwad-3';
const FILES = ['./', 'index.html', 'app.js', 'shapes.js', 'reader.js', 'store.js', 'draw.js', 'voice.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mask.png',
  ...['thai', 'latin'].flatMap(s => [400, 500, 700].map(w => `font-${s}-${w}.woff2`))];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('khianwad-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
