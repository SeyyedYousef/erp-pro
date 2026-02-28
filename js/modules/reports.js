/**
 * ERP PRO — Financial Reports Module
 * Balance Sheet, P&L, Cash Flow, Aging Report
 */
window.ReportsModule = (() => {
  'use strict';
  let cId = null;
  let activeReport = 'pl';
  const pub = {};

  function render(container, company) {
    cId = company?.id;
    container.innerHTML = `
      <div class="page-enter" style="padding-bottom:20px">
        <div class="page-header">
          <div class="page-header-inner">
            <div>
              <div class="page-title">📊 گزارشات مالی</div>
              <div class="page-subtitle">${company?.name || ''}</div>
            </div>
            <button class="btn-icon" onclick="ReportsModule.exportPDF()">📄</button>
          </div>
          <div class="sub-tabs" style="overflow-x:auto">
            ${['pl', 'bs', 'cf', 'aging'].map(t => `
              <button class="sub-tab ${t === activeReport ? 'active' : ''}" onclick="ReportsModule.setReport('${t}')">
                ${{ pl: 'سود و زیان', bs: 'ترازنامه', cf: 'جریان نقدی', aging: 'سنی بدهکاران' }[t]}
              </button>
            `).join('')}
          </div>
        </div>
        <div id="report-content"></div>
      </div>
    `;
    renderReport();
  }

  function setReport(r) {
    activeReport = r;
    document.querySelectorAll('.sub-tab').forEach(b => b.classList.remove('active'));
    event?.target?.classList.add('active');
    renderReport();
  }

  function renderReport() {
    const el = document.getElementById('report-content');
    if (!el) return;
    switch (activeReport) {
      case 'pl': renderPL(el); break;
      case 'bs': renderBS(el); break;
      case 'cf': renderCF(el); break;
      case 'aging': renderAging(el); break;
    }
  }

  // ---- P&L (Profit & Loss) ----
  function renderPL(el) {
    const txns = DB.Finance.getTransactions(cId);
    const invoices = DB.Finance.getInvoices(cId);
    const thisMonth = new Date().toISOString().split('T')[0].substring(0, 7);
    const monthTxns = txns.filter(t => t.date?.startsWith(thisMonth));
    const allIncome = txns.filter(t => t.type === 'income');
    const allExpense = txns.filter(t => t.type === 'expense');
    const monthIncome = monthTxns.filter(t => t.type === 'income');
    const monthExpense = monthTxns.filter(t => t.type === 'expense');
    const totalIncome = allIncome.reduce((s, t) => s + (t.amount || 0), 0);
    const totalExpense = allExpense.reduce((s, t) => s + (t.amount || 0), 0);
    const mIncome = monthIncome.reduce((s, t) => s + (t.amount || 0), 0);
    const mExpense = monthExpense.reduce((s, t) => s + (t.amount || 0), 0);
    const netProfit = totalIncome - totalExpense;
    const mNetProfit = mIncome - mExpense;

    // Group expenses by category
    const categories = {};
    allExpense.forEach(t => {
      const cat = t.category || 'سایر';
      categories[cat] = (categories[cat] || 0) + (t.amount || 0);
    });
    const catEntries = Object.entries(categories).sort((a, b) => b[1] - a[1]);
    const catColors = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#f97316', '#ec4899'];

    el.innerHTML = `
      <div style="padding:16px">
        <!-- Period Card -->
        <div class="card" style="background:linear-gradient(135deg,#0f172a,#1e1b4b);border:1px solid rgba(99,102,241,0.3);padding:20px;margin-bottom:16px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
            <div style="font-size:0.85rem;font-weight:700;color:white">صورت سود و زیان</div>
            <div style="font-size:0.65rem;color:var(--text-muted)">کل دوره</div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;text-align:center">
            <div>
              <div style="font-size:0.65rem;color:var(--text-muted)">درآمد کل</div>
              <div style="font-size:1.1rem;font-weight:800;color:var(--emerald)">${fmt(totalIncome)}</div>
            </div>
            <div>
              <div style="font-size:0.65rem;color:var(--text-muted)">هزینه کل</div>
              <div style="font-size:1.1rem;font-weight:800;color:var(--rose)">${fmt(totalExpense)}</div>
            </div>
            <div>
              <div style="font-size:0.65rem;color:var(--text-muted)">سود خالص</div>
              <div style="font-size:1.1rem;font-weight:800;color:${netProfit >= 0 ? 'var(--emerald)' : 'var(--rose)'}">${fmt(netProfit)}</div>
            </div>
          </div>
          ${totalIncome > 0 ? `
            <div style="display:flex;gap:2px;margin-top:16px;height:8px;border-radius:4px;overflow:hidden">
              <div style="width:${Math.round(totalIncome / (totalIncome + totalExpense) * 100)}%;background:var(--emerald);border-radius:4px"></div>
              <div style="width:${Math.round(totalExpense / (totalIncome + totalExpense) * 100)}%;background:var(--rose);border-radius:4px"></div>
            </div>
            <div style="display:flex;justify-content:space-between;margin-top:4px;font-size:0.6rem;color:var(--text-muted)">
              <span>درآمد ${Math.round(totalIncome / (totalIncome + totalExpense) * 100)}%</span>
              <span>هزینه ${Math.round(totalExpense / (totalIncome + totalExpense) * 100)}%</span>
            </div>
          ` : ''}
        </div>

        <!-- This Month Card -->
        <div class="card" style="padding:16px;margin-bottom:16px">
          <div style="font-size:0.8rem;font-weight:700;margin-bottom:12px">📅 این ماه</div>
          ${reportRow('درآمد ماه', mIncome, 'var(--emerald)')}
          ${reportRow('هزینه ماه', mExpense, 'var(--rose)')}
          <div style="border-top:2px solid var(--accent);margin-top:8px;padding-top:8px">
            ${reportRow('سود خالص ماه', mNetProfit, mNetProfit >= 0 ? 'var(--emerald)' : 'var(--rose)', true)}
          </div>
        </div>

        <!-- Expense Categories -->
        ${catEntries.length > 0 ? `
          <div class="card" style="padding:16px">
            <div style="font-size:0.8rem;font-weight:700;margin-bottom:12px">📊 ترکیب هزینه‌ها</div>
            ${catEntries.map(([cat, amount], i) => `
              <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--divider)">
                <div style="width:10px;height:10px;border-radius:3px;background:${catColors[i % catColors.length]};flex-shrink:0"></div>
                <div style="flex:1;font-size:0.8rem">${cat}</div>
                <div style="font-size:0.8rem;font-weight:700;font-family:var(--font-en)">${fmt(amount)} ؋</div>
                <div style="font-size:0.65rem;color:var(--text-muted);width:35px;text-align:left">${totalExpense > 0 ? Math.round(amount / totalExpense * 100) : 0}%</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  // ---- Balance Sheet ----
  function renderBS(el) {
    const cashAccounts = DB.Finance.getCashAccounts(cId);
    const totalCash = cashAccounts.reduce((s, a) => s + (a.balance || 0), 0);
    const invoicesReceivable = DB.Finance.getInvoices(cId, 'sale').filter(i => i.status !== 'paid');
    const receivable = invoicesReceivable.reduce((s, i) => s + (i.remainAmount || i.totalAmount || 0), 0);
    const invoicesPayable = DB.Finance.getInvoices(cId, 'purchase').filter(i => i.status !== 'paid');
    const payable = invoicesPayable.reduce((s, i) => s + (i.remainAmount || i.totalAmount || 0), 0);
    const products = DB.Inventory.getProducts(cId);
    const inventoryValue = products.reduce((s, p) => s + ((p.stock || 0) * (p.costPrice || p.price || 0)), 0);
    const equipment = DB.Inventory.getEquipment(cId);
    const equipmentValue = equipment.reduce((s, e) => s + (e.value || 0), 0);
    const totalAssets = totalCash + receivable + inventoryValue + equipmentValue;
    const totalLiabilities = payable;
    const equity = totalAssets - totalLiabilities;

    el.innerHTML = `
      <div style="padding:16px">
        <div class="card" style="background:linear-gradient(135deg,#0f172a,#1e1b4b);border:1px solid rgba(99,102,241,0.3);padding:20px;margin-bottom:16px;text-align:center">
          <div style="font-size:0.85rem;font-weight:700;color:white;margin-bottom:16px">ترازنامه</div>
          <div style="font-size:2rem;font-weight:800;color:var(--accent)">${fmt(totalAssets)} ؋</div>
          <div style="font-size:0.7rem;color:var(--text-muted);margin-top:4px">کل دارایی‌ها</div>
        </div>

        <!-- Assets -->
        <div class="card" style="padding:16px;margin-bottom:12px">
          <div style="font-size:0.8rem;font-weight:700;margin-bottom:12px;color:var(--emerald)">📗 دارایی‌ها</div>
          ${reportRow('وجه نقد و بانک', totalCash, 'var(--emerald)')}
          ${reportRow('حساب‌های دریافتنی', receivable, 'var(--accent)')}
          ${reportRow('موجودی انبار', inventoryValue, 'var(--violet)')}
          ${reportRow('تجهیزات و دارایی ثابت', equipmentValue, 'var(--cyan)')}
          <div style="border-top:2px solid var(--emerald);margin-top:8px;padding-top:8px">
            ${reportRow('جمع دارایی‌ها', totalAssets, 'var(--emerald)', true)}
          </div>
        </div>

        <!-- Liabilities -->
        <div class="card" style="padding:16px;margin-bottom:12px">
          <div style="font-size:0.8rem;font-weight:700;margin-bottom:12px;color:var(--rose)">📕 بدهی‌ها</div>
          ${reportRow('حساب‌های پرداختنی', payable, 'var(--rose)')}
          <div style="border-top:2px solid var(--rose);margin-top:8px;padding-top:8px">
            ${reportRow('جمع بدهی‌ها', totalLiabilities, 'var(--rose)', true)}
          </div>
        </div>

        <!-- Equity -->
        <div class="card" style="padding:16px;border:1px solid var(--accent)">
          <div style="font-size:0.8rem;font-weight:700;margin-bottom:12px;color:var(--accent)">📘 حقوق صاحبان سهام</div>
          ${reportRow('سرمایه (دارایی - بدهی)', equity, equity >= 0 ? 'var(--accent)' : 'var(--rose)', true)}
        </div>
      </div>
    `;
  }

  // ---- Cash Flow ----
  function renderCF(el) {
    const txns = DB.Finance.getTransactions(cId);
    const months = {};
    txns.forEach(t => {
      const m = (t.date || '').substring(0, 7);
      if (!m) return;
      if (!months[m]) months[m] = { income: 0, expense: 0 };
      if (t.type === 'income') months[m].income += (t.amount || 0);
      else months[m].expense += (t.amount || 0);
    });
    const sortedMonths = Object.entries(months).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12);
    let runningBalance = 0;

    el.innerHTML = `
      <div style="padding:16px">
        <div class="card" style="padding:16px;margin-bottom:12px">
          <div style="font-size:0.8rem;font-weight:700;margin-bottom:16px">📈 جریان نقدی ماهانه</div>
          ${sortedMonths.length === 0 ? '<div style="text-align:center;color:var(--text-muted);padding:20px">داده‌ای موجود نیست</div>' : ''}
          ${sortedMonths.reverse().map(([month, data]) => {
      const net = data.income - data.expense;
      runningBalance += net;
      const maxVal = Math.max(data.income, data.expense, 1);
      return `
              <div style="margin-bottom:16px">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                  <span style="font-size:0.8rem;font-weight:600">${month}</span>
                  <span style="font-size:0.8rem;font-weight:700;color:${net >= 0 ? 'var(--emerald)' : 'var(--rose)'}">${net >= 0 ? '+' : ''}${fmt(net)} ؋</span>
                </div>
                <div style="display:flex;gap:4px;height:8px">
                  <div style="width:${Math.round(data.income / maxVal * 100)}%;background:var(--emerald);border-radius:4px;transition:width 0.5s"></div>
                  <div style="width:${Math.round(data.expense / maxVal * 100)}%;background:var(--rose);border-radius:4px;transition:width 0.5s"></div>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:0.6rem;color:var(--text-muted);margin-top:2px">
                  <span>ورودی: ${fmt(data.income)}</span>
                  <span>خروجی: ${fmt(data.expense)}</span>
                </div>
              </div>
            `;
    }).join('')}
        </div>
      </div>
    `;
  }

  // ---- Aging Report ----
  function renderAging(el) {
    const invoices = DB.Finance.getInvoices(cId).filter(i => i.status !== 'paid');
    const today = new Date();
    const aging = { current: [], d30: [], d60: [], d90: [], d90plus: [] };
    invoices.forEach(i => {
      const due = new Date(i.dueDate || i.date);
      const days = Math.floor((today - due) / 86400000);
      const entry = { ...i, daysOverdue: days };
      if (days <= 0) aging.current.push(entry);
      else if (days <= 30) aging.d30.push(entry);
      else if (days <= 60) aging.d60.push(entry);
      else if (days <= 90) aging.d90.push(entry);
      else aging.d90plus.push(entry);
    });

    const sumArr = arr => arr.reduce((s, i) => s + (i.remainAmount || i.totalAmount || 0), 0);
    const buckets = [
      { key: 'current', label: 'جاری', color: 'var(--emerald)', items: aging.current },
      { key: 'd30', label: '۱-۳۰ روز', color: 'var(--amber)', items: aging.d30 },
      { key: 'd60', label: '۳۱-۶۰ روز', color: 'var(--orange,#f97316)', items: aging.d60 },
      { key: 'd90', label: '۶۱-۹۰ روز', color: 'var(--rose)', items: aging.d90 },
      { key: 'd90plus', label: '+۹۰ روز', color: '#dc2626', items: aging.d90plus },
    ];
    const totalOverdue = sumArr([...aging.d30, ...aging.d60, ...aging.d90, ...aging.d90plus]);

    el.innerHTML = `
      <div style="padding:16px">
        <div class="card" style="background:linear-gradient(135deg,#0f172a,#1e1b4b);border:1px solid rgba(244,63,94,0.3);padding:20px;margin-bottom:16px;text-align:center">
          <div style="font-size:0.7rem;color:var(--text-muted)">مجموع مطالبات معوق</div>
          <div style="font-size:2rem;font-weight:800;color:var(--rose);margin-top:4px">${fmt(totalOverdue)} ؋</div>
          <div style="font-size:0.65rem;color:var(--text-muted);margin-top:4px">${invoices.length} فاکتور پرداخت‌نشده</div>
        </div>

        ${buckets.map(b => `
          <div class="card" style="padding:14px;margin-bottom:8px;border-right:4px solid ${b.color}">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <div style="font-size:0.8rem;font-weight:700">${b.label}</div>
                <div style="font-size:0.65rem;color:var(--text-muted)">${b.items.length} فاکتور</div>
              </div>
              <div style="font-size:1rem;font-weight:800;color:${b.color}">${fmt(sumArr(b.items))} ؋</div>
            </div>
            ${b.items.length > 0 ? `
              <div style="margin-top:8px;border-top:1px solid var(--divider);padding-top:8px">
                ${b.items.slice(0, 5).map(i => `
                  <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:0.75rem">
                    <span>${i.customerName} — ${i.number}</span>
                    <span style="font-weight:600">${fmt(i.remainAmount || i.totalAmount)} ؋</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        `).join('')}
      </div>
    `;
  }

  function exportPDF() {
    const el = document.getElementById('report-content');
    if (!el) return;
    const co = DB.Companies.getById(cId);
    const title = { pl: 'صورت سود و زیان', bs: 'ترازنامه', cf: 'جریان نقدی', aging: 'گزارش سنی بدهکاران' }[activeReport];
    const html = `<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><title>${title}</title>
    <style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Vazirmatn,Tahoma,sans-serif;padding:40px;color:#1e293b;direction:rtl;background:#fff}
    .header{text-align:center;margin-bottom:30px;padding-bottom:20px;border-bottom:3px solid #6366f1}
    .header h1{font-size:24px;color:#6366f1}.header p{font-size:12px;color:#64748b;margin-top:4px}
    .content{font-size:14px;line-height:2}@media print{body{padding:20px}}</style></head><body>
    <div class="header"><h1>${co?.name || 'ERP Pro'}</h1><p>${title} — ${new Date().toLocaleDateString('fa-IR')}</p></div>
    <div class="content">${el.innerHTML}</div></body></html>`;
    const win = window.open('', '_blank', 'width=800,height=600');
    win.document.write(html); win.document.close();
    setTimeout(() => win.print(), 500);
    App.showToast('گزارش PDF آماده چاپ شد', 'success');
  }

  function reportRow(label, amount, color, bold) {
    return `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;font-size:${bold ? '0.9rem' : '0.8rem'};font-weight:${bold ? '800' : '500'}">
      <span>${label}</span>
      <span style="color:${color};font-family:var(--font-en);font-weight:${bold ? '800' : '700'}">${fmt(amount)} ؋</span>
    </div>`;
  }

  function fmt(n) { return '؋ ' + new Intl.NumberFormat('fa-IR').format(Math.round(n || 0)); }

  pub.render = render;
  pub.setReport = setReport;
  pub.exportPDF = exportPDF;
  return pub;
})();
