/**
 * ERP PRO — CRM & Sales Module
 */

window.CRMModule = (() => {
  'use strict';
  let activeSubTab = 'pipeline';
  let _cId = null;
  const pub = {};

  function render(container, company) {
    _cId = company.id;
    const s = DB.CRM.getSummary(_cId);
    container.innerHTML = `
      <div class="crm-page">
        <div class="page-header">
          <div class="page-header-inner">
            <div>
              <div class="page-title">فروش و CRM</div>
              <div class="page-subtitle">${s.totalCustomers} مشتری · ${s.activeLeads} سرنخ فعال</div>
            </div>
          </div>
          <div class="sub-tabs">
            ${['pipeline', 'customers', 'campaigns', 'orders'].map(tab => `
              <button class="sub-tab ${tab === activeSubTab ? 'active' : ''}" data-tab="${tab}">
                ${{ pipeline: 'پایپ‌لاین', customers: 'مشتریان', campaigns: 'کمپین‌ها', orders: 'سفارشات' }[tab]}
              </button>
            `).join('')}
          </div>
        </div>
        <div style="display:flex;gap:8px;padding:8px 16px;overflow-x:auto">
          <div class="card" style="flex-shrink:0;min-width:100px;text-align:center;padding:10px"><div style="font-size:1.4rem;font-weight:800;color:var(--accent)">${s.totalCustomers}</div><div style="font-size:0.7rem;color:var(--text-muted)">مشتریان</div></div>
          <div class="card" style="flex-shrink:0;min-width:100px;text-align:center;padding:10px"><div style="font-size:1.4rem;font-weight:800;color:var(--emerald)">${s.wonDeals}</div><div style="font-size:0.7rem;color:var(--text-muted)">معاملات موفق</div></div>
          <div class="card" style="flex-shrink:0;min-width:130px;text-align:center;padding:10px"><div style="font-size:0.9rem;font-weight:800;color:var(--violet)">${fmtM(s.pipelineValue)}</div><div style="font-size:0.7rem;color:var(--text-muted)">ارزش پایپ‌لاین</div></div>
          <div class="card" style="flex-shrink:0;min-width:130px;text-align:center;padding:10px"><div style="font-size:0.9rem;font-weight:800;color:var(--cyan)">${fmtM(s.totalSales)}</div><div style="font-size:0.7rem;color:var(--text-muted)">کل فروش</div></div>
        </div>
        <div id="crm-tab-content"></div>
      </div>
    `;
    container.querySelectorAll('.sub-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSubTab = btn.dataset.tab;
        container.querySelectorAll('.sub-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderSubTab(document.getElementById('crm-tab-content'));
      });
    });
    renderSubTab(document.getElementById('crm-tab-content'));
  }

  function renderSubTab(el) {
    if (!el) return;
    switch (activeSubTab) {
      case 'pipeline': renderPipeline(el); break;
      case 'customers': renderCustomers(el); break;
      case 'campaigns': renderCampaigns(el); break;
      case 'orders': renderOrders(el); break;
    }
  }

  // ---- Pipeline ----
  function renderPipeline(el) {
    const byStage = DB.CRM.getPipelineByStage(_cId);
    const stages = [
      { key: 'new', label: 'جدید', color: 'var(--text-muted)' },
      { key: 'qualified', label: 'واجد شرایط', color: 'var(--cyan)' },
      { key: 'proposal', label: 'پیشنهاد', color: 'var(--accent)' },
      { key: 'negotiation', label: 'مذاکره', color: 'var(--amber)' },
      { key: 'won', label: 'موفق', color: 'var(--emerald)' },
      { key: 'lost', label: 'ناموفق', color: 'var(--rose)' },
    ];
    el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.CRMModule.showLeadForm()">➕ سرنخ جدید</button>
      </div>
      <div class="pipeline-scroll">
        <div class="pipeline-track">
          ${stages.map(stage => `
            <div class="pipeline-stage">
              <div class="pipeline-stage-header" style="border-top:3px solid ${stage.color}">
                <span class="pipeline-stage-title" style="color:${stage.color}">${stage.label}</span>
                <span class="pipeline-stage-count">${(byStage[stage.key] || []).length}</span>
              </div>
              <div class="pipeline-cards">
                ${(byStage[stage.key] || []).map(lead => leadCard(lead)).join('') ||
      '<div style="padding:16px;text-align:center;color:var(--text-muted);font-size:0.75rem">خالی</div>'}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function leadCard(lead) {
    return `
      <div class="lead-card" onclick="window.CRMModule.showLeadDetail('${lead.id}')">
        <div class="lead-name">${lead.name}</div>
        <div class="lead-company">${lead.company || ''}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
          <div class="lead-value">${fmtM(lead.value)}</div>
          <span style="font-size:0.65rem;color:var(--text-muted);background:var(--bg-elevated);padding:2px 6px;border-radius:99px">${lead.probability || 0}%</span>
        </div>
        <div class="progress-bar" style="margin-top:6px">
          <div class="progress-fill" style="width:${lead.probability || 0}%;background:var(--grad-accent)"></div>
        </div>
      </div>
    `;
  }

  function showLeadDetail(id) {
    const lead = DB.CRM.getLeads(_cId).find(l => l.id === id);
    if (!lead) return;
    const stages = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
    const stageLabels = { new: 'جدید', qualified: 'واجد شرایط', proposal: 'پیشنهاد', negotiation: 'مذاکره', won: 'موفق', lost: 'ناموفق' };
    showModal(lead.name, `
      <div class="card" style="margin-bottom:12px">
        <div style="font-size:0.75rem;color:var(--text-muted)">${lead.company || ''} · ${lead.contact || ''}</div>
        <div style="font-size:1.3rem;font-weight:800;color:var(--accent);margin-top:8px">${fmtM(lead.value)}</div>
      </div>
      <div class="form-group">
        <label>تغییر مرحله</label>
        <select id="lead-stage-sel" class="form-select">
          ${stages.map(s => `<option value="${s}" ${s === lead.stage ? 'selected' : ''}>${stageLabels[s]}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>احتمال موفقیت: <span id="prob-display">${lead.probability || 0}</span>%</label>
        <input type="range" id="lead-prob" min="0" max="100" value="${lead.probability || 0}" class="form-input" style="padding:0;background:none;border:none" oninput="document.getElementById('prob-display').textContent=this.value"/>
      </div>
      <button class="btn-primary full-width" onclick="window.CRMModule.updateLead('${lead.id}')">ذخیره تغییرات</button>
    `, null);
  }

  function updateLead(id) {
    const stage = document.getElementById('lead-stage-sel')?.value;
    const probability = parseInt(document.getElementById('lead-prob')?.value || 0);
    DB.CRM.updateLead(id, { stage, probability }, _cId);
    closeModal();
    App.showToast('سرنخ به‌روز شد', 'success');
    App.refresh();
  }

  function showLeadForm() {
    showModal('سرنخ / فرصت جدید', `
      <div class="form-group"><label>عنوان فرصت</label><input type="text" id="lead-name" class="form-input" placeholder="مثلاً: قرارداد خرید ماشین‌آلات"/></div>
      <div class="form-row">
        <div class="form-group"><label>شرکت</label><input type="text" id="lead-company" class="form-input"/></div>
        <div class="form-group"><label>نماینده</label><input type="text" id="lead-contact" class="form-input"/></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>ارزش تخمینی (افغانی)</label><input type="number" id="lead-value" class="form-input" placeholder="0"/></div>
        <div class="form-group"><label>مرحله</label><select id="lead-stage" class="form-select"><option value="new">جدید</option><option value="qualified">واجد شرایط</option><option value="proposal">پیشنهاد</option><option value="negotiation">مذاکره</option></select></div>
      </div>
      <div class="form-group"><label>احتمال موفقیت: <span id="prob-val2">30</span>%</label><input type="range" id="lead-prob-new" min="0" max="100" value="30" class="form-input" style="padding:0;background:none;border:none" oninput="document.getElementById('prob-val2').textContent=this.value"/></div>
      <div class="form-group"><label>توضیحات</label><textarea id="lead-notes" class="form-textarea" placeholder="جزئیات..."></textarea></div>
    `, () => {
      const name = document.getElementById('lead-name').value.trim();
      if (!name) { App.showToast('عنوان را وارد کنید', 'error'); return false; }
      DB.CRM.createLead({ name, company: document.getElementById('lead-company').value, contact: document.getElementById('lead-contact').value, value: parseFloat(document.getElementById('lead-value').value) || 0, stage: document.getElementById('lead-stage').value, probability: parseInt(document.getElementById('lead-prob-new').value), notes: document.getElementById('lead-notes').value }, _cId);
      App.showToast('سرنخ ثبت شد', 'success');
      return true;
    });
  }

  // ---- Customers ----
  function renderCustomers(el) {
    const customers = DB.CRM.getCustomers(_cId);
    el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.CRMModule.showCustomerForm()">➕ مشتری جدید</button>
      </div>
      <div class="search-bar">
        <i class="icon-search"></i>
        <input type="text" id="cust-search" placeholder="جستجو در مشتریان..." oninput="window.CRMModule.filterCustomers(this.value)"/>
      </div>
      <div id="customer-list">${customers.map(c => customerCard(c)).join('') || emptyState('👥', 'مشتری‌ای ثبت نشده', '')}</div>
    `;
  }

  function filterCustomers(q) {
    const customers = DB.CRM.getCustomers(_cId);
    const filtered = q ? customers.filter(c => (c.name || '').includes(q) || (c.phone || '').includes(q)) : customers;
    const list = document.getElementById('customer-list');
    if (list) list.innerHTML = filtered.map(c => customerCard(c)).join('') || emptyState('🔍', 'چیزی یافت نشد', '');
  }

  function customerCard(c) {
    return `
      <div class="customer-card" onclick="window.CRMModule.showCustomerDetail('${c.id}')">
        <div class="customer-avatar">${(c.name || '?').charAt(0)}</div>
        <div style="flex:1;min-width:0">
          <div style="font-size:0.9rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${c.name}</div>
          <div style="font-size:0.72rem;color:var(--text-muted)">${c.phone || ''} · ${c.type === 'company' ? 'شرکت' : 'حقیقی'}</div>
        </div>
        <div style="text-align:left;flex-shrink:0">
          <div style="font-size:0.85rem;font-weight:700;color:var(--emerald)">${fmtM(c.totalPurchases)}</div>
          <div style="font-size:0.7rem;color:var(--text-muted)">کل خرید</div>
        </div>
      </div>
    `;
  }

  function showCustomerDetail(id) {
    const c = DB.CRM.getCustomer(id, _cId);
    if (!c) return;
    const interactions = DB.CRM.getInteractions(id, _cId);
    showModal(c.name, `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
        <div class="card"><div style="font-size:0.7rem;color:var(--text-muted)">تلفن</div><div style="font-size:0.85rem;font-weight:600">${c.phone || '-'}</div></div>
        <div class="card"><div style="font-size:0.7rem;color:var(--text-muted)">ایمیل</div><div style="font-size:0.7rem;font-weight:600">${c.email || '-'}</div></div>
        <div class="card"><div style="font-size:0.7rem;color:var(--text-muted)">کل خرید</div><div style="font-size:0.9rem;font-weight:800;color:var(--emerald)">${fmtM(c.totalPurchases)}</div></div>
        <div class="card"><div style="font-size:0.7rem;color:var(--text-muted)">اعتبار</div><div style="font-size:0.9rem;font-weight:800;color:var(--accent)">${fmtM(c.creditLimit)}</div></div>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:12px">
        <button class="btn-primary flex-1 btn-sm" onclick="window.CRMModule.addInteraction('${id}')">+ تعامل</button>
        <button class="btn-secondary flex-1 btn-sm" onclick="window.CRMModule.showLeadForm()">+ فرصت</button>
      </div>
      <div style="font-size:0.85rem;font-weight:700;margin-bottom:8px">تاریخچه تعاملات</div>
      ${interactions.length === 0 ? '<p style="color:var(--text-muted);font-size:0.8rem">تعاملی ثبت نشده</p>' :
        interactions.slice(-5).reverse().map(i => `
          <div style="background:var(--bg-elevated);border-radius:8px;padding:8px;margin-bottom:6px;font-size:0.8rem">
            <div style="font-weight:600">${i.type === 'call' ? '📞 تماس' : i.type === 'meeting' ? '🤝 جلسه' : '📧 ایمیل'}: ${i.summary}</div>
            <div style="color:var(--text-muted)">${i.date}</div>
          </div>
        `).join('')}
    `, null);
  }

  function addInteraction(customerId) {
    closeModal();
    showModal('ثبت تعامل', `
      <div class="form-group"><label>نوع تعامل</label><select id="int-type" class="form-select"><option value="call">تماس تلفنی</option><option value="meeting">جلسه</option><option value="email">ایمیل</option><option value="visit">بازدید</option></select></div>
      <div class="form-group"><label>خلاصه</label><textarea id="int-summary" class="form-textarea" placeholder="خلاصه مذاکره..."></textarea></div>
      <div class="form-group"><label>تاریخ</label><input type="date" id="int-date" class="form-input" value="${new Date().toISOString().split('T')[0]}"/></div>
    `, () => {
      DB.CRM.addInteraction({ customerId, type: document.getElementById('int-type').value, summary: document.getElementById('int-summary').value, date: document.getElementById('int-date').value }, _cId);
      App.showToast('تعامل ثبت شد', 'success');
      return true;
    });
  }

  function showCustomerForm() {
    showModal('مشتری جدید', `
      <div class="form-row">
        <div class="form-group"><label>نام</label><input type="text" id="cust-name" class="form-input" placeholder="نام کامل یا شرکت"/></div>
        <div class="form-group"><label>نوع</label><select id="cust-type" class="form-select"><option value="company">شرکت</option><option value="individual">حقیقی</option></select></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>تلفن</label><input type="tel" id="cust-phone" class="form-input" placeholder="09XXXXXXXXX"/></div>
        <div class="form-group"><label>ایمیل</label><input type="email" id="cust-email" class="form-input"/></div>
      </div>
      <div class="form-group"><label>آدرس</label><input type="text" id="cust-address" class="form-input"/></div>
      <div class="form-group"><label>اعتبار (افغانی)</label><input type="number" id="cust-credit" class="form-input" placeholder="0"/></div>
    `, () => {
      const name = document.getElementById('cust-name').value.trim();
      if (!name) { App.showToast('نام را وارد کنید', 'error'); return false; }
      DB.CRM.createCustomer({ name, type: document.getElementById('cust-type').value, phone: document.getElementById('cust-phone').value, email: document.getElementById('cust-email').value, address: document.getElementById('cust-address').value, creditLimit: parseFloat(document.getElementById('cust-credit').value) || 0, totalPurchases: 0 }, _cId);
      App.showToast('مشتری ثبت شد', 'success');
      return true;
    });
  }

  // ---- Campaigns ----
  function renderCampaigns(el) {
    const campaigns = DB.CRM.getCampaigns(_cId);
    el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.CRMModule.showCampaignForm()">➕ کمپین جدید</button>
      </div>
      <div class="section-header"><span class="section-title">کمپین‌های بازاریابی</span></div>
      ${campaigns.map(camp => {
      const spentPct = camp.budget > 0 ? Math.min(100, (camp.spent / camp.budget) * 100) : 0;
      const convRate = camp.leads > 0 ? Math.round((camp.conversions / camp.leads) * 100) : 0;
      const statusColors = { active: 'badge-success', completed: 'badge-neutral', planned: 'badge-info' };
      const statusLabels = { active: 'فعال', completed: 'پایان‌یافته', planned: 'برنامه‌ریزی' };
      return `
          <div class="campaign-card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">
              <div><div style="font-size:0.9rem;font-weight:700">${camp.name}</div><div style="font-size:0.72rem;color:var(--text-muted)">${camp.channel}</div></div>
              <span class="badge ${statusColors[camp.status] || 'badge-neutral'}">${statusLabels[camp.status] || camp.status}</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px">
              <div style="text-align:center"><div style="font-size:1rem;font-weight:800;color:var(--accent)">${fmtN(camp.leads)}</div><div style="font-size:0.65rem;color:var(--text-muted)">سرنخ</div></div>
              <div style="text-align:center"><div style="font-size:1rem;font-weight:800;color:var(--emerald)">${fmtN(camp.conversions)}</div><div style="font-size:0.65rem;color:var(--text-muted)">تبدیل</div></div>
              <div style="text-align:center"><div style="font-size:1rem;font-weight:800;color:var(--violet)">${convRate}%</div><div style="font-size:0.65rem;color:var(--text-muted)">نرخ تبدیل</div></div>
            </div>
            <div style="font-size:0.7rem;display:flex;justify-content:space-between;margin-bottom:4px">
              <span style="color:var(--text-muted)">هزینه: ${fmtM(camp.spent)}</span>
              <span style="color:var(--text-muted)">بودجه: ${fmtM(camp.budget)}</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${spentPct}%;background:${spentPct > 90 ? 'var(--grad-danger)' : 'var(--grad-accent)'}"></div></div>
          </div>`;
    }).join('') || emptyState('📢', 'کمپینی تعریف نشده', 'اولین کمپین بازاریابی خود را بسازید')}
    `;
  }

  function showCampaignForm() {
    showModal('کمپین جدید', `
      <div class="form-group"><label>نام کمپین</label><input type="text" id="camp-name" class="form-input"/></div>
      <div class="form-row">
        <div class="form-group"><label>کانال</label><select id="camp-channel" class="form-select"><option>Instagram</option><option>Telegram</option><option>Google</option><option>Exhibition</option><option>Email</option><option>سایر</option></select></div>
        <div class="form-group"><label>بودجه (افغانی)</label><input type="number" id="camp-budget" class="form-input" placeholder="0"/></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>شروع</label><input type="date" id="camp-start" class="form-input" value="${new Date().toISOString().split('T')[0]}"/></div>
        <div class="form-group"><label>پایان</label><input type="date" id="camp-end" class="form-input"/></div>
      </div>
    `, () => {
      const name = document.getElementById('camp-name').value.trim();
      if (!name) { App.showToast('نام را وارد کنید', 'error'); return false; }
      DB.CRM.createCampaign({ name, channel: document.getElementById('camp-channel').value, budget: parseFloat(document.getElementById('camp-budget').value) || 0, spent: 0, leads: 0, conversions: 0, startDate: document.getElementById('camp-start').value, endDate: document.getElementById('camp-end').value, status: 'planned' }, _cId);
      App.showToast('کمپین ثبت شد', 'success');
      return true;
    });
  }

  // ---- Orders ----
  function renderOrders(el) {
    const orders = DB.CRM.getSalesOrders(_cId).reverse();
    const customers = DB.CRM.getCustomers(_cId);
    const statusLabels = { draft: 'پیش‌نویس', confirmed: 'تایید‌شده', delivered: 'تحویل داده‌شده', cancelled: 'لغو‌شده' };
    const statusColors = { draft: 'badge-neutral', confirmed: 'badge-success', delivered: 'badge-info', cancelled: 'badge-danger' };
    el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.CRMModule.showOrderForm()">➕ سفارش جدید</button>
      </div>
      <div class="section-header"><span class="section-title">سفارش‌های فروش</span></div>
      ${orders.map(ord => `
        <div class="card" style="margin:0 16px 8px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start">
            <div>
              <div style="font-size:0.85rem;font-weight:700">${ord.number}</div>
              <div style="font-size:0.72rem;color:var(--text-muted)">${ord.customerName || 'نامشخص'} · ${ord.date || ''}</div>
            </div>
            <span class="badge ${statusColors[ord.status] || 'badge-neutral'}">${statusLabels[ord.status] || ord.status}</span>
          </div>
          <div style="font-size:1.1rem;font-weight:800;margin-top:8px">${fmtM(ord.totalAmount)}</div>
        </div>
      `).join('') || emptyState('🛒', 'سفارشی ثبت نشده', '')}
    `;
  }

  function showOrderForm() {
    const customers = DB.CRM.getCustomers(_cId);
    showModal('سفارش فروش', `
      <div class="form-group"><label>مشتری</label><select id="ord-cust" class="form-select"><option value="">انتخاب کنید</option>${customers.map(c => `<option value="${c.id}" data-name="${c.name}">${c.name}</option>`).join('')}</select></div>
      <div class="form-row">
        <div class="form-group"><label>مبلغ کل (افغانی)</label><input type="number" id="ord-amount" class="form-input" placeholder="0"/></div>
        <div class="form-group"><label>تاریخ</label><input type="date" id="ord-date" class="form-input" value="${new Date().toISOString().split('T')[0]}"/></div>
      </div>
      <div class="form-group"><label>توضیحات</label><textarea id="ord-notes" class="form-textarea" placeholder="شرح اقلام سفارش..."></textarea></div>
    `, () => {
      const custEl = document.getElementById('ord-cust');
      const amount = parseFloat(document.getElementById('ord-amount').value);
      if (!amount) { App.showToast('مبلغ را وارد کنید', 'error'); return false; }
      const custName = custEl.options[custEl.selectedIndex]?.dataset.name || 'نامشخص';
      DB.CRM.createSalesOrder({ customerId: custEl.value, customerName: custName, totalAmount: amount, date: document.getElementById('ord-date').value, notes: document.getElementById('ord-notes').value }, _cId);
      App.showToast('سفارش ثبت شد', 'success');
      return true;
    });
  }

  function fmtM(n) { return new Intl.NumberFormat('fa-IR').format(Math.round(n || 0)) + ' ؋'; }
  function fmtN(n) { return new Intl.NumberFormat('fa-IR').format(n || 0); }
  function emptyState(icon, title, sub) { return `<div class="empty-state"><div class="empty-state-icon">${icon}</div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div>`; }

  pub.render = render;
  pub.showLeadForm = showLeadForm;
  pub.showLeadDetail = showLeadDetail;
  pub.updateLead = updateLead;
  pub.showCustomerForm = showCustomerForm;
  pub.showCustomerDetail = showCustomerDetail;
  pub.filterCustomers = filterCustomers;
  pub.addInteraction = addInteraction;
  pub.showCampaignForm = showCampaignForm;
  pub.showOrderForm = showOrderForm;
  pub.handleFAB = showLeadForm;

  return pub;
})();
