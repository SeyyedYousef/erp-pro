/**
 * ERP PRO — Purchase Orders Module
 * Create, manage, and track purchase orders from suppliers
 */
window.PurchaseModule = (() => {
  'use strict';
  let cId = null;
  let activeView = 'list';
  const pub = {};
  const STATUS = { draft: 'پیش‌نویس', confirmed: 'تایید شده', received: 'دریافت شده', cancelled: 'لغو شده' };
  const STATUS_COLORS = { draft: 'var(--text-muted)', confirmed: 'var(--accent)', received: 'var(--emerald)', cancelled: 'var(--rose)' };

  function render(container, company) {
    cId = company?.id;
    const pos = DB.getAll('purchase_orders', cId).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const stats = {
      total: pos.length,
      draft: pos.filter(p => p.status === 'draft').length,
      confirmed: pos.filter(p => p.status === 'confirmed').length,
      received: pos.filter(p => p.status === 'received').length,
      totalAmount: pos.reduce((s, p) => s + (p.totalAmount || 0), 0),
    };

    container.innerHTML = `
      <div style="padding-bottom:20px">
        <div class="page-header">
          <div class="page-header-inner">
            <div>
              <div class="page-title">📋 سفارشات خرید</div>
              <div class="page-subtitle">${stats.total} سفارش · ${fmt(stats.totalAmount)} ؋</div>
            </div>
            <button class="btn-primary" style="padding:8px 16px;font-size:0.8rem" onclick="PurchaseModule.showForm()">+ سفارش جدید</button>
          </div>
        </div>

        <!-- Stats -->
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:8px 16px">
          ${quickStat(stats.total, 'کل', 'var(--accent)')}
          ${quickStat(stats.draft, 'پیش‌نویس', 'var(--text-muted)')}
          ${quickStat(stats.confirmed, 'تایید شده', 'var(--violet)')}
          ${quickStat(stats.received, 'دریافت شده', 'var(--emerald)')}
        </div>

        <!-- PO List -->
        <div class="section-header"><span class="section-title">لیست سفارشات</span></div>
        ${pos.length === 0 ? emptyState('📋', 'سفارش خریدی وجود ندارد', 'اولین سفارش خرید را ایجاد کنید') : ''}
        ${pos.map(po => {
      const sc = STATUS_COLORS[po.status] || 'var(--text-muted)';
      return `
            <div class="card" style="margin:0 16px 8px;padding:14px;cursor:pointer;border-right:4px solid ${sc}" onclick="PurchaseModule.showDetail('${po.id}')">
              <div style="display:flex;justify-content:space-between;align-items:flex-start">
                <div>
                  <div style="font-size:0.9rem;font-weight:700">${po.number || 'PO-????'}</div>
                  <div style="font-size:0.75rem;color:var(--text-muted)">${po.supplierName || 'تامین‌کننده'} · ${po.date || ''}</div>
                </div>
                <div style="text-align:left">
                  <div style="font-size:1rem;font-weight:800;color:var(--accent)">${fmt(po.totalAmount)} ؋</div>
                  <span style="font-size:0.6rem;padding:2px 8px;border-radius:8px;background:${sc}22;color:${sc};font-weight:600">${STATUS[po.status] || po.status}</span>
                </div>
              </div>
              ${po.items?.length > 0 ? `<div style="font-size:0.7rem;color:var(--text-muted);margin-top:6px">${po.items.length} قلم · ${po.items.map(i => i.name).join('، ').substring(0, 60)}</div>` : ''}
            </div>
          `;
    }).join('')}
      </div>
    `;
  }

  function showForm() {
    const products = DB.Inventory.getProducts(cId);
    const customers = DB.CRM?.getCustomers(cId) || [];
    const poCount = DB.getAll('purchase_orders', cId).length;
    const poNum = `PO-${new Date().getFullYear()}-${String(poCount + 1).padStart(4, '0')}`;

    showModal('📋 سفارش خرید جدید', `
      <div class="form-group"><label>شماره سفارش</label><input type="text" id="po-num" class="form-input" value="${poNum}" readonly/></div>
      <div class="form-group"><label>نام تامین‌کننده</label><input type="text" id="po-supplier" class="form-input" placeholder="نام شرکت یا شخص"/></div>
      <div class="form-row">
        <div class="form-group"><label>تاریخ سفارش</label><input type="date" id="po-date" class="form-input" value="${new Date().toISOString().split('T')[0]}"/></div>
        <div class="form-group"><label>تاریخ تحویل</label><input type="date" id="po-delivery" class="form-input"/></div>
      </div>

      <div style="font-size:0.85rem;font-weight:700;margin:16px 0 8px">اقلام سفارش</div>
      <div id="po-items-list"></div>
      <div class="form-row" style="margin-top:8px">
        <div class="form-group"><label>نام کالا</label>
          <input type="text" id="po-item-name" class="form-input" placeholder="نام" list="po-products-list"/>
          <datalist id="po-products-list">${products.map(p => `<option value="${p.name}">`).join('')}</datalist>
        </div>
        <div class="form-group"><label>تعداد</label><input type="number" id="po-item-qty" class="form-input" placeholder="1" value="1"/></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>قیمت واحد (؋)</label><input type="number" id="po-item-price" class="form-input" placeholder="0"/></div>
        <div class="form-group" style="align-self:flex-end"><button class="btn-primary full-width" style="padding:11px" onclick="PurchaseModule.addItem()">+ افزودن</button></div>
      </div>

      <div class="form-group"><label>توضیحات</label><input type="text" id="po-notes" class="form-input" placeholder="اختیاری"/></div>

      <div style="background:var(--bg-elevated);border-radius:12px;padding:16px;text-align:center;margin-top:12px">
        <div style="font-size:0.7rem;color:var(--text-muted)">جمع کل سفارش</div>
        <div id="po-total" style="font-size:1.5rem;font-weight:800;color:var(--accent);margin-top:4px">۰ ؋</div>
      </div>
    `, () => {
      const items = window._poItems || [];
      if (items.length === 0) { App.showToast('حداقل یک قلم اضافه کنید', 'error'); return false; }
      const total = items.reduce((s, i) => s + i.total, 0);
      DB.insert('purchase_orders', {
        number: document.getElementById('po-num').value,
        supplierName: document.getElementById('po-supplier').value,
        date: document.getElementById('po-date').value,
        deliveryDate: document.getElementById('po-delivery').value,
        items, totalAmount: total, status: 'draft',
        notes: document.getElementById('po-notes').value,
      }, cId);
      window._poItems = [];
      App.showToast('سفارش خرید ایجاد شد ✅', 'success');
      return true;
    });
    window._poItems = [];
    renderPoItems();
  }

  function addItem() {
    const name = document.getElementById('po-item-name')?.value?.trim();
    const qty = parseInt(document.getElementById('po-item-qty')?.value) || 0;
    const price = parseFloat(document.getElementById('po-item-price')?.value) || 0;
    if (!name || qty <= 0 || price <= 0) { App.showToast('اطلاعات کالا را کامل وارد کنید', 'error'); return; }
    if (!window._poItems) window._poItems = [];
    window._poItems.push({ name, qty, price, total: qty * price });
    document.getElementById('po-item-name').value = '';
    document.getElementById('po-item-qty').value = '1';
    document.getElementById('po-item-price').value = '';
    renderPoItems();
  }

  function removePoItem(idx) {
    window._poItems?.splice(idx, 1);
    renderPoItems();
  }

  function renderPoItems() {
    const el = document.getElementById('po-items-list');
    const totalEl = document.getElementById('po-total');
    const items = window._poItems || [];
    if (el) {
      el.innerHTML = items.length === 0 ? '<div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:8px">هنوز قلمی اضافه نشده</div>' :
        items.map((item, i) => `
          <div style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:var(--bg-elevated);border-radius:8px;margin-bottom:4px;font-size:0.8rem">
            <span style="flex:1;font-weight:600">${item.name}</span>
            <span>${item.qty} × ${fmt(item.price)} ؋</span>
            <span style="font-weight:700;color:var(--accent)">${fmt(item.total)} ؋</span>
            <button style="background:none;border:none;color:var(--rose);cursor:pointer;font-size:0.9rem" onclick="PurchaseModule.removePoItem(${i})">✕</button>
          </div>
        `).join('');
    }
    if (totalEl) totalEl.textContent = fmt(items.reduce((s, i) => s + i.total, 0)) + ' ؋';
  }

  function showDetail(id) {
    const po = DB.getById('purchase_orders', id, cId);
    if (!po) return;
    const sc = STATUS_COLORS[po.status] || 'var(--text-muted)';
    showModal(`📋 ${po.number}`, `
      <div style="text-align:center;margin-bottom:16px">
        <span style="padding:6px 16px;border-radius:20px;background:${sc}22;color:${sc};font-weight:700;font-size:0.85rem">${STATUS[po.status]}</span>
      </div>
      <div class="card" style="padding:14px;margin-bottom:12px">
        ${detailRow('تامین‌کننده', po.supplierName)}
        ${detailRow('تاریخ سفارش', po.date)}
        ${detailRow('تاریخ تحویل', po.deliveryDate || '—')}
        ${detailRow('جمع کل', fmt(po.totalAmount) + ' ؋')}
      </div>
      <div style="font-size:0.85rem;font-weight:700;margin-bottom:8px">اقلام</div>
      ${(po.items || []).map(i => `
        <div style="display:flex;justify-content:space-between;padding:8px 12px;background:var(--bg-elevated);border-radius:8px;margin-bottom:4px;font-size:0.8rem">
          <span>${i.name} × ${i.qty}</span>
          <span style="font-weight:700;color:var(--accent)">${fmt(i.total)} ؋</span>
        </div>
      `).join('')}
      ${po.status === 'draft' ? `<div style="display:flex;gap:8px;margin-top:16px">
        <button class="btn-primary full-width" onclick="PurchaseModule.updateStatus('${id}','confirmed')">✅ تایید سفارش</button>
        <button class="btn-secondary" style="padding:11px 20px;color:var(--rose)" onclick="PurchaseModule.updateStatus('${id}','cancelled')">❌ لغو</button>
      </div>` : ''}
      ${po.status === 'confirmed' ? `<button class="btn-primary full-width" style="margin-top:16px;background:var(--emerald)" onclick="PurchaseModule.receiveOrder('${id}')">📦 دریافت شد — ثبت در انبار</button>` : ''}
    `, null);
  }

  function updateStatus(id, status) {
    DB.update('purchase_orders', id, { status }, cId);
    closeModal();
    App.showToast('وضعیت به‌روز شد', 'success');
    App.refreshPage();
  }

  function receiveOrder(id) {
    const po = DB.getById('purchase_orders', id, cId);
    if (!po) return;
    // Auto-add stock movements
    (po.items || []).forEach(item => {
      const product = DB.Inventory.getProducts(cId).find(p => p.name === item.name);
      if (product) {
        DB.Inventory.createMovement({
          productId: product.id, productName: product.name,
          type: 'in', quantity: item.qty,
          description: `دریافت از سفارش ${po.number}`,
          reference: po.number,
        }, cId);
      }
    });
    DB.update('purchase_orders', id, { status: 'received', receivedDate: new Date().toISOString().split('T')[0] }, cId);
    closeModal();
    App.showToast('سفارش دریافت و انبار به‌روز شد ✅', 'success');
    App.refreshPage();
  }

  function showModal(title, body, onSave) {
    let modal = document.getElementById('app-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'app-modal';
      document.body.appendChild(modal);
    }
    modal.className = 'modal-overlay active';
    modal.innerHTML = `
      <div class="modal-container">
        <div class="modal-header">
          <h3>${title}</h3>
          <button class="modal-close" onclick="PurchaseModule.closeModal()">✕</button>
        </div>
        <div class="modal-body">${body}</div>
        ${onSave ? '<div class="modal-footer"><button class="btn-primary full-width" id="modal-save-btn">ذخیره</button></div>' : ''}
      </div>
    `;
    if (onSave) document.getElementById('modal-save-btn').onclick = () => { if (onSave()) { closeModal(); App.refreshPage(); } };
  }

  function closeModal() {
    const m = document.getElementById('app-modal');
    if (m) { m.classList.remove('active'); setTimeout(() => m.remove(), 300); }
  }

  function detailRow(label, value) {
    return `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--divider);font-size:0.8rem"><span style="color:var(--text-muted)">${label}</span><span style="font-weight:600">${value}</span></div>`;
  }
  function quickStat(v, l, c) { return `<div class="card" style="padding:10px;text-align:center"><div style="font-size:1.3rem;font-weight:800;color:${c}">${new Intl.NumberFormat('fa-IR').format(v)}</div><div style="font-size:0.65rem;color:var(--text-muted)">${l}</div></div>`; }
  function emptyState(i, t, s) { return `<div class="empty-state"><div class="empty-state-icon">${i}</div><h3>${t}</h3><p>${s}</p></div>`; }
  function fmt(n) { return '؋ ' + new Intl.NumberFormat('fa-IR').format(Math.round(n || 0)); }

  pub.render = render;
  pub.showForm = showForm;
  pub.addItem = addItem;
  pub.removePoItem = removePoItem;
  pub.showDetail = showDetail;
  pub.updateStatus = updateStatus;
  pub.receiveOrder = receiveOrder;
  pub.closeModal = closeModal;
  pub.handleFAB = showForm;
  return pub;
})();
