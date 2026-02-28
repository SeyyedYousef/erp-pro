/**
 * ERP PRO — Finance & Accounting Module
 * Double-entry, invoices, checks, cash/bank accounts, cash flow
 */

window.FinanceModule = (() => {
  'use strict';
  let activeSubTab = 'overview';
  let _cId = null;

  // ---- Public Reference Object (populated below) ----
  const pub = {};

  function render(container, company) {
    _cId = company.id;
    container.innerHTML = `
      <div class="finance-page">
        <div class="page-header">
          <div class="page-header-inner">
            <div>
              <div class="page-title">مالی و حسابداری</div>
              <div class="page-subtitle">حسابداری دوطرفه · فاکتور · چک</div>
            </div>
            <button class="btn-icon" onclick="window.FinanceModule.showTransactionForm()">➕</button>
          </div>
          <div class="sub-tabs">
            ${['overview', 'invoices', 'checks', 'accounts', 'ledger'].map(tab => `
              <button class="sub-tab ${tab === activeSubTab ? 'active' : ''}" data-tab="${tab}">
                ${{ overview: 'نمای کلی', invoices: 'فاکتورها', checks: 'چک‌ها', accounts: 'حساب‌ها', ledger: 'دفتر' }[tab]}
              </button>
            `).join('')}
          </div>
        </div>
        <div id="finance-tab-content"></div>
      </div>
    `;

    container.querySelectorAll('.sub-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSubTab = btn.dataset.tab;
        container.querySelectorAll('.sub-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderSubTab(document.getElementById('finance-tab-content'));
      });
    });

    renderSubTab(document.getElementById('finance-tab-content'));
  }

  function renderSubTab(el) {
    if (!el) return;
    switch (activeSubTab) {
      case 'overview': renderOverview(el); break;
      case 'invoices': renderInvoices(el); break;
      case 'checks': renderChecks(el); break;
      case 'accounts': renderAccounts(el); break;
      case 'ledger': renderLedger(el); break;
    }
  }

  // ---- Overview ----
  function renderOverview(el) {
    const s = DB.Finance.getSummary(_cId);
    const txs = DB.Finance.getTransactions(_cId).slice(-8).reverse();
    el.innerHTML = `
      <div class="finance-summary-card">
        <div class="finance-balance-label">موجودی کل حساب‌ها</div>
        <div class="finance-balance">${fmt(s.totalBalance)}</div>
        <div class="finance-period">؋ ماه جاری</div>
        <div style="display:flex;justify-content:center;gap:24px;margin-top:16px">
          <div style="text-align:center">
            <div style="color:rgba(255,255,255,0.9);font-size:1rem;font-weight:700">${fmt(s.income)}</div>
            <div style="color:rgba(255,255,255,0.6);font-size:0.7rem">درآمد</div>
          </div>
          <div style="width:1px;background:rgba(255,255,255,0.2)"></div>
          <div style="text-align:center">
            <div style="color:rgba(255,255,255,0.9);font-size:1rem;font-weight:700">${fmt(s.expense)}</div>
            <div style="color:rgba(255,255,255,0.6);font-size:0.7rem">هزینه</div>
          </div>
          <div style="width:1px;background:rgba(255,255,255,0.2)"></div>
          <div style="text-align:center">
            <div style="color:rgba(255,255,255,0.9);font-size:1rem;font-weight:700">${fmt(Math.abs(s.profit))}</div>
            <div style="color:rgba(255,255,255,0.6);font-size:0.7rem">${s.profit >= 0 ? 'سود' : 'زیان'}</div>
          </div>
        </div>
      </div>

      <div class="finance-quick-row">
        <div class="finance-quick-card fq-income">
          <div class="finance-quick-icon">📥</div>
          <div>
            <div style="font-size:0.7rem;color:var(--text-muted)">دریافتنی</div>
            <div style="font-size:1rem;font-weight:700;color:var(--emerald)">${fmt(s.receivable)}</div>
          </div>
        </div>
        <div class="finance-quick-card fq-expense">
          <div class="finance-quick-icon">📤</div>
          <div>
            <div style="font-size:0.7rem;color:var(--text-muted)">پرداختنی</div>
            <div style="font-size:1rem;font-weight:700;color:var(--rose)">${fmt(s.payable)}</div>
          </div>
        </div>
      </div>

      <div style="padding:0 16px 16px">
        <button class="btn-primary full-width" onclick="window.FinanceModule.showTransactionForm()">
          ➕ ثبت تراکنش جدید
        </button>
      </div>

      <div class="section-header">
        <span class="section-title">آخرین تراکنش‌ها</span>
        <div style="display:flex;gap:8px">
          <span class="badge badge-success">درآمد: ${fmt(s.income)}</span>
          <span class="badge badge-danger">هزینه: ${fmt(s.expense)}</span>
        </div>
      </div>
      <div class="recent-list">
        ${txs.length === 0 ? emptyState('💰', 'تراکنشی ثبت نشده', 'اولین تراکنش خود را ثبت کنید') :
        txs.map(tx => `
            <div class="list-item">
              <div class="list-item-avatar" style="background:${tx.type === 'income' ? 'var(--emerald-light)' : 'var(--rose-light)'};color:${tx.type === 'income' ? 'var(--emerald)' : 'var(--rose)'}">
                ${tx.type === 'income' ? '↑' : '↓'}
              </div>
              <div class="list-item-content">
                <div class="list-item-title">${tx.description}</div>
                <div class="list-item-subtitle">${tx.category || ''} · ${tx.date || ''}</div>
              </div>
              <div class="list-item-meta">
                <div class="list-item-value" style="color:${tx.type === 'income' ? 'var(--emerald)' : 'var(--rose)'}">
                  ${tx.type === 'income' ? '+' : '-'}${fmt(tx.amount)}
                </div>
              </div>
            </div>
          `).join('')}
      </div>
    `;
  }

  // ---- Invoices ----
  function renderInvoices(el) {
    const invoices = DB.Finance.getInvoices(_cId);
    let currentFilter = 'all';

    const renderList = (filter) => {
      let list = filter === 'all' ? invoices
        : filter === 'sale' || filter === 'purchase' ? invoices.filter(i => i.type === filter)
          : filter === 'overdue' ? invoices.filter(i => (i.dueDate || '') < new Date().toISOString().split('T')[0] && i.status !== 'paid')
            : invoices.filter(i => i.status === filter);
      return list.map(inv => invoiceCard(inv)).join('') || emptyState('🧾', 'فاکتوری یافت نشد', '');
    };

    el.innerHTML = `
      <div style="padding:16px 16px 0">
        <button class="btn-primary full-width" onclick="window.FinanceModule.showInvoiceForm()">➕ فاکتور جدید</button>
      </div>
      <div class="filter-chips">
        ${['all', 'sale', 'purchase', 'draft', 'paid', 'overdue'].map(f => `
          <button class="chip ${f === 'all' ? 'active' : ''}" data-filter="${f}">
            ${{ all: 'همه', sale: 'فروش', purchase: 'خرید', draft: 'پیش‌نویس', paid: 'پرداخت‌شده', overdue: 'سررسید' }[f]}
          </button>`).join('')}
      </div>
      <div id="invoice-list">${renderList('all')}</div>
    `;

    el.querySelectorAll('.chip').forEach(chip => {
      chip.addEventListener('click', () => {
        currentFilter = chip.dataset.filter;
        el.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        document.getElementById('invoice-list').innerHTML = renderList(currentFilter);
      });
    });
  }

  function invoiceCard(inv) {
    const statusMap = { draft: ['پیش‌نویس', 'badge-neutral'], sent: ['ارسال‌شده', 'badge-info'], paid: ['پرداخت‌شده', 'badge-success'], overdue: ['سررسید', 'badge-danger'] };
    const [statusLabel, statusClass] = statusMap[inv.status] || ['نامشخص', 'badge-neutral'];
    return `
      <div class="invoice-card" onclick="window.FinanceModule.showInvoiceDetail('${inv.id}')">
        <div style="padding:12px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start">
            <div>
              <div style="font-size:0.85rem;font-weight:700">${inv.number}</div>
              <div style="font-size:0.75rem;color:var(--text-muted)">${inv.customerName || 'نامشخص'}</div>
            </div>
            <span class="badge ${statusClass}">${statusLabel}</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px">
            <div style="font-size:1.1rem;font-weight:800;color:var(--text-primary)">${fmt(inv.totalAmount)}</div>
            <div style="font-size:0.7rem;color:var(--text-muted)">سررسید: ${inv.dueDate || '-'}</div>
          </div>
        </div>
      </div>
    `;
  }

  // ---- Checks ----
  function renderChecks(el) {
    const checks = DB.Finance.getChecks(_cId);
    el.innerHTML = `
      <div style="padding:16px 16px 0">
        <button class="btn-primary full-width" onclick="window.FinanceModule.showCheckForm()">➕ ثبت چک جدید</button>
      </div>
      <div class="section-header">
        <span class="section-title">چک‌های دریافتنی</span>
        <span class="badge badge-success">${fmt(checks.filter(c => c.type === 'received' && c.status === 'pending').reduce((s, c) => s + c.amount, 0))} ؋</span>
      </div>
      ${checks.filter(c => c.type === 'received').map(ch => checkCard(ch)).join('') || emptyState('💳', 'چک دریافتنی ندارید', '')}
      <div class="section-header">
        <span class="section-title">چک‌های پرداختنی</span>
        <span class="badge badge-danger">${fmt(checks.filter(c => c.type === 'issued' && c.status === 'pending').reduce((s, c) => s + c.amount, 0))} ؋</span>
      </div>
      ${checks.filter(c => c.type === 'issued').map(ch => checkCard(ch)).join('') || emptyState('💳', 'چک پرداختنی ندارید', '')}
    `;
  }

  function checkCard(ch) {
    const today = new Date().toISOString().split('T')[0];
    const isOverdue = ch.dueDate < today && ch.status === 'pending';
    const statusColor = ch.status === 'cashed' ? 'var(--emerald)' : isOverdue ? 'var(--rose)' : 'var(--amber)';
    return `
      <div class="check-card">
        <div style="width:44px;height:44px;border-radius:10px;background:${ch.type === 'received' ? 'var(--emerald-light)' : 'var(--rose-light)'};display:flex;align-items:center;justify-content:center;font-size:1.3rem;flex-shrink:0">
          ${ch.type === 'received' ? '📥' : '📤'}
        </div>
        <div style="flex:1">
          <div style="font-size:0.85rem;font-weight:700">چک ${ch.number}</div>
          <div style="font-size:0.75rem;color:var(--text-muted)">${ch.bank || ''} · ${ch.drawer || ''}</div>
          <div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px">سررسید: ${ch.dueDate}</div>
        </div>
        <div style="text-align:left">
          <div class="check-amount">${fmt(ch.amount)}</div>
          <div style="font-size:0.65rem;color:${statusColor};font-weight:700">${ch.status === 'cashed' ? 'وصول‌شده' : isOverdue ? 'سررسید' : 'در انتظار'}</div>
        </div>
        ${ch.status === 'pending' ? `<button class="btn-icon" onclick="window.FinanceModule.cashCheck('${ch.id}')">✓</button>` : ''}
      </div>
    `;
  }

  // ---- Accounts ----
  function renderAccounts(el) {
    const accounts = DB.Finance.getCashAccounts(_cId);
    el.innerHTML = `
      <div style="padding:16px 16px 0">
        <button class="btn-primary full-width" onclick="window.FinanceModule.showAccountForm()">➕ حساب جدید</button>
      </div>
      <div class="section-header"><span class="section-title">حساب‌های مالی</span></div>
      ${accounts.map(acc => `
        <div class="account-card">
          <div class="account-icon" style="background:${acc.type === 'cash' ? 'var(--amber-light)' : acc.type === 'bank' ? 'var(--cyan-light)' : 'var(--violet-light)'}">
            ${acc.type === 'cash' ? '💵' : acc.type === 'bank' ? '🏦' : '💼'}
          </div>
          <div style="flex:1">
            <div style="font-size:0.9rem;font-weight:700">${acc.name}</div>
            <div style="font-size:0.72rem;color:var(--text-muted)">${acc.accountNumber || (acc.type === 'cash' ? 'نقدی' : 'تنخواه')}</div>
          </div>
          <div style="text-align:left">
            <div style="font-size:1rem;font-weight:800">${fmt(acc.balance)}</div>
            <div style="font-size:0.65rem;color:var(--text-muted)">${acc.currency || 'AFN'}</div>
          </div>
        </div>
      `).join('') || emptyState('🏦', 'حسابی تعریف نشده', '')}
      <div class="section-header" style="margin-top:8px"><span class="section-title">تراکنش‌ها</span></div>
      ${DB.Finance.getTransactions(_cId).reverse().slice(0, 15).map(tx => `
        <div style="margin:0 16px 6px">
          <div class="card" style="padding:12px;display:flex;align-items:center;gap:12px">
            <div style="width:36px;height:36px;border-radius:8px;background:${tx.type === 'income' ? 'var(--emerald-light)' : 'var(--rose-light)'};display:flex;align-items:center;justify-content:center;color:${tx.type === 'income' ? 'var(--emerald)' : 'var(--rose)'}">
              ${tx.type === 'income' ? '↑' : '↓'}
            </div>
            <div style="flex:1">
              <div style="font-size:0.85rem;font-weight:600">${tx.description}</div>
              <div style="font-size:0.7rem;color:var(--text-muted)">${tx.date || ''}</div>
            </div>
            <div style="font-size:0.9rem;font-weight:700;color:${tx.type === 'income' ? 'var(--emerald)' : 'var(--rose)'}">
              ${tx.type === 'income' ? '+' : '-'}${fmt(tx.amount)}
            </div>
          </div>
        </div>
      `).join('')}
    `;
  }

  // ---- Ledger ----
  function renderLedger(el) {
    const journals = DB.Finance.getJournals(_cId).reverse().slice(0, 20);
    el.innerHTML = `
      <div style="padding:16px">
        <div style="background:var(--accent-light);border:1px solid var(--border);border-radius:12px;padding:12px;font-size:0.8rem;color:var(--text-secondary);line-height:1.6">
          📚 <strong>حسابداری دوطرفه:</strong> هر تراکنش به صورت خودکار در دفتر کل ثبت می‌شود.
        </div>
      </div>
      <div class="section-header"><span class="section-title">دفتر روزنامه</span></div>
      ${journals.length === 0 ? emptyState('📚', 'دفتری ثبت نشده', '') :
        journals.map(j => `
          <div style="margin:0 16px 8px">
            <div class="card" style="padding:0;overflow:hidden">
              <div style="padding:10px 14px;background:var(--bg-elevated);display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--divider)">
                <div>
                  <span style="font-size:0.8rem;font-weight:700">${j.number}</span>
                  <span style="font-size:0.7rem;color:var(--text-muted);margin-right:8px">${j.date || ''}</span>
                </div>
                <span class="badge badge-accent">${fmt(j.amount)}</span>
              </div>
              <div style="padding:8px 14px;font-size:0.8rem;color:var(--text-secondary)">${j.description}</div>
              ${(j.lines || []).map(l => `
                <div class="ledger-row">
                  <span style="color:var(--text-secondary)">${l.account}</span>
                  <span class="ledger-debit">${l.debit ? fmt(l.debit) : ''}</span>
                  <span class="ledger-credit">${l.credit ? fmt(l.credit) : ''}</span>
                </div>
              `).join('')}
            </div>
          </div>
        `).join('')}
    `;
  }

  // ---- Forms ----
  function showTransactionForm() {
    const accounts = DB.Finance.getCashAccounts(_cId);
    const cats = { income: ['فروش', 'خدمات', 'سایر درآمد', 'وام دریافتی'], expense: ['اجاره', 'حقوق', 'خرید مواد', 'آب و برق', 'تبلیغات', 'سایر'] };
    showModal('ثبت تراکنش', `
      <div class="form-group">
        <label>نوع</label>
        <select id="tx-type" class="form-select" onchange="
          var t=this.value;var cats=${JSON.stringify(cats)};
          var sel=document.getElementById('tx-cat');
          if(sel)sel.innerHTML=(cats[t]||[]).map(c=>'&lt;option&gt;'+c+'&lt;/option&gt;').join('');">
          <option value="income">درآمد</option>
          <option value="expense">هزینه</option>
        </select>
      </div>
      <div class="form-group"><label>شرح <span style="color:var(--rose)">*</span></label><input type="text" id="tx-desc" class="form-input" placeholder="توضیح تراکنش" required/></div>
      <div class="form-row">
        <div class="form-group"><label>مبلغ (؋) <span style="color:var(--rose)">*</span></label><input type="number" id="tx-amount" class="form-input" placeholder="0" min="1" required/></div>
        <div class="form-group"><label>تاریخ</label><input type="date" id="tx-date" class="form-input" value="${new Date().toISOString().split('T')[0]}"/></div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>دسته‌بندی</label>
          <select id="tx-cat" class="form-select">
            ${cats.income.map(c => `<option>${c}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>حساب</label>
          <select id="tx-account" class="form-select">
            <option value="">بدون حساب</option>
            ${accounts.map(a => `<option value="${a.id}">${a.name}</option>`).join('')}
          </select>
        </div>
      </div>
    `, () => {
      const type = document.getElementById('tx-type').value;
      const desc = document.getElementById('tx-desc').value.trim();
      const amount = parseFloat(document.getElementById('tx-amount').value);
      const date = document.getElementById('tx-date').value;
      const category = document.getElementById('tx-cat').value;
      const accountId = document.getElementById('tx-account').value || null;
      if (!desc || !amount || amount <= 0) {
        App.showToast('لطفاً شرح و مبلغ معتبر وارد کنید', 'error');
        if (!desc) document.getElementById('tx-desc').style.borderColor = '#f43f5e';
        if (!amount || amount <= 0) document.getElementById('tx-amount').style.borderColor = '#f43f5e';
        return false;
      }
      DB.Finance.createTransaction({ type, description: desc, amount, date, category, accountId }, _cId);
      App.showToast('تراکنش ثبت شد', 'success');
      return true;
    });
  }

  function showInvoiceForm() {
    const customers = DB.CRM.getCustomers(_cId);
    showModal('فاکتور جدید', `
      <div class="form-group">
        <label>نوع <span style="color:var(--rose)">*</span></label>
        <select id="inv-type" class="form-select">
          <option value="sale">فاکتور فروش</option>
          <option value="purchase">فاکتور خرید</option>
        </select>
      </div>
      <div class="form-group">
        <label>نام طرف حساب <span style="color:var(--rose)">*</span></label>
        <input type="text" id="inv-customer-name" class="form-input" placeholder="نام مشتری یا تامین‌کننده" list="customer-list" required/>
        <datalist id="customer-list">${customers.map(c => '<option value="' + c.name + '">').join('')}</datalist>
      </div>
      <div class="form-row">
        <div class="form-group"><label>مبلغ کل (؋) <span style="color:var(--rose)">*</span></label><input type="number" id="inv-amount" class="form-input" placeholder="0" min="1" required/></div>
        <div class="form-group"><label>مالیات (؋)</label><input type="number" id="inv-tax" class="form-input" placeholder="0"/></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>تاریخ صدور <span style="color:var(--rose)">*</span></label><input type="date" id="inv-date" class="form-input" value="${new Date().toISOString().split('T')[0]}" required/></div>
        <div class="form-group"><label>سررسید</label><input type="date" id="inv-due" class="form-input"/></div>
      </div>
      <div class="form-group">
        <label>توضیحات</label>
        <textarea id="inv-desc" class="form-input" rows="2" placeholder="توضیحات اختیاری..." style="resize:vertical"></textarea>
      </div>
      <div style="font-size:0.6rem;color:var(--text-muted);margin-top:4px">فیلدهای ستاره‌دار (<span style="color:var(--rose)">*</span>) اجباری هستند</div>
    `, () => {
      const customerName = document.getElementById('inv-customer-name').value.trim();
      const totalAmount = parseFloat(document.getElementById('inv-amount').value);
      const invDate = document.getElementById('inv-date').value;
      // Strong validation
      const errors = [];
      if (!customerName) errors.push('نام طرف حساب');
      if (!totalAmount || totalAmount <= 0) errors.push('مبلغ معتبر');
      if (!invDate) errors.push('تاریخ صدور');
      if (errors.length > 0) {
        App.showToast('لطفاً ' + errors.join(' و ') + ' را وارد کنید', 'error');
        if (!customerName) document.getElementById('inv-customer-name').style.borderColor = '#f43f5e';
        if (!totalAmount || totalAmount <= 0) document.getElementById('inv-amount').style.borderColor = '#f43f5e';
        if (!invDate) document.getElementById('inv-date').style.borderColor = '#f43f5e';
        return false;
      }
      DB.Finance.createInvoice({ type: document.getElementById('inv-type').value, customerName, totalAmount, tax: parseFloat(document.getElementById('inv-tax').value) || 0, date: invDate, dueDate: document.getElementById('inv-due').value, description: (document.getElementById('inv-desc')?.value || '').trim(), lines: [] }, _cId);
      App.showToast('فاکتور صادر شد ✅', 'success');
      return true;
    });
  }

  function showCheckForm() {
    showModal('ثبت چک', `
      <div class="form-row">
        <div class="form-group"><label>نوع چک</label><select id="ch-type" class="form-select"><option value="received">دریافتنی</option><option value="issued">پرداختنی</option></select></div>
        <div class="form-group"><label>شماره چک</label><input type="text" id="ch-num" class="form-input" placeholder="CH-100"/></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>مبلغ (افغانی)</label><input type="number" id="ch-amount" class="form-input" placeholder="0"/></div>
        <div class="form-group"><label>سررسید</label><input type="date" id="ch-due" class="form-input"/></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>بانک</label><input type="text" id="ch-bank" class="form-input"/></div>
        <div class="form-group"><label>صادرکننده</label><input type="text" id="ch-drawer" class="form-input"/></div>
      </div>
    `, () => {
      const number = document.getElementById('ch-num').value.trim();
      const amount = parseFloat(document.getElementById('ch-amount').value);
      const dueDate = document.getElementById('ch-due').value;
      if (!number || !amount || !dueDate) { App.showToast('اطلاعات ناقص است', 'error'); return false; }
      DB.Finance.createCheck({ type: document.getElementById('ch-type').value, number, amount, dueDate, bank: document.getElementById('ch-bank').value, drawer: document.getElementById('ch-drawer').value, status: 'pending' }, _cId);
      App.showToast('چک ثبت شد', 'success');
      return true;
    });
  }

  function showAccountForm() {
    showModal('حساب جدید', `
      <div class="form-group"><label>نام حساب</label><input type="text" id="acc-name" class="form-input" placeholder="مثلاً: صندوق شعبه"/></div>
      <div class="form-row">
        <div class="form-group"><label>نوع</label><select id="acc-type" class="form-select"><option value="cash">نقدی</option><option value="bank">بانکی</option><option value="petty">تنخواه</option></select></div>
        <div class="form-group"><label>موجودی اولیه</label><input type="number" id="acc-balance" class="form-input" placeholder="0"/></div>
      </div>
      <div class="form-group"><label>شماره حساب</label><input type="text" id="acc-number" class="form-input" placeholder="اختیاری"/></div>
    `, () => {
      const name = document.getElementById('acc-name').value.trim();
      if (!name) { App.showToast('نام حساب را وارد کنید', 'error'); return false; }
      DB.Finance.createCashAccount({ name, type: document.getElementById('acc-type').value, balance: parseFloat(document.getElementById('acc-balance').value) || 0, accountNumber: document.getElementById('acc-number').value, currency: 'AFN' }, _cId);
      App.showToast('حساب اضافه شد', 'success');
      return true;
    });
  }

  function showInvoiceDetail(id) {
    const inv = DB.Finance.getInvoices(_cId).find(i => i.id === id);
    if (!inv) return;
    const co = DB.Companies.getById(_cId);
    showModal(`فاکتور ${inv.number}`, `
      <div style="display:flex;justify-content:space-between;margin-bottom:16px">
        <div>
          <div style="font-size:1rem;font-weight:700">${inv.customerName}</div>
          <div style="font-size:0.75rem;color:var(--text-muted)">تاریخ: ${inv.date} | سررسید: ${inv.dueDate || '-'}</div>
        </div>
      </div>
      <div style="font-size:1.4rem;font-weight:800;text-align:center;padding:16px 0;color:var(--accent)">؋ ${new Intl.NumberFormat('fa-IR').format(inv.totalAmount)}</div>
      ${inv.description ? `<div style="font-size:0.8rem;color:var(--text-muted);text-align:center;margin-bottom:12px">📝 ${inv.description}</div>` : ''}
      ${inv.tax ? `<div style="font-size:0.75rem;color:var(--text-muted);text-align:center">شامل مالیات: ؋ ${new Intl.NumberFormat('fa-IR').format(inv.tax)}</div>` : ''}
      <div style="display:flex;gap:8px;margin-top:16px">
        ${inv.status !== 'paid' ? `<button class="btn-success" style="flex:1" onclick="window.FinanceModule.markInvoicePaid('${inv.id}')">✓ ثبت پرداخت</button>` : ''}
        <button class="btn-primary" style="flex:1" onclick="window.FinanceModule.exportInvoicePDF('${inv.id}')">🖨️ چاپ فاکتور</button>
      </div>
    `, null);
  }

  function exportInvoicePDF(id) {
    const inv = DB.Finance.getInvoices(_cId).find(i => i.id === id);
    if (!inv) return;
    const co = DB.Companies.getById(_cId);
    const statusText = inv.status === 'paid' ? 'پرداخت شده ✅' : inv.status === 'overdue' ? 'سررسید شده ❌' : 'در انتظار پرداخت ⏳';
    const statusColor = inv.status === 'paid' ? '#10b981' : inv.status === 'overdue' ? '#f43f5e' : '#f59e0b';
    const refCode = 'REF-' + (inv.id || '').toUpperCase().substr(0, 8);
    const persDate = new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date());

    const html = `<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8">
        <title>فاکتور ${inv.number}</title>
        <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family:Vazirmatn,Tahoma,sans-serif; padding:40px; color:#1e293b; direction:rtl; background:#fff; }
        .inv-header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:32px; padding-bottom:20px; border-bottom:3px solid #6366f1; }
        .inv-logo h1 { font-size:28px; color:#6366f1; margin-bottom:4px; }
        .inv-logo p { font-size:12px; color:#64748b; line-height:1.8; }
        .inv-number { text-align:left; }
        .inv-number h2 { font-size:20px; color:#334155; }
        .inv-number .badge { display:inline-block; padding:4px 12px; border-radius:20px; font-size:12px; font-weight:700; color:#fff; background:${statusColor}; margin-top:8px; }
        .inv-number .ref { font-size:10px; color:#94a3b8; margin-top:4px; font-family:monospace; direction:ltr; }
        .inv-info { display:grid; grid-template-columns:1fr 1fr; gap:24px; margin-bottom:32px; }
        .inv-info-block h3 { font-size:13px; color:#6366f1; margin-bottom:8px; font-weight:700; }
        .inv-info-block p { font-size:14px; color:#334155; line-height:1.8; }
        .inv-table { width:100%; border-collapse:collapse; margin-bottom:32px; }
        .inv-table th { background:#f1f5f9; padding:12px 16px; text-align:right; font-size:13px; font-weight:700; color:#475569; border-bottom:2px solid #e2e8f0; }
        .inv-table td { padding:12px 16px; font-size:14px; color:#334155; border-bottom:1px solid #f1f5f9; }
        .inv-total { display:flex; justify-content:flex-end; }
        .inv-total-box { background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:20px; min-width:280px; }
        .inv-total-row { display:flex; justify-content:space-between; padding:6px 0; font-size:14px; }
        .inv-total-row.grand { border-top:2px solid #6366f1; margin-top:8px; padding-top:12px; font-weight:800; font-size:18px; color:#6366f1; }
        .inv-stamp { display:flex; justify-content:space-between; align-items:flex-end; margin-top:40px; padding-top:20px; border-top:2px dashed #e2e8f0; }
        .stamp-circle { width:110px; height:110px; border:3px solid ${statusColor}; border-radius:50%; display:flex; align-items:center; justify-content:center; text-align:center; font-size:11px; font-weight:800; color:${statusColor}; transform:rotate(-15deg); opacity:0.6; }
        .inv-footer { text-align:center; margin-top:30px; padding-top:16px; border-top:1px solid #e2e8f0; font-size:10px; color:#94a3b8; }
        @media print { body { padding:20px; } }
        </style></head><body>
        <div class="inv-header">
          <div class="inv-logo">
            <h1>${co?.name || 'ERP Pro'}</h1>
            <p>سیستم مدیریت سازمانی</p>
            ${co?.phone ? '<p>📞 ' + co.phone + '</p>' : ''}
            ${co?.address ? '<p>📍 ' + co.address + '</p>' : ''}
          </div>
          <div class="inv-number">
            <h2>فاکتور ${inv.number}</h2>
            <div class="badge">${statusText}</div>
            <div class="ref">${refCode}</div>
          </div>
        </div>
        <div class="inv-info">
          <div class="inv-info-block">
            <h3>${inv.type === 'sale' ? '👤 مشتری' : '🏭 تامین‌کننده'}</h3>
            <p>${inv.customerName}</p>
          </div>
          <div class="inv-info-block">
            <h3>📅 تاریخ‌ها</h3>
            <p>تاریخ صدور: ${inv.date}<br>سررسید: ${inv.dueDate || '—'}</p>
          </div>
        </div>
        ${inv.description ? '<div style="background:#f8fafc;padding:12px;border-radius:8px;margin-bottom:20px;font-size:13px;color:#475569"><strong>📝 توضیحات:</strong> ' + inv.description + '</div>' : ''}
        <table class="inv-table">
          <thead><tr><th>#</th><th>شرح</th><th>مبلغ (؋)</th></tr></thead>
          <tbody>
            <tr><td>۱</td><td>مبلغ اصلی</td><td>${new Intl.NumberFormat('fa-IR').format(inv.totalAmount - (inv.tax || 0))}</td></tr>
            ${inv.tax ? '<tr><td>۲</td><td>مالیات</td><td>' + new Intl.NumberFormat('fa-IR').format(inv.tax) + '</td></tr>' : ''}
          </tbody>
        </table>
        <div class="inv-total"><div class="inv-total-box">
          <div class="inv-total-row"><span>مبلغ قبل از مالیات</span><span>؋ ${new Intl.NumberFormat('fa-IR').format(inv.totalAmount - (inv.tax || 0))}</span></div>
          ${inv.tax ? '<div class="inv-total-row"><span>مالیات</span><span>؋ ' + new Intl.NumberFormat('fa-IR').format(inv.tax) + '</span></div>' : ''}
          <div class="inv-total-row grand"><span>جمع کل</span><span>؋ ${new Intl.NumberFormat('fa-IR').format(inv.totalAmount)}</span></div>
        </div></div>
        <div class="inv-stamp">
          <div>
            <div style="font-size:11px;color:#64748b;margin-bottom:6px">امضا و مهر:</div>
            <div style="width:180px;height:50px;border-bottom:1px solid #cbd5e1"></div>
          </div>
          <div class="stamp-circle">${inv.status === 'paid' ? 'پرداخت<br>شده' : 'در انتظار<br>پرداخت'}</div>
        </div>
        <div class="inv-footer">
          <p>این فاکتور توسط سیستم ERP Pro صادر شده است — ${persDate} — کد پیگیری: ${refCode}</p>
        </div>
        </body></html>`;

    const win = window.open('', '_blank', 'width=800,height=600');
    win.document.write(html);
    win.document.close();
    setTimeout(() => { win.print(); }, 500);
    App.showToast('فاکتور آماده چاپ شد 🖨️', 'success');
  }

  function cashCheck(id) {
    DB.Finance.updateCheck(id, { status: 'cashed' }, _cId);
    App.showToast('چک وصول شد', 'success');
    App.refresh();
  }

  function markInvoicePaid(id) {
    const inv = DB.Finance.getInvoices(_cId).find(i => i.id === id);
    if (inv) {
      DB.Finance.updateInvoice(id, { status: 'paid', paidAmount: inv.totalAmount, remainAmount: 0 }, _cId);
      closeModal();
      App.showToast('فاکتور پرداخت‌شده ثبت شد', 'success');
      App.refresh();
    }
  }

  // ---- Helpers ----
  function fmt(n) { return '؋ ' + new Intl.NumberFormat('fa-IR').format(Math.round(n || 0)); }
  function emptyState(icon, title, subtitle) {
    return `<div class="empty-state"><div class="empty-state-icon">${icon}</div><h3>${title}</h3>${subtitle ? `<p>${subtitle}</p>` : ''}</div>`;
  }

  // Assign all public methods
  pub.render = render;
  pub.showTransactionForm = showTransactionForm;
  pub.showInvoiceForm = showInvoiceForm;
  pub.showCheckForm = showCheckForm;
  pub.showAccountForm = showAccountForm;
  pub.showInvoiceDetail = showInvoiceDetail;
  pub.exportInvoicePDF = exportInvoicePDF;
  pub.cashCheck = cashCheck;
  pub.markInvoicePaid = markInvoicePaid;
  pub.handleFAB = showTransactionForm;

  return pub;
})();

// ---- Global Modal Helpers ----
window.showModal = function (title, bodyHTML, onSave) {
  window.closeModal();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'dynamic-modal';
  overlay.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-header">
        <h2>${title}</h2>
        <button class="btn-icon" onclick="window.closeModal()">✕</button>
      </div>
      <div id="modal-body" style="padding:16px;overflow-y:auto;max-height:60vh">${bodyHTML}</div>
      ${onSave ? `
        <div class="modal-footer" style="display:flex;gap:10px;padding:12px 16px">
          <button class="btn-secondary flex-1" onclick="window.closeModal()">انصراف</button>
          <button class="btn-primary flex-1" id="modal-save-btn">ذخیره</button>
        </div>
      ` : ''}
    </div>
  `;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', e => { if (e.target === overlay) window.closeModal(); });
  if (onSave) {
    document.getElementById('modal-save-btn').addEventListener('click', () => {
      const result = onSave();
      if (result !== false) { window.closeModal(); App.refresh(); }
    });
  }
  setTimeout(() => overlay.classList.add('open'), 10);
};

window.closeModal = function () {
  const m = document.getElementById('dynamic-modal');
  if (m) m.remove();
};
