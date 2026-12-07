const CACHE_NAME = 'mohp-emergency-v2';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  if (req.url.includes('firestore.googleapis.com') || req.url.includes('firebase') || req.url.includes('gstatic.com')) {
    return;
  }

  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req))
  );
});

// استقبال إشعارات الدفع في الخلفية (عند ربط Firebase Cloud Messaging)
self.addEventListener('push', (event) => {
  let data = {
    title: '🚨 بلاغ طوارئ عاجل',
    body: 'ورد بلاغ جديد في منظومة الطوارئ المركزية',
    url: './index.html'
  };
  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed, ...(parsed.notification || {}) };
    } catch (_) {
      data.body = event.data.text();
    }
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      requireInteraction: true,
      renotify: true,
      tag: 'emergency-push',
      vibrate: [500, 200, 500, 200, 700],
      data: { url: data.url || './index.html' }
    })
  );
});

// فتح البلاغ مباشرة عند الضغط على الإشعار
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || './index.html';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return clients.openWindow(targetUrl);
    })
  );
});
