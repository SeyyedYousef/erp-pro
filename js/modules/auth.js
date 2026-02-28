/**
 * ERP PRO — Authentication & RBAC Module
 * PIN-based login, user management, role-based access control
 */
window.AuthModule = (() => {
    'use strict';
    const pub = {};
    const ROLES = {
        admin: { label: 'مدیرکل', color: '#6366f1', icon: '👑', access: ['*'] },
        finance_mgr: { label: 'مدیر مالی', color: '#10b981', icon: '💰', access: ['dashboard', 'finance', 'reports', 'settings'] },
        accountant: { label: 'حسابدار', color: '#06b6d4', icon: '📒', access: ['finance', 'reports'] },
        warehouse: { label: 'انباردار', color: '#f59e0b', icon: '📦', access: ['inventory', 'purchase'] },
        sales: { label: 'فروشنده', color: '#ec4899', icon: '🤝', access: ['crm', 'inventory'] },
        hr_mgr: { label: 'مدیر منابع انسانی', color: '#8b5cf6', icon: '👥', access: ['hr', 'dashboard'] },
        employee: { label: 'کارمند', color: '#64748b', icon: '👷', access: ['hr_self'] },
    };

    function getUsers() {
        try { return JSON.parse(localStorage.getItem('erp_pro_users') || '[]'); }
        catch { return []; }
    }

    function saveUsers(users) {
        localStorage.setItem('erp_pro_users', JSON.stringify(users));
    }

    function getCurrentUser() {
        try { return JSON.parse(sessionStorage.getItem('erp_current_user') || 'null'); }
        catch { return null; }
    }

    function setCurrentUser(user) {
        sessionStorage.setItem('erp_current_user', JSON.stringify(user));
    }

    function isLoggedIn() {
        return getCurrentUser() !== null;
    }

    function isAuthEnabled() {
        return localStorage.getItem('erp_auth_enabled') === 'true';
    }

    function enableAuth() {
        localStorage.setItem('erp_auth_enabled', 'true');
    }

    function disableAuth() {
        localStorage.setItem('erp_auth_enabled', 'false');
    }

    function hasAccess(module) {
        if (!isAuthEnabled()) return true;
        const user = getCurrentUser();
        if (!user) return false;
        const role = ROLES[user.role];
        if (!role) return true;
        if (role.access.includes('*')) return true;
        return role.access.includes(module);
    }

    function showLoginScreen() {
        const users = getUsers();
        const app = document.getElementById('app-container');
        if (!app) return;
        app.style.display = 'none';
        let loginDiv = document.getElementById('login-screen');
        if (!loginDiv) {
            loginDiv = document.createElement('div');
            loginDiv.id = 'login-screen';
            document.body.appendChild(loginDiv);
        }
        loginDiv.style.cssText = 'position:fixed;inset:0;z-index:99999;background:var(--bg-base);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px';
        loginDiv.innerHTML = `
      <div style="text-align:center;max-width:360px;width:100%">
        <div style="width:70px;height:70px;border-radius:20px;background:var(--grad-accent);display:flex;align-items:center;justify-content:center;margin:0 auto 16px;font-size:2rem">🔐</div>
        <h2 style="font-size:1.3rem;font-weight:800;color:var(--text-primary);margin-bottom:4px">ورود به سیستم</h2>
        <p style="font-size:0.75rem;color:var(--text-muted);margin-bottom:24px">ERP Pro — سیستم سازمانی هوشمند</p>
        ${users.length > 0 ? `
          <div style="margin-bottom:20px">
            ${users.map(u => {
            const r = ROLES[u.role] || {};
            return `
                <button onclick="AuthModule.selectUser('${u.id}')" style="display:flex;align-items:center;gap:12px;width:100%;padding:14px 16px;background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:12px;margin-bottom:8px;cursor:pointer;transition:all 0.15s;color:var(--text-primary);font-family:var(--font-fa)" onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='var(--border-subtle)'">
                  <div style="width:42px;height:42px;border-radius:50%;background:${r.color || 'var(--accent)'};display:flex;align-items:center;justify-content:center;font-size:1.2rem;flex-shrink:0">${r.icon || '👤'}</div>
                  <div style="text-align:right;flex:1">
                    <div style="font-size:0.9rem;font-weight:700">${u.name}</div>
                    <div style="font-size:0.7rem;color:var(--text-muted)">${r.label || u.role}</div>
                  </div>
                  <span style="font-size:1.2rem;color:var(--text-muted)">‹</span>
                </button>
              `;
        }).join('')}
          </div>
        ` : `
          <div style="padding:20px;background:var(--bg-card);border-radius:12px;border:1px solid var(--border-subtle);margin-bottom:16px">
            <p style="font-size:0.8rem;color:var(--text-muted);margin-bottom:12px">اولین کاربر (مدیرکل) را ایجاد کنید:</p>
            <input id="new-user-name" class="form-input" placeholder="نام شما" style="margin-bottom:8px"/>
            <input id="new-user-pin" class="form-input" type="password" placeholder="پین ۴ رقمی" maxlength="4" pattern="[0-9]*" inputmode="numeric" style="margin-bottom:12px"/>
            <button class="btn-primary full-width" onclick="AuthModule.createFirstUser()">ایجاد و ورود</button>
          </div>
        `}
        <button style="background:none;border:none;color:var(--text-muted);font-size:0.75rem;cursor:pointer;font-family:var(--font-fa)" onclick="AuthModule.skipLogin()">ورود بدون احراز هویت ←</button>
      </div>
    `;
    }

    function selectUser(userId) {
        const user = getUsers().find(u => u.id === userId);
        if (!user) return;
        const loginDiv = document.getElementById('login-screen');
        loginDiv.innerHTML = `
      <div style="text-align:center;max-width:320px;width:100%">
        <div style="width:56px;height:56px;border-radius:50%;background:${(ROLES[user.role] || {}).color || 'var(--accent)'};display:flex;align-items:center;justify-content:center;font-size:1.5rem;margin:0 auto 12px">${(ROLES[user.role] || {}).icon || '👤'}</div>
        <h3 style="font-size:1.1rem;font-weight:700;margin-bottom:4px">${user.name}</h3>
        <p style="font-size:0.75rem;color:var(--text-muted);margin-bottom:20px">${(ROLES[user.role] || {}).label || ''}</p>
        <input id="login-pin" class="form-input" type="password" placeholder="پین ۴ رقمی" maxlength="4" pattern="[0-9]*" inputmode="numeric" autofocus style="text-align:center;font-size:1.5rem;letter-spacing:12px;margin-bottom:12px"/>
        <div id="login-error" style="color:var(--rose);font-size:0.75rem;margin-bottom:12px;display:none">پین اشتباه است</div>
        <button class="btn-primary full-width" onclick="AuthModule.doLogin('${userId}')">ورود</button>
        <button style="background:none;border:none;color:var(--text-muted);font-size:0.75rem;cursor:pointer;font-family:var(--font-fa);margin-top:12px" onclick="AuthModule.showLoginScreen()">← بازگشت</button>
      </div>
    `;
        setTimeout(() => document.getElementById('login-pin')?.focus(), 100);
        document.getElementById('login-pin')?.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(userId); });
    }

    function doLogin(userId) {
        const user = getUsers().find(u => u.id === userId);
        const pin = document.getElementById('login-pin')?.value;
        if (!user || pin !== user.pin) {
            const err = document.getElementById('login-error');
            if (err) { err.style.display = 'block'; }
            document.getElementById('login-pin').value = '';
            return;
        }
        setCurrentUser(user);
        completeLogin();
    }

    function createFirstUser() {
        const name = document.getElementById('new-user-name')?.value?.trim();
        const pin = document.getElementById('new-user-pin')?.value?.trim();
        if (!name) { App.showToast('نام را وارد کنید', 'error'); return; }
        if (!pin || pin.length !== 4) { App.showToast('پین باید ۴ رقم باشد', 'error'); return; }
        const user = { id: Date.now().toString(36), name, pin, role: 'admin', createdAt: new Date().toISOString() };
        saveUsers([user]);
        enableAuth();
        setCurrentUser(user);
        completeLogin();
    }

    function skipLogin() {
        setCurrentUser({ id: 'guest', name: 'مهمان', role: 'admin' });
        completeLogin();
    }

    function completeLogin() {
        document.getElementById('login-screen')?.remove();
        const app = document.getElementById('app-container');
        if (app) app.style.display = '';
        App.refreshPage();
    }

    function logout() {
        sessionStorage.removeItem('erp_current_user');
        location.reload();
    }

    // User Management (for Settings)
    function renderUserManagement() {
        const users = getUsers();
        return `
      <div style="margin-bottom:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <span style="font-size:0.9rem;font-weight:700">👥 مدیریت کاربران</span>
          <button class="btn-primary" style="padding:6px 14px;font-size:0.75rem" onclick="AuthModule.showAddUserForm()">+ کاربر جدید</button>
        </div>
        ${users.map(u => {
            const r = ROLES[u.role] || {};
            return `
            <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--bg-elevated);border-radius:10px;margin-bottom:6px">
              <div style="width:36px;height:36px;border-radius:50%;background:${r.color || 'var(--accent)'};display:flex;align-items:center;justify-content:center;font-size:1rem">${r.icon || '👤'}</div>
              <div style="flex:1"><div style="font-size:0.8rem;font-weight:600">${u.name}</div><div style="font-size:0.65rem;color:var(--text-muted)">${r.label || u.role}</div></div>
              ${u.role !== 'admin' ? `<button style="background:none;border:none;color:var(--rose);font-size:0.7rem;cursor:pointer;font-family:var(--font-fa)" onclick="AuthModule.removeUser('${u.id}')">حذف</button>` : ''}
            </div>
          `;
        }).join('')}
        ${users.length === 0 ? '<div style="font-size:0.75rem;color:var(--text-muted)">هیچ کاربری تعریف نشده</div>' : ''}
      </div>
    `;
    }

    function showAddUserForm() {
        const roleOptions = Object.entries(ROLES).map(([k, v]) => `<option value="${k}">${v.icon} ${v.label}</option>`).join('');
        let modal = document.getElementById('app-modal');
        if (!modal) { modal = document.createElement('div'); modal.id = 'app-modal'; document.body.appendChild(modal); }
        modal.className = 'modal-overlay active';
        modal.innerHTML = `
      <div class="modal-container">
        <div class="modal-header"><h3>👤 کاربر جدید</h3><button class="modal-close" onclick="this.closest('.modal-overlay').classList.remove('active')">✕</button></div>
        <div class="modal-body">
          <div class="form-group"><label>نام</label><input id="au-name" class="form-input" placeholder="نام کاربر"/></div>
          <div class="form-group"><label>نقش</label><select id="au-role" class="form-select">${roleOptions}</select></div>
          <div class="form-group"><label>پین ۴ رقمی</label><input id="au-pin" class="form-input" type="password" maxlength="4" inputmode="numeric" placeholder="مثال: 1234"/></div>
        </div>
        <div class="modal-footer">
          <button class="btn-primary full-width" onclick="AuthModule.saveNewUser()">ذخیره</button>
        </div>
      </div>
    `;
    }

    function saveNewUser() {
        const name = document.getElementById('au-name')?.value?.trim();
        const role = document.getElementById('au-role')?.value;
        const pin = document.getElementById('au-pin')?.value?.trim();
        if (!name || !pin || pin.length !== 4) { App.showToast('اطلاعات را کامل وارد کنید (پین ۴ رقمی)', 'error'); return; }
        const users = getUsers();
        users.push({ id: Date.now().toString(36), name, pin, role, createdAt: new Date().toISOString() });
        saveUsers(users);
        enableAuth();
        document.getElementById('app-modal')?.classList.remove('active');
        App.showToast('کاربر اضافه شد ✅', 'success');
        App.refreshPage();
    }

    function removeUser(id) {
        const users = getUsers().filter(u => u.id !== id);
        saveUsers(users);
        App.showToast('کاربر حذف شد', 'success');
        App.refreshPage();
    }

    pub.showLoginScreen = showLoginScreen;
    pub.selectUser = selectUser;
    pub.doLogin = doLogin;
    pub.createFirstUser = createFirstUser;
    pub.skipLogin = skipLogin;
    pub.logout = logout;
    pub.isLoggedIn = isLoggedIn;
    pub.isAuthEnabled = isAuthEnabled;
    pub.hasAccess = hasAccess;
    pub.getCurrentUser = getCurrentUser;
    pub.renderUserManagement = renderUserManagement;
    pub.showAddUserForm = showAddUserForm;
    pub.saveNewUser = saveNewUser;
    pub.removeUser = removeUser;
    pub.ROLES = ROLES;
    return pub;
})();
