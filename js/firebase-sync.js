/**
 * ERP PRO — Firebase Configuration & Sync Engine
 * Offline-First architecture with Firebase Firestore cloud sync
 * 
 * HOW TO SETUP:
 * 1. Go to https://console.firebase.google.com
 * 2. Create a new project (e.g. "erp-pro")
 * 3. Enable Firestore Database (Start in test mode)
 * 4. Enable Authentication → Email/Password
 * 5. Go to Project Settings → Your Apps → Web App
 * 6. Copy the firebaseConfig object below
 */

const FirebaseSync = (() => {
    'use strict';

    // ══════════════════════════════════════════════════
    // 🔧 YOUR FIREBASE CONFIG — PASTE HERE
    // ══════════════════════════════════════════════════
    const FIREBASE_CONFIG = {
        apiKey: "",
        authDomain: "",
        projectId: "",
        storageBucket: "",
        messagingSenderId: "",
        appId: ""
    };
    // ══════════════════════════════════════════════════

    let firebaseApp = null;
    let db = null;
    let auth = null;
    let currentUser = null;
    let isOnline = navigator.onLine;
    let syncQueue = [];
    let syncInProgress = false;
    let lastSyncTime = null;
    let listeners = [];
    let initialized = false;

    // ── Status ──
    const STATUS = {
        OFFLINE: 'offline',
        SYNCING: 'syncing',
        SYNCED: 'synced',
        ERROR: 'error',
        NOT_CONFIGURED: 'not_configured',
    };
    let currentStatus = STATUS.NOT_CONFIGURED;

    // ══════════════════════════════════════════════════
    // INITIALIZATION
    // ══════════════════════════════════════════════════

    async function init() {
        if (!FIREBASE_CONFIG.apiKey) {
            console.log('Firebase: Not configured — running in offline-only mode');
            currentStatus = STATUS.NOT_CONFIGURED;
            notifyListeners();
            return false;
        }

        try {
            // Dynamically load Firebase SDK from CDN
            if (!window.firebase) {
                await loadScript('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
                await loadScript('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore-compat.js');
                await loadScript('https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js');
            }

            firebaseApp = firebase.initializeApp(FIREBASE_CONFIG);
            db = firebase.firestore();
            auth = firebase.auth();

            // Enable offline persistence
            await db.enablePersistence({ synchronizeTabs: true }).catch(err => {
                if (err.code === 'failed-precondition') {
                    console.warn('Firebase: Multiple tabs open, persistence only in one tab');
                } else if (err.code === 'unimplemented') {
                    console.warn('Firebase: Persistence not supported in this browser');
                }
            });

            // Monitor auth state
            auth.onAuthStateChanged(user => {
                currentUser = user;
                if (user) {
                    console.log('Firebase: Logged in as', user.email);
                    loadSyncQueue();
                    startRealtimeSync();
                }
                notifyListeners();
            });

            // Monitor online/offline
            window.addEventListener('online', () => {
                isOnline = true;
                processSyncQueue();
                notifyListeners();
            });
            window.addEventListener('offline', () => {
                isOnline = false;
                currentStatus = STATUS.OFFLINE;
                notifyListeners();
            });

            initialized = true;
            currentStatus = isOnline ? STATUS.SYNCED : STATUS.OFFLINE;
            notifyListeners();
            console.log('Firebase: Initialized successfully ✅');
            return true;
        } catch (err) {
            console.error('Firebase: Init failed', err);
            currentStatus = STATUS.ERROR;
            notifyListeners();
            return false;
        }
    }

    function loadScript(src) {
        return new Promise((resolve, reject) => {
            if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
            const s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }

    // ══════════════════════════════════════════════════
    // AUTHENTICATION
    // ══════════════════════════════════════════════════

    async function signUp(email, password, displayName) {
        if (!auth) throw new Error('Firebase not initialized');
        const cred = await auth.createUserWithEmailAndPassword(email, password);
        await cred.user.updateProfile({ displayName });
        return cred.user;
    }

    async function signIn(email, password) {
        if (!auth) throw new Error('Firebase not initialized');
        const cred = await auth.signInWithEmailAndPassword(email, password);
        return cred.user;
    }

    async function signOut() {
        if (!auth) return;
        await auth.signOut();
        currentUser = null;
    }

    function getUser() { return currentUser; }
    function isAuthenticated() { return currentUser !== null; }

    // ══════════════════════════════════════════════════
    // SYNC ENGINE — Offline-First with Change Queue
    // ══════════════════════════════════════════════════

    /**
     * Save data locally AND queue for cloud sync
     * @param {string} table - Collection name (e.g. 'invoices')
     * @param {string} action - 'insert', 'update', 'delete'
     * @param {object} data - The record data
     * @param {string} companyId - Company ID
     */
    function queueChange(table, action, data, companyId) {
        const change = {
            id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
            table,
            action,
            data: { ...data },
            companyId,
            timestamp: new Date().toISOString(),
            synced: false,
        };

        syncQueue.push(change);
        saveSyncQueue();

        // Try to sync immediately if online
        if (isOnline && initialized && currentUser) {
            processSyncQueue();
        }
    }

    async function processSyncQueue() {
        if (syncInProgress || !isOnline || !db || !currentUser) return;
        syncInProgress = true;
        currentStatus = STATUS.SYNCING;
        notifyListeners();

        const pending = syncQueue.filter(c => !c.synced);
        let successCount = 0;

        for (const change of pending) {
            try {
                const collectionPath = `users/${currentUser.uid}/companies/${change.companyId}/${change.table}`;
                const ref = db.collection(collectionPath);

                switch (change.action) {
                    case 'insert':
                        await ref.doc(change.data.id).set({
                            ...change.data,
                            _syncedAt: firebase.firestore.FieldValue.serverTimestamp(),
                        });
                        break;
                    case 'update':
                        await ref.doc(change.data.id).update({
                            ...change.data,
                            _syncedAt: firebase.firestore.FieldValue.serverTimestamp(),
                        });
                        break;
                    case 'delete':
                        await ref.doc(change.data.id).delete();
                        break;
                }

                change.synced = true;
                successCount++;
            } catch (err) {
                console.error(`Firebase sync error (${change.table}):`, err);
                // Keep in queue for retry
            }
        }

        // Clean synced items
        syncQueue = syncQueue.filter(c => !c.synced);
        saveSyncQueue();

        lastSyncTime = new Date().toISOString();
        localStorage.setItem('erp_last_sync', lastSyncTime);

        syncInProgress = false;
        currentStatus = syncQueue.length === 0 ? STATUS.SYNCED : STATUS.ERROR;
        notifyListeners();

        if (successCount > 0) {
            console.log(`Firebase: Synced ${successCount} changes ✅`);
        }
    }

    // ── Realtime Sync (pull changes from cloud with LWW Conflict Resolution) ──
    let unsubscribers = [];

    function startRealtimeSync() {
        if (!db || !currentUser) return;
        stopRealtimeSync();

        const tables = ['invoices', 'transactions', 'products', 'customers', 'employees', 'tasks',
            'checks', 'cash_accounts', 'accounts', 'stock_movements', 'leads',
            'purchase_orders', 'leaves', 'shifts', 'piece_rates'];

        const companyId = DB.Companies.getCurrent()?.id;
        if (!companyId) return;

        tables.forEach(table => {
            const collectionPath = `users/${currentUser.uid}/companies/${companyId}/${table}`;
            try {
                const unsub = db.collection(collectionPath)
                    .orderBy('_syncedAt', 'desc')
                    .limit(100)
                    .onSnapshot(snapshot => {
                        snapshot.docChanges().forEach(change => {
                            const remoteData = { id: change.doc.id, ...change.doc.data() };
                            delete remoteData._syncedAt;

                            if (change.type === 'added' || change.type === 'modified') {
                                // ── Last-Write-Wins Conflict Resolution ──
                                const localRecord = DB.getById(table, remoteData.id, companyId);

                                if (!localRecord) {
                                    // No local record — accept remote
                                    DB.insert(table, remoteData, companyId);
                                } else {
                                    // Compare versions
                                    const localVersion = localRecord._v || 0;
                                    const remoteVersion = remoteData._v || 0;

                                    if (remoteVersion > localVersion) {
                                        // Remote is newer — accept
                                        DB.update(table, remoteData.id, remoteData, companyId);
                                    } else if (remoteVersion === localVersion) {
                                        // Same version — compare timestamps (Last-Write-Wins)
                                        const localTime = new Date(localRecord.updatedAt || 0).getTime();
                                        const remoteTime = new Date(remoteData.updatedAt || 0).getTime();
                                        if (remoteTime > localTime) {
                                            DB.update(table, remoteData.id, remoteData, companyId);
                                        }
                                        // else: local is newer, keep local
                                    }
                                    // remoteVersion < localVersion: local is newer, keep local
                                }
                            } else if (change.type === 'removed') {
                                DB.remove(table, remoteData.id, companyId);
                            }
                        });
                    }, err => {
                        console.error(`Realtime sync error (${table}):`, err);
                    });
                unsubscribers.push(unsub);
            } catch (e) {
                // Collection may not exist yet, that's OK
            }
        });
    }

    function stopRealtimeSync() {
        unsubscribers.forEach(fn => fn());
        unsubscribers = [];
    }

    // ── Background Sync via Service Worker ──
    function registerBackgroundSync() {
        if ('serviceWorker' in navigator && 'SyncManager' in window) {
            navigator.serviceWorker.ready.then(reg => {
                return reg.sync.register('erp-sync-queue');
            }).then(() => {
                console.log('Background Sync: Registered ✅');
            }).catch(err => {
                console.warn('Background Sync: Registration failed', err);
            });
        }
    }

    // Register background sync when going offline with pending changes
    window.addEventListener('offline', () => {
        if (syncQueue.filter(c => !c.synced).length > 0) {
            registerBackgroundSync();
        }
    });

    // ── Full Sync (upload all local data) ──
    async function fullSync() {
        if (!db || !currentUser) {
            throw new Error('لطفاً ابتدا وارد حساب Firebase شوید');
        }

        const companyId = DB.Companies.getCurrent()?.id;
        if (!companyId) throw new Error('شرکتی انتخاب نشده');

        currentStatus = STATUS.SYNCING;
        notifyListeners();

        const tables = ['invoices', 'transactions', 'products', 'customers', 'employees',
            'tasks', 'checks', 'cash_accounts', 'accounts', 'stock_movements',
            'leads', 'purchase_orders', 'leaves', 'piece_rates', 'piece_work_logs',
            'shift_work_logs', 'shifts', 'equipment', 'bom'];

        let totalRecords = 0;

        for (const table of tables) {
            const records = DB.getAll(table, companyId);
            if (records.length === 0) continue;

            const collectionPath = `users/${currentUser.uid}/companies/${companyId}/${table}`;
            const batch = db.batch();

            records.forEach(record => {
                const ref = db.collection(collectionPath).doc(record.id);
                batch.set(ref, {
                    ...record,
                    _syncedAt: firebase.firestore.FieldValue.serverTimestamp(),
                }, { merge: true });
                totalRecords++;
            });

            await batch.commit();
        }

        // Also sync company info
        await db.collection(`users/${currentUser.uid}/companies`).doc(companyId).set({
            ...DB.Companies.getById(companyId),
            _syncedAt: firebase.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });

        lastSyncTime = new Date().toISOString();
        localStorage.setItem('erp_last_sync', lastSyncTime);
        currentStatus = STATUS.SYNCED;
        notifyListeners();

        return totalRecords;
    }

    // ── Sync Queue Persistence ──
    function saveSyncQueue() {
        try {
            localStorage.setItem('erp_sync_queue', JSON.stringify(syncQueue));
        } catch (e) { /* queue too large, trim old items */ }
    }

    function loadSyncQueue() {
        try {
            syncQueue = JSON.parse(localStorage.getItem('erp_sync_queue') || '[]');
        } catch { syncQueue = []; }
    }

    // ══════════════════════════════════════════════════
    // DB INTERCEPTOR — Auto-queue changes
    // ══════════════════════════════════════════════════

    function hookIntoDb() {
        // Wrap DB.insert to auto-queue
        const originalInsert = DB.insert;
        DB.insert = function (table, record, companyId) {
            const result = originalInsert.call(DB, table, record, companyId);
            if (initialized && currentUser) {
                queueChange(table, 'insert', result, companyId);
            }
            return result;
        };

        // Wrap DB.update
        const originalUpdate = DB.update;
        DB.update = function (table, id, updates, companyId) {
            const result = originalUpdate.call(DB, table, id, updates, companyId);
            if (initialized && currentUser && result) {
                queueChange(table, 'update', result, companyId);
            }
            return result;
        };

        // Wrap DB.remove
        const originalRemove = DB.remove;
        DB.remove = function (table, id, companyId) {
            if (initialized && currentUser) {
                queueChange(table, 'delete', { id }, companyId);
            }
            return originalRemove.call(DB, table, id, companyId);
        };

        console.log('Firebase: DB hooks installed — all changes will auto-sync');
    }

    // ══════════════════════════════════════════════════
    // STATUS & UI
    // ══════════════════════════════════════════════════

    function onStatusChange(callback) {
        listeners.push(callback);
        return () => { listeners = listeners.filter(l => l !== callback); };
    }

    function notifyListeners() {
        const state = getState();
        listeners.forEach(fn => { try { fn(state); } catch (e) { } });
    }

    function getState() {
        return {
            status: currentStatus,
            isOnline,
            isAuthenticated: !!currentUser,
            user: currentUser ? { email: currentUser.email, name: currentUser.displayName } : null,
            pendingChanges: syncQueue.filter(c => !c.synced).length,
            lastSyncTime,
            initialized,
            configured: !!FIREBASE_CONFIG.apiKey,
        };
    }

    function getStatusLabel() {
        const labels = {
            [STATUS.OFFLINE]: '🔴 آفلاین',
            [STATUS.SYNCING]: '🔄 در حال همگام‌سازی...',
            [STATUS.SYNCED]: '🟢 همگام‌سازی شده',
            [STATUS.ERROR]: '🟡 خطا در همگام‌سازی',
            [STATUS.NOT_CONFIGURED]: '⚪ فقط آفلاین',
        };
        return labels[currentStatus] || currentStatus;
    }

    function getStatusColor() {
        const colors = {
            [STATUS.OFFLINE]: 'var(--rose)',
            [STATUS.SYNCING]: 'var(--amber)',
            [STATUS.SYNCED]: 'var(--emerald)',
            [STATUS.ERROR]: 'var(--amber)',
            [STATUS.NOT_CONFIGURED]: 'var(--text-muted)',
        };
        return colors[currentStatus] || 'var(--text-muted)';
    }

    // ── Settings Panel UI ──
    function renderSyncPanel() {
        const state = getState();
        const pending = state.pendingChanges;
        const lastSync = state.lastSyncTime ? new Date(state.lastSyncTime).toLocaleString('fa-IR') : 'هرگز';

        return `
      <div class="card" style="padding:16px;margin:0 16px 12px;border:1px solid ${getStatusColor()}44">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
          <div style="font-size:0.9rem;font-weight:700">☁️ همگام‌سازی ابری</div>
          <div style="display:flex;align-items:center;gap:6px">
            <div style="width:8px;height:8px;border-radius:50%;background:${getStatusColor()}"></div>
            <span style="font-size:0.7rem;color:${getStatusColor()}">${getStatusLabel()}</span>
          </div>
        </div>

        ${!state.configured ? `
          <div style="background:var(--bg-elevated);padding:14px;border-radius:10px;margin-bottom:12px">
            <p style="font-size:0.75rem;color:var(--text-muted);margin-bottom:8px">برای فعال‌سازی همگام‌سازی، تنظیمات Firebase را در فایل <code>firebase-sync.js</code> وارد کنید</p>
            <div style="font-size:0.65rem;color:var(--text-muted);font-family:monospace;direction:ltr">
              FIREBASE_CONFIG = { apiKey: "...", projectId: "..." }
            </div>
          </div>
        ` : ''}

        ${state.configured && !state.isAuthenticated ? `
          <div style="margin-bottom:12px">
            <input id="sync-email" class="form-input" type="email" placeholder="ایمیل" style="margin-bottom:6px;direction:ltr"/>
            <input id="sync-pass" class="form-input" type="password" placeholder="رمز عبور" style="margin-bottom:8px;direction:ltr"/>
            <div style="display:flex;gap:6px">
              <button class="btn-primary" style="flex:1;padding:10px;font-size:0.8rem" onclick="FirebaseSync.handleSignIn()">ورود</button>
              <button class="btn-secondary" style="flex:1;padding:10px;font-size:0.8rem" onclick="FirebaseSync.handleSignUp()">ثبت‌نام</button>
            </div>
          </div>
        ` : ''}

        ${state.isAuthenticated ? `
          <div style="display:flex;align-items:center;gap:10px;padding:10px;background:var(--bg-elevated);border-radius:10px;margin-bottom:12px">
            <div style="width:36px;height:36px;border-radius:50%;background:var(--accent);display:flex;align-items:center;justify-content:center;color:white;font-size:0.9rem;font-weight:700">${(state.user?.name || 'U')[0]}</div>
            <div style="flex:1">
              <div style="font-size:0.8rem;font-weight:600">${state.user?.name || 'کاربر'}</div>
              <div style="font-size:0.65rem;color:var(--text-muted);direction:ltr">${state.user?.email || ''}</div>
            </div>
            <button style="background:none;border:none;color:var(--rose);font-size:0.7rem;cursor:pointer;font-family:var(--font-fa)" onclick="FirebaseSync.handleSignOut()">خروج</button>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:12px;font-size:0.75rem">
            <div style="padding:8px;background:var(--bg-elevated);border-radius:8px;text-align:center">
              <div style="font-size:0.65rem;color:var(--text-muted)">تغییرات معلق</div>
              <div style="font-weight:700;color:${pending > 0 ? 'var(--amber)' : 'var(--emerald)'}">${pending}</div>
            </div>
            <div style="padding:8px;background:var(--bg-elevated);border-radius:8px;text-align:center">
              <div style="font-size:0.65rem;color:var(--text-muted)">آخرین همگام‌سازی</div>
              <div style="font-weight:600;font-size:0.65rem">${lastSync}</div>
            </div>
          </div>
          <div style="display:flex;gap:6px">
            <button class="btn-primary" style="flex:1;padding:10px;font-size:0.8rem" onclick="FirebaseSync.handleFullSync()">🔄 همگام‌سازی کامل</button>
            <button class="btn-secondary" style="padding:10px;font-size:0.8rem" onclick="FirebaseSync.handleProcessQueue()">📤 ارسال صف</button>
          </div>
        ` : ''}
      </div>
    `;
    }

    // ── UI Event Handlers ──
    async function handleSignIn() {
        const email = document.getElementById('sync-email')?.value;
        const pass = document.getElementById('sync-pass')?.value;
        if (!email || !pass) { App.showToast('ایمیل و رمز را وارد کنید', 'error'); return; }
        try {
            await signIn(email, pass);
            hookIntoDb();
            App.showToast('ورود موفق ✅', 'success');
            App.refreshPage();
        } catch (e) {
            App.showToast('خطا: ' + (e.message || 'ورود ناموفق'), 'error');
        }
    }

    async function handleSignUp() {
        const email = document.getElementById('sync-email')?.value;
        const pass = document.getElementById('sync-pass')?.value;
        if (!email || !pass) { App.showToast('ایمیل و رمز را وارد کنید', 'error'); return; }
        if (pass.length < 6) { App.showToast('رمز باید حداقل ۶ کاراکتر باشد', 'error'); return; }
        try {
            await signUp(email, pass, 'ERP User');
            hookIntoDb();
            App.showToast('ثبت‌نام موفق ✅', 'success');
            App.refreshPage();
        } catch (e) {
            App.showToast('خطا: ' + (e.message || 'ثبت‌نام ناموفق'), 'error');
        }
    }

    async function handleSignOut() {
        await signOut();
        stopRealtimeSync();
        App.showToast('خروج از حساب ابری', 'info');
        App.refreshPage();
    }

    async function handleFullSync() {
        try {
            App.showToast('شروع همگام‌سازی کامل...', 'info');
            const count = await fullSync();
            App.showToast(`${count} رکورد همگام‌سازی شد ✅`, 'success');
            App.refreshPage();
        } catch (e) {
            App.showToast('خطا: ' + e.message, 'error');
        }
    }

    async function handleProcessQueue() {
        await processSyncQueue();
        const pending = syncQueue.filter(c => !c.synced).length;
        App.showToast(pending === 0 ? 'صف خالی است ✅' : `${pending} مورد باقی‌مانده`, pending === 0 ? 'success' : 'warning');
        App.refreshPage();
    }

    // ══════════════════════════════════════════════════
    // PUBLIC API
    // ══════════════════════════════════════════════════
    return {
        init,
        signUp, signIn, signOut,
        getUser, isAuthenticated,
        queueChange, processSyncQueue, fullSync,
        hookIntoDb,
        onStatusChange, getState, getStatusLabel, getStatusColor,
        renderSyncPanel,
        handleSignIn, handleSignUp, handleSignOut,
        handleFullSync, handleProcessQueue,
        STATUS,
    };
})();

window.FirebaseSync = FirebaseSync;
