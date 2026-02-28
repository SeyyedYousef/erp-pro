/**
 * ERP PRO — Core Application Controller
 * Handles routing, state, navigation, and global UI
 */

const App = (() => {
    // ---- State ----
    let currentTab = 'dashboard';
    let currentCompany = null;
    let sidebarOpen = false;
    let notifPanelOpen = false;
    let theme = 'dark';

    // ---- DOM References ----
    const $ = id => document.getElementById(id);
    const $$ = sel => document.querySelectorAll(sel);

    // ---- Initialization ----
    function init() {
        theme = DB.Settings.get('theme') || 'dark';
        applyTheme(theme);

        const companies = DB.Companies.getAll();
        currentCompany = DB.Companies.getCurrent();

        if (!currentCompany && companies.length > 0) {
            currentCompany = companies[0];
            DB.Companies.setCurrent(currentCompany.id);
        }

        if (companies.length === 0) {
            // First run — create default company and seed data
            const defaultCompany = DB.Companies.create({
                name: 'شرکت نمونه',
                type: 'trading',
                currency: 'IRR',
                description: 'شرکت نمونه پیش‌فرض',
            });
            DB.Companies.setCurrent(defaultCompany.id);
            currentCompany = defaultCompany;
            DB.seedDemoData(defaultCompany.id);
        }

        // Generate notifications
        DB.Notifications.generateFromData(currentCompany.id);

        bindEvents();
        renderSidebarMenu();
        updateCompanyDisplay();
        navigateTo('dashboard');
    }

    // ---- Theme ----
    function applyTheme(t) {
        theme = t;
        document.body.className = `theme-${t}`;
        const icon = $('theme-icon');
        if (icon) {
            icon.className = t === 'dark' ? 'icon-sun' : 'icon-moon';
        }
        DB.Settings.set('theme', t);
    }

    function toggleTheme() {
        applyTheme(theme === 'dark' ? 'light' : 'dark');
    }

    // ---- Navigation ----
    function navigateTo(tab, params = {}) {
        currentTab = tab;

        // Update tab bar
        $$('.tab-item').forEach(t => t.classList.remove('active'));
        const activeTab = $(`tab-${tab}`);
        if (activeTab) activeTab.classList.add('active');

        // Update sidebar
        $$('.sidebar-menu-item').forEach(i => i.classList.remove('active'));
        const activeSidebarItem = document.querySelector(`.sidebar-menu-item[data-page="${tab}"]`);
        if (activeSidebarItem) activeSidebarItem.classList.add('active');

        // Close sidebar
        closeSidebar();

        // Render page
        const content = $('page-content');
        content.innerHTML = '';
        content.scrollTop = 0;

        // Manage FAB visibility
        const fabPages = ['finance', 'inventory', 'crm', 'hr', 'purchase'];
        const fab = $('global-fab');
        if (fabPages.includes(tab)) {
            fab.classList.remove('hidden');
            fab.onclick = () => {
                const mod = { finance: window.FinanceModule, inventory: window.InventoryModule, crm: window.CRMModule, hr: window.HRModule, purchase: window.PurchaseModule };
                mod[tab]?.handleFAB?.();
            };
        } else {
            fab.classList.add('hidden');
        }

        // Render module
        try {
            switch (tab) {
                case 'dashboard': window.DashboardModule.render(content, currentCompany); break;
                case 'finance': window.FinanceModule.render(content, currentCompany); break;
                case 'reports': window.ReportsModule.render(content, currentCompany); break;
                case 'inventory': window.InventoryModule.render(content, currentCompany); break;
                case 'purchase': window.PurchaseModule.render(content, currentCompany); break;
                case 'crm': window.CRMModule.render(content, currentCompany); break;
                case 'hr': window.HRModule.render(content, currentCompany); break;
                case 'ai': window.AIModule.render(content, currentCompany); break;
                case 'calendar': window.CalendarModule.render(content, currentCompany); break;
                case 'settings': window.SettingsModule.render(content, currentCompany); break;
            }
            content.classList.add('page-enter');
            setTimeout(() => content.classList.remove('page-enter'), 350);
        } catch (e) {
            console.error('Page render error:', e);
            content.innerHTML = `<div class="empty-state" style="padding:40px"><div class="empty-state-icon">⚠️</div><h3>خطا در بارگذاری</h3><p style="direction:ltr;font-size:0.75rem;color:var(--rose)">${e.message}</p></div>`;
        }
    }

    // ---- Sidebar ----
    function openSidebar() {
        sidebarOpen = true;
        $('sidebar').classList.add('open');
    }

    function closeSidebar() {
        sidebarOpen = false;
        $('sidebar').classList.remove('open');
    }

    function toggleSidebar() {
        sidebarOpen ? closeSidebar() : openSidebar();
    }

    function renderSidebarMenu() {
        const menu = $('sidebar-menu');
        if (!menu) return;

        const sections = [
            {
                label: 'اصلی', items: [
                    { icon: '🏠', label: 'داشبورد', page: 'dashboard' },
                    { icon: '📅', label: 'تقویم', page: 'calendar' },
                ]
            },
            {
                label: 'مالی و اداری', items: [
                    { icon: '💰', label: 'مالی و حسابداری', page: 'finance' },
                    { icon: '📊', label: 'گزارشات مالی', page: 'reports' },
                    { icon: '📦', label: 'انبار و تولید', page: 'inventory' },
                    { icon: '📋', label: 'سفارشات خرید', page: 'purchase' },
                ]
            },
            {
                label: 'ارتباط با مشتری', items: [
                    { icon: '👥', label: 'فروش و CRM', page: 'crm' },
                ]
            },
            {
                label: 'منابع انسانی', items: [
                    { icon: '💼', label: 'پرسنل و حقوق', page: 'hr' },
                ]
            },
            {
                label: 'هوشمند', items: [
                    { icon: '🤖', label: 'هوش مصنوعی', page: 'ai' },
                ]
            },
            {
                label: 'سیستم', items: [
                    { icon: '⚙️', label: 'تنظیمات', page: 'settings' },
                ]
            },
        ];

        menu.innerHTML = sections.map(section => `
      <div class="sidebar-menu-section">${section.label}</div>
      ${section.items.map(item => `
        <button class="sidebar-menu-item ${item.page === currentTab ? 'active' : ''}" data-page="${item.page}">
          <div class="item-icon">${item.icon}</div>
          ${item.label}
        </button>
      `).join('')}
    `).join('');

        menu.querySelectorAll('.sidebar-menu-item').forEach(btn => {
            btn.addEventListener('click', () => navigateTo(btn.dataset.page));
        });
    }

    // ---- Company Management ----
    function updateCompanyDisplay() {
        if (!currentCompany) return;
        const nameEl = $('current-company-name');
        const sidebarLabel = $('sidebar-company-label');
        const sidebarType = $('sidebar-company-type');
        const sidebarAvatar = $('sidebar-company-avatar');
        if (nameEl) nameEl.textContent = currentCompany.name;
        if (sidebarLabel) sidebarLabel.textContent = currentCompany.name;
        if (sidebarType) {
            const types = { trading: 'بازرگانی', manufacturing: 'تولیدی', services: 'خدماتی', digital: 'دیجیتال', retail: 'خرده‌فروشی' };
            sidebarType.textContent = types[currentCompany.type] || 'کسب‌وکار';
        }
        if (sidebarAvatar) {
            sidebarAvatar.textContent = currentCompany.name.charAt(0);
            sidebarAvatar.style.background = currentCompany.color || 'var(--grad-accent)';
        }
    }

    function openCompanySelector() {
        const modal = $('company-selector');
        const list = $('company-list');
        const companies = DB.Companies.getAll();
        list.innerHTML = companies.map(c => `
      <div class="company-item ${c.id === currentCompany?.id ? 'selected' : ''}" data-id="${c.id}">
        <div class="company-item-avatar" style="background: ${c.color}">${c.name.charAt(0)}</div>
        <div class="company-item-info">
          <div class="company-item-name">${c.name}</div>
          <div class="company-item-type">${{ trading: 'بازرگانی', manufacturing: 'تولیدی', services: 'خدماتی', digital: 'دیجیتال', retail: 'خرده‌فروشی' }[c.type] || ''}</div>
        </div>
        ${c.id === currentCompany?.id ? '<span class="company-item-badge">فعال</span>' : ''}
      </div>
    `).join('');

        list.querySelectorAll('.company-item').forEach(item => {
            item.addEventListener('click', () => {
                const company = DB.Companies.getById(item.dataset.id);
                if (company) {
                    currentCompany = company;
                    DB.Companies.setCurrent(company.id);
                    DB.Notifications.generateFromData(company.id);
                    updateCompanyDisplay();
                    modal.classList.add('hidden');
                    navigateTo(currentTab);
                    showToast(`شرکت «${company.name}» انتخاب شد`, 'success');
                }
            });
        });

        modal.classList.remove('hidden');
    }

    function openAddCompany() {
        $('company-selector').classList.add('hidden');
        $('add-company-modal').classList.remove('hidden');
    }

    function saveNewCompany() {
        const name = $('new-company-name').value.trim();
        const type = $('new-company-type').value;
        const currency = $('new-company-currency').value;

        if (!name) { showToast('نام شرکت را وارد کنید', 'error'); return; }

        const company = DB.Companies.create({ name, type, currency });
        DB.Companies.setCurrent(company.id);
        currentCompany = company;
        DB.seedDemoData(company.id);
        DB.Notifications.generateFromData(company.id);
        updateCompanyDisplay();
        $('add-company-modal').classList.add('hidden');
        $('new-company-name').value = '';
        navigateTo('dashboard');
        showToast(`شرکت «${name}» با موفقیت ساخته شد`, 'success');
    }

    // ---- Notification Panel ----
    function toggleNotifPanel() {
        notifPanelOpen = !notifPanelOpen;
        const panel = $('notif-panel');
        panel.classList.toggle('hidden', !notifPanelOpen);
        if (notifPanelOpen) renderNotifications();
    }

    function renderNotifications() {
        const list = $('notif-list');
        const notifs = DB.Notifications.getAll();
        const badge = $('notif-badge');

        const unread = notifs.filter(n => !n.read).length;
        if (badge) {
            badge.textContent = unread;
            badge.classList.toggle('hidden', unread === 0);
        }

        if (!list) return;
        if (notifs.length === 0) {
            list.innerHTML = `<div class="empty-state" style="padding:30px"><div class="empty-state-icon">🔔</div><h3>اعلانی ندارید</h3></div>`;
            return;
        }

        const colors = { warning: '#f59e0b', danger: '#f43f5e', info: '#06b6d4', success: '#10b981' };
        list.innerHTML = notifs.map(n => `
      <div class="notif-item">
        <div class="notif-icon" style="background: ${colors[n.color]}22; color: ${colors[n.color]}">${n.icon}</div>
        <div class="notif-text">
          <h4>${n.title}</h4>
          <p>${n.message}</p>
          <div class="notif-time">${formatRelativeTime(n.createdAt)}</div>
        </div>
      </div>
    `).join('');
    }

    function formatRelativeTime(iso) {
        const diff = Date.now() - new Date(iso).getTime();
        const mins = Math.floor(diff / 60000);
        if (mins < 1) return 'همین الان';
        if (mins < 60) return `${mins} دقیقه پیش`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs} ساعت پیش`;
        return `${Math.floor(hrs / 24)} روز پیش`;
    }

    // ---- Toast Notifications ----
    function showToast(message, type = 'info', duration = 3000) {
        const container = $('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };
        toast.innerHTML = `<span>${icons[type] || ''}</span> ${message}`;
        container.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('fade-out');
            setTimeout(() => toast.remove(), 300);
        }, duration);
    }

    // ---- Backup ----
    function handleBackup() {
        if (!currentCompany) { showToast('ابتدا یک شرکت انتخاب کنید', 'error'); return; }
        DB.Backup.downloadJSON(currentCompany.id);
        showToast('فایل پشتیبان دانلود شد', 'success');
    }

    // ---- Events Binding ----
    function bindEvents() {
        // Sidebar toggle
        $('sidebar-toggle')?.addEventListener('click', toggleSidebar);
        $('sidebar-overlay')?.addEventListener('click', closeSidebar);

        // Company switcher
        $('company-switcher-btn')?.addEventListener('click', openCompanySelector);
        $('close-company-modal')?.addEventListener('click', () => $('company-selector').classList.add('hidden'));
        $('add-company-btn')?.addEventListener('click', openAddCompany);
        $('close-add-company')?.addEventListener('click', () => $('add-company-modal').classList.add('hidden'));
        $('save-company-btn')?.addEventListener('click', saveNewCompany);

        // Theme toggle
        $('theme-toggle')?.addEventListener('click', toggleTheme);

        // Tab bar
        $$('.tab-item').forEach(tab => {
            tab.addEventListener('click', () => navigateTo(tab.dataset.tab));
        });

        // Notifications
        $('notif-btn')?.addEventListener('click', toggleNotifPanel);
        $('clear-notifs')?.addEventListener('click', () => {
            DB.Notifications.clearAll();
            renderNotifications();
            showToast('اعلان‌ها پاک شدند', 'success');
        });

        // Close notif panel on outside click
        document.addEventListener('click', e => {
            if (notifPanelOpen && !e.target.closest('#notif-panel') && !e.target.closest('#notif-btn')) {
                notifPanelOpen = false;
                $('notif-panel').classList.add('hidden');
            }
        });

        // Backup
        $('backup-btn')?.addEventListener('click', handleBackup);

        // Settings sidebar btn
        $('settings-sidebar-btn')?.addEventListener('click', () => navigateTo('settings'));

        // Handle outside modal clicks
        $$('.modal-overlay').forEach(modal => {
            modal.addEventListener('click', e => {
                if (e.target === modal) modal.classList.add('hidden');
            });
        });
    }

    // ---- Utility: Current Company ----
    function getCompany() { return currentCompany; }
    function getCId() { return currentCompany?.id; }
    function refresh() { navigateTo(currentTab); }
    function refreshPage() { navigateTo(currentTab); }

    // Global keyboard shortcuts
    document.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            window.SearchModule?.open();
        }
    });

    // ---- Public API ----
    return {
        init, navigateTo, getCompany, getCId, refresh, refreshPage,
        showToast, handleBackup, renderNotifications,
        formatRelativeTime, openCompanySelector,
    };
})();

// Modules reference (populated by each module file)
window.Modules = {};

// Helpers available globally
window.App = App;
