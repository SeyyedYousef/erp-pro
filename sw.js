/**
 * ERP PRO — Service Worker
 * Enables full offline functionality (PWA) + Push Notifications
 */

const CACHE_NAME = 'erp-pro-v6';
const ASSETS = [
    './',
    './index.html',
    './css/main.css',
    './css/components.css',
    './css/modules.css',
    './css/animations.css',
    './js/db.js',
    './js/app.js',
    './js/firebase-sync.js',
    './js/modules/auth.js',
    './js/modules/search.js',
    './js/modules/dashboard.js',
    './js/modules/finance.js',
    './js/modules/reports.js',
    './js/modules/inventory.js',
    './js/modules/purchase.js',
    './js/modules/crm.js',
    './js/modules/hr.js',
    './js/modules/ai.js',
    './js/modules/calendar.js',
    './js/modules/settings.js',
    './js/init.js',
];

// Install — cache all assets
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
    );
    self.skipWaiting();
});

// Activate — clean old caches
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
        )
    );
    self.clients.claim();
});

// Fetch — network-first, fallback to cache
self.addEventListener('fetch', event => {
    if (event.request.url.startsWith(self.location.origin)) {
        event.respondWith(
            fetch(event.request).then(response => {
                const clone = response.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
                return response;
            }).catch(() => caches.match(event.request).then(cached => cached || caches.match('./index.html')))
        );
    }
});

// Push Notification handler
self.addEventListener('push', event => {
    const data = event.data ? event.data.json() : { title: 'ERP Pro', body: 'اعلان جدید' };
    event.waitUntil(
        self.registration.showNotification(data.title || 'ERP Pro', {
            body: data.body || '',
            icon: data.icon || './manifest-icon-192.png',
            badge: './manifest-icon-192.png',
            dir: 'rtl',
            lang: 'fa',
            vibrate: [200, 100, 200],
            data: data.url || '/',
        })
    );
});

// Notification click handler
self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(
        clients.matchAll({ type: 'window' }).then(clientList => {
            if (clientList.length > 0) {
                clientList[0].focus();
                return clientList[0].navigate(event.notification.data || '/');
            }
            return clients.openWindow(event.notification.data || '/');
        })
    );
});

// Background Sync Handler — process pending queue when connection restores
self.addEventListener('sync', event => {
    if (event.tag === 'erp-sync-queue') {
        event.waitUntil(
            clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
                clientList.forEach(client => {
                    client.postMessage({
                        type: 'SYNC_QUEUE',
                        message: 'Connection restored — processing sync queue',
                    });
                });
            })
        );
    }
});

// Listen for skip waiting message
self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

