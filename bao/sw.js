// 버전은 mk.py가 파일 내용으로 자동 생성
const V = '978484d7d2', CACHE = 'bao-' + V;
const FILES = ['./', './index.html', './game.js?v=' + V, './three.min.js', './jua.woff2', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('bao-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {               // 화면: 새 버전 우선, 인터넷이 없으면 저장본
    e.respondWith(fetch(r).then(n => {
      if (n.ok) { const copy = n.clone(); e.waitUntil(caches.open(CACHE).then(async c => {
        await c.put('./index.html', copy);     // 다른 앱이 저장본을 지웠어도 다시 채우기
        for (const f of FILES.slice(2)) if (!await c.match(f)) await c.add(f).catch(() => {});
      })); }
      return n;
    }).catch(() => caches.open(CACHE).then(c => c.match('./index.html'))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(r).then(m => m || fetch(r).then(n => { if (n.ok) c.put(r, n.clone()); return n; }))));
});
