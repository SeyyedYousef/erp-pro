/**
 * ERP PRO — App Initializer
 * Handles splash screen and bootstraps the application
 */

(function () {
    'use strict';

    // Wait for DOM + scripts to be ready
    window.addEventListener('DOMContentLoaded', function () {
        // Simulate data loading
        setTimeout(function () {
            const splash = document.getElementById('splash-screen');
            const app = document.getElementById('app-container');

            // Initialize app
            App.init();

            // Initialize Firebase Sync (runs in background, no error if not configured)
            if (window.FirebaseSync) {
                FirebaseSync.init().then(ok => {
                    if (ok && FirebaseSync.isAuthenticated()) {
                        FirebaseSync.hookIntoDb();
                    }
                }).catch(() => { });
            }

            // Fade out splash
            splash.classList.add('fade-out');
            setTimeout(function () {
                splash.style.display = 'none';
                app.classList.remove('hidden');

                // Update notification badge
                App.renderNotifications();

                // Request notification permission for PWA
                if ('Notification' in window && Notification.permission === 'default') {
                    setTimeout(() => Notification.requestPermission(), 3000);
                }

                // Handle URL deep-link if any
                const hash = window.location.hash.replace('#', '');
                const validPages = ['dashboard', 'finance', 'reports', 'inventory', 'purchase', 'crm', 'hr', 'ai', 'calendar', 'settings'];
                if (validPages.includes(hash)) {
                    App.navigateTo(hash);
                }
            }, 500);
        }, 2400);
    });

    // PWA: Register service worker for full offline capability
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('./sw.js')
                .then(reg => console.log('SW registered:', reg.scope))
                .catch(err => console.log('SW registration failed:', err));

            // Listen for Background Sync messages from SW
            navigator.serviceWorker.addEventListener('message', event => {
                if (event.data?.type === 'SYNC_QUEUE') {
                    console.log('Background Sync: Connection restored, processing queue...');
                    if (window.FirebaseSync) {
                        FirebaseSync.processSyncQueue();
                    }
                }
            });
        });
    }

    // Initialize IndexedDB (background, non-blocking)
    if (typeof DB !== 'undefined' && DB.initIDB) {
        DB.initIDB().catch(() => { });
    }

    // Handle back button
    window.addEventListener('popstate', function (e) {
        if (e.state?.page) {
            App.navigateTo(e.state.page);
        }
    });

    // Handle visibility change (refresh data when tab becomes visible)
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) {
            App.renderNotifications();
        }
    });

    // Global error handler
    window.addEventListener('error', function (e) {
        console.error('ERP Error:', e.message);
    });

    // Touch improvements
    document.addEventListener('touchstart', function () { }, { passive: true });

    // Prevent zoom on double-tap for better mobile experience
    let lastTouchEnd = 0;
    document.addEventListener('touchend', function (e) {
        const now = Date.now();
        if (now - lastTouchEnd <= 300) {
            e.preventDefault();
        }
        lastTouchEnd = now;
    }, { passive: false });

})();
