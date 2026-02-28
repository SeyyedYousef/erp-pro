/**
 * ERP PRO — Global Search Module
 * Search across all modules: invoices, customers, products, employees, checks
 */
window.SearchModule = (() => {
  'use strict';
  const pub = {};

  function open() {
    const overlay = document.createElement('div');
    overlay.id = 'search-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.7);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);display:flex;flex-direction:column;align-items:center;padding-top:60px;animation:fadeIn 0.2s ease';
    overlay.onclick = e => { if (e.target === overlay) close(); };
    overlay.innerHTML = `
      <div style="width:90%;max-width:500px">
        <div style="display:flex;align-items:center;gap:10px;background:var(--bg-card);border:2px solid var(--accent);border-radius:16px;padding:12px 16px;box-shadow:0 20px 60px rgba(0,0,0,0.4)">
          <span style="font-size:1.2rem">🔍</span>
          <input id="global-search-input" type="text" placeholder="جستجو در همه بخش‌ها..." autofocus
            style="flex:1;background:none;border:none;outline:none;color:var(--text-primary);font-family:var(--font-fa);font-size:1rem;direction:rtl" oninput="SearchModule.doSearch(this.value)"/>
          <kbd style="padding:2px 8px;background:var(--bg-elevated);border-radius:6px;font-size:0.7rem;color:var(--text-muted)">ESC</kbd>
        </div>
        <div id="search-results" style="margin-top:12px;max-height:60vh;overflow-y:auto;border-radius:16px"></div>
      </div>
    `;
    document.body.appendChild(overlay);
    setTimeout(() => document.getElementById('global-search-input')?.focus(), 100);
    document.addEventListener('keydown', handleEsc);
  }

  function close() {
    document.getElementById('search-overlay')?.remove();
    document.removeEventListener('keydown', handleEsc);
  }

  function handleEsc(e) { if (e.key === 'Escape') close(); }

  function doSearch(q) {
    const el = document.getElementById('search-results');
    if (!el || !q || q.length < 2) { if (el) el.innerHTML = ''; return; }
    const cId = DB.Companies.getCurrent()?.id;
    if (!cId) return;
    const results = [];
    const ql = q.toLowerCase();

    // Search Invoices
    DB.Finance.getInvoices(cId).forEach(i => {
      if ((i.number || '').toLowerCase().includes(ql) || (i.customerName || '').toLowerCase().includes(ql))
        results.push({ type: 'invoice', icon: '🧾', label: `فاکتور ${i.number}`, sub: `${i.customerName} — ${fmt(i.totalAmount)} ؋`, tab: 'finance' });
    });

    // Search Customers
    DB.CRM.getCustomers(cId).forEach(c => {
      if ((c.name || '').toLowerCase().includes(ql) || (c.phone || '').includes(ql) || (c.email || '').toLowerCase().includes(ql))
        results.push({ type: 'customer', icon: '👤', label: c.name, sub: `${c.phone || ''} · ${c.email || ''}`, tab: 'crm' });
    });

    // Search Products
    DB.Inventory.getProducts(cId).forEach(p => {
      if ((p.name || '').toLowerCase().includes(ql) || (p.sku || '').toLowerCase().includes(ql))
        results.push({ type: 'product', icon: '📦', label: p.name, sub: `SKU: ${p.sku || '-'} · موجودی: ${p.stock || 0}`, tab: 'inventory' });
    });

    // Search Employees
    DB.HR.getEmployees(cId).forEach(e => {
      if ((e.name || '').toLowerCase().includes(ql) || (e.role || '').toLowerCase().includes(ql) || (e.phone || '').includes(ql))
        results.push({ type: 'employee', icon: '👷', label: e.name, sub: `${e.role || ''} · ${e.department || ''}`, tab: 'hr' });
    });

    // Search Checks
    DB.Finance.getChecks(cId).forEach(c => {
      if ((c.number || '').includes(ql) || (c.payee || '').toLowerCase().includes(ql))
        results.push({ type: 'check', icon: '💰', label: `چک ${c.number}`, sub: `${c.payee || ''} — ${fmt(c.amount)} ؋`, tab: 'finance' });
    });

    // Search Accounts
    DB.Finance.getAccounts(cId).forEach(a => {
      if ((a.name || '').toLowerCase().includes(ql) || (a.code || '').includes(ql))
        results.push({ type: 'account', icon: '📒', label: a.name, sub: `کد: ${a.code || '-'}`, tab: 'finance' });
    });

    // Search Leads
    DB.CRM.getLeads(cId).forEach(l => {
      if ((l.name || '').toLowerCase().includes(ql) || (l.company || '').toLowerCase().includes(ql))
        results.push({ type: 'lead', icon: '🎯', label: l.name, sub: `${l.company || ''} — ${l.stage || ''}`, tab: 'crm' });
    });

    const limited = results.slice(0, 15);
    el.innerHTML = limited.length === 0 ?
      `<div style="text-align:center;padding:30px;color:var(--text-muted)"><div style="font-size:2rem;margin-bottom:8px">🔍</div>نتیجه‌ای یافت نشد</div>` :
      `<div style="background:var(--bg-card);border-radius:16px;overflow:hidden;border:1px solid var(--border-subtle)">
        <div style="padding:10px 16px;font-size:0.7rem;color:var(--text-muted);border-bottom:1px solid var(--divider)">${results.length} نتیجه</div>
        ${limited.map(r => `
          <div onclick="SearchModule.go('${r.tab}');SearchModule.close()" style="display:flex;align-items:center;gap:12px;padding:12px 16px;cursor:pointer;border-bottom:1px solid var(--divider);transition:background 0.15s" onmouseover="this.style.background='var(--bg-elevated)'" onmouseout="this.style.background='transparent'">
            <div style="width:40px;height:40px;border-radius:10px;background:var(--bg-elevated);display:flex;align-items:center;justify-content:center;font-size:1.1rem;flex-shrink:0">${r.icon}</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:0.85rem;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.label}</div>
              <div style="font-size:0.7rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.sub}</div>
            </div>
            <span style="font-size:0.6rem;padding:2px 8px;background:var(--accent-light);color:var(--accent);border-radius:8px;font-weight:600;flex-shrink:0">${{ finance: 'مالی', inventory: 'انبار', crm: 'فروش', hr: 'HR' }[r.tab] || r.tab}</span>
          </div>
        `).join('')}
      </div>`;
  }

  function go(tab) { App.navigateTo(tab); }
  function fmt(n) { return '؋ ' + new Intl.NumberFormat('fa-IR').format(Math.round(n || 0)); }

  pub.open = open;
  pub.close = close;
  pub.doSearch = doSearch;
  pub.go = go;
  return pub;
})();
