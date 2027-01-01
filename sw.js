// 타임박스 서비스 워커: 오프라인에서도 열리게 + 알림 누르면 앱 열기
const CACHE = 'timebox-v11';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'textures/fiber.webp', 'textures/ink.webp'];
// 글꼴은 커서 따로 보관: 앱 버전이 바뀌어도 다시 받지 않음 (글꼴 파일을 바꾸면 번호 올리기)
const FONT_CACHE = 'timebox-fonts-v1';
const CORE_FONTS = ['fonts/NanumBrushScript-Regular.woff2', 'fonts/SongMyung-Regular.woff2',
  'fonts/GowunBatang-Regular.woff2', 'fonts/GowunBatang-Bold.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => caches.open(FONT_CACHE)).then(c => Promise.all(CORE_FONTS.map(async u => { if (!await c.match(u)) await c.add(u); })).catch(() => {}))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FONT_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 앱 파일: 네트워크 먼저(최신 반영), 안 되면 저장본 / 글꼴: 저장본 먼저
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isFont = url.pathname.endsWith('.woff2');

  if (isFont) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(FONT_CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {   // 휴대폰 HTTP 캐시 무시, 항상 서버에 최신 확인
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then(hit => hit || caches.match('index.html'))));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
