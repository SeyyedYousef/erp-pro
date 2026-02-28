/**
 * ERP PRO — Calendar Module
 * Unified calendar: invoices, tasks, leaves, maintenance, events
 */
window.CalendarModule = (() => {
    'use strict';
    let cId = null;
    let currentDate = new Date();
    let viewMode = 'month'; // month | week
    const pub = {};

    function render(container, company) {
        cId = company?.id;
        container.innerHTML = `
      <div style="padding-bottom:20px">
        <div class="page-header">
          <div class="page-header-inner">
            <div>
              <div class="page-title">📅 تقویم</div>
              <div class="page-subtitle">${company?.name || ''}</div>
            </div>
          </div>
        </div>
        <div id="calendar-container" style="padding:0 16px"></div>
      </div>
    `;
        renderCalendar();
    }

    function renderCalendar() {
        const el = document.getElementById('calendar-container');
        if (!el) return;
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const startDay = firstDay.getDay();
        const daysInMonth = lastDay.getDate();
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];

        // Gather events
        const events = gatherEvents(year, month);
        const monthNames = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];
        const dayNames = ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش'];

        // Build calendar grid
        let cells = '';
        // Empty days before month start
        for (let i = 0; i < startDay; i++) cells += '<div></div>';
        for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const dayEvents = events.filter(e => e.date === dateStr);
            const isToday = dateStr === todayStr;
            cells += `
        <div onclick="CalendarModule.showDayEvents('${dateStr}')" style="
          position:relative;min-height:50px;padding:4px 6px;
          background:${isToday ? 'var(--accent-light)' : 'var(--bg-card)'};
          border:1px solid ${isToday ? 'var(--accent)' : 'var(--border-subtle)'};
          border-radius:8px;cursor:pointer;transition:all 0.15s;
        " onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='${isToday ? 'var(--accent)' : 'var(--border-subtle)'}'">
          <div style="font-size:0.75rem;font-weight:${isToday ? '800' : '600'};color:${isToday ? 'var(--accent)' : 'var(--text-primary)'}">${d}</div>
          ${dayEvents.slice(0, 3).map(e => `
            <div style="font-size:0.45rem;padding:1px 3px;margin-top:1px;background:${e.color}22;color:${e.color};border-radius:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${e.icon} ${e.title.substring(0, 8)}</div>
          `).join('')}
          ${dayEvents.length > 3 ? `<div style="font-size:0.4rem;color:var(--text-muted);text-align:center">+${dayEvents.length - 3}</div>` : ''}
        </div>
      `;
        }

        el.innerHTML = `
      <!-- Navigation -->
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
        <button class="btn-icon" onclick="CalendarModule.prevMonth()" style="font-size:1.2rem">‹</button>
        <div style="text-align:center">
          <div style="font-size:1rem;font-weight:800">${monthNames[month]} ${year}</div>
          <div style="font-size:0.7rem;color:var(--text-muted)">${new Date(year, month, 15).toLocaleDateString('fa-IR', { year: 'numeric', month: 'long' })}</div>
        </div>
        <button class="btn-icon" onclick="CalendarModule.nextMonth()" style="font-size:1.2rem">›</button>
      </div>

      <!-- Day Headers -->
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:4px">
        ${dayNames.map(d => `<div style="text-align:center;font-size:0.65rem;font-weight:700;color:var(--text-muted);padding:4px">${d}</div>`).join('')}
      </div>

      <!-- Calendar Grid -->
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px">${cells}</div>

      <!-- Legend -->
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;padding:12px;background:var(--bg-card);border-radius:12px;border:1px solid var(--border-subtle)">
        ${[
                { icon: '🧾', label: 'فاکتور', color: 'var(--accent)' },
                { icon: '✅', label: 'وظیفه', color: 'var(--violet)' },
                { icon: '🏖️', label: 'مرخصی', color: 'var(--emerald)' },
                { icon: '🔧', label: 'نگهداری', color: 'var(--amber)' },
                { icon: '💰', label: 'چک', color: 'var(--rose)' },
            ].map(l => `<div style="display:flex;align-items:center;gap:4px;font-size:0.65rem"><div style="width:8px;height:8px;border-radius:2px;background:${l.color}"></div>${l.icon} ${l.label}</div>`).join('')}
      </div>

      <!-- Upcoming Events -->
      <div style="margin-top:16px">
        <div style="font-size:0.85rem;font-weight:700;margin-bottom:8px">📌 رویدادهای نزدیک</div>
        ${getUpcomingEvents().slice(0, 8).map(e => `
          <div class="card" style="padding:10px 14px;margin-bottom:6px;border-right:3px solid ${e.color}">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <div style="font-size:0.8rem;font-weight:600">${e.icon} ${e.title}</div>
                <div style="font-size:0.65rem;color:var(--text-muted)">${e.date} · ${e.source}</div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
    }

    function gatherEvents(year, month) {
        const events = [];
        const mStr = `${year}-${String(month + 1).padStart(2, '0')}`;

        // Invoice due dates
        DB.Finance.getInvoices(cId).forEach(i => {
            if ((i.dueDate || '').startsWith(mStr))
                events.push({ date: i.dueDate, title: `فاکتور ${i.number}`, icon: '🧾', color: 'var(--accent)', source: 'مالی' });
        });

        // Tasks
        DB.getAll('tasks', cId).forEach(t => {
            if ((t.dueDate || '').startsWith(mStr) && t.status !== 'done')
                events.push({ date: t.dueDate, title: t.title || 'وظیفه', icon: '✅', color: 'var(--violet)', source: 'وظایف' });
        });

        // Leaves
        DB.getAll('leaves', cId).forEach(l => {
            if ((l.startDate || '').startsWith(mStr))
                events.push({ date: l.startDate, title: `مرخصی ${l.employeeName || ''}`, icon: '🏖️', color: 'var(--emerald)', source: 'HR' });
        });

        // Equipment maintenance
        DB.Inventory.getEquipment(cId).forEach(e => {
            if ((e.nextMaintenance || '').startsWith(mStr))
                events.push({ date: e.nextMaintenance, title: `سرویس ${e.name}`, icon: '🔧', color: 'var(--amber)', source: 'تجهیزات' });
        });

        // Checks
        DB.Finance.getChecks(cId).forEach(c => {
            if ((c.dueDate || '').startsWith(mStr) && c.status === 'pending')
                events.push({ date: c.dueDate, title: `چک ${c.number}`, icon: '💰', color: 'var(--rose)', source: 'مالی' });
        });

        // Purchase orders delivery
        DB.getAll('purchase_orders', cId).forEach(po => {
            if ((po.deliveryDate || '').startsWith(mStr) && po.status === 'confirmed')
                events.push({ date: po.deliveryDate, title: `تحویل ${po.number}`, icon: '📦', color: 'var(--cyan,#06b6d4)', source: 'خرید' });
        });

        return events;
    }

    function getUpcomingEvents() {
        const today = new Date();
        const events = [];
        for (let i = 0; i < 60; i++) {
            const d = new Date(today); d.setDate(d.getDate() + i);
            const y = d.getFullYear(), m = d.getMonth();
            const dayEvents = gatherEvents(y, m).filter(e => e.date === d.toISOString().split('T')[0]);
            events.push(...dayEvents);
        }
        return events;
    }

    function showDayEvents(dateStr) {
        const d = new Date(dateStr);
        const events = gatherEvents(d.getFullYear(), d.getMonth()).filter(e => e.date === dateStr);
        if (events.length === 0) {
            App.showToast('رویدادی در این روز نیست', 'info');
            return;
        }
        let modal = document.getElementById('app-modal');
        if (!modal) { modal = document.createElement('div'); modal.id = 'app-modal'; document.body.appendChild(modal); }
        modal.className = 'modal-overlay active';
        modal.innerHTML = `
      <div class="modal-container">
        <div class="modal-header"><h3>📅 ${dateStr}</h3><button class="modal-close" onclick="this.closest('.modal-overlay').classList.remove('active')">✕</button></div>
        <div class="modal-body">
          ${events.map(e => `
            <div style="display:flex;align-items:center;gap:10px;padding:12px;background:var(--bg-elevated);border-radius:10px;margin-bottom:6px;border-right:3px solid ${e.color}">
              <div style="font-size:1.3rem">${e.icon}</div>
              <div><div style="font-size:0.85rem;font-weight:600">${e.title}</div><div style="font-size:0.7rem;color:var(--text-muted)">${e.source}</div></div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    }

    function prevMonth() { currentDate.setMonth(currentDate.getMonth() - 1); renderCalendar(); }
    function nextMonth() { currentDate.setMonth(currentDate.getMonth() + 1); renderCalendar(); }

    pub.render = render;
    pub.prevMonth = prevMonth;
    pub.nextMonth = nextMonth;
    pub.showDayEvents = showDayEvents;
    return pub;
})();
