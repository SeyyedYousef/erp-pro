/**
 * ERP PRO — Inventory & Manufacturing Module
 */

window.InventoryModule = (() => {
    'use strict';
    let activeSubTab = 'products';
    let _cId = null;
    const pub = {};

    function render(container, company) {
        _cId = company.id;
        const s = DB.Inventory.getSummary(_cId);

        container.innerHTML = `
      <div class="inventory-page">
        <div class="page-header">
          <div class="page-header-inner">
            <div>
              <div class="page-title">انبار و تولید</div>
              <div class="page-subtitle">${s.totalProducts} محصول · ${s.lowStockCount} هشدار</div>
            </div>
          </div>
          <div class="sub-tabs">
            ${['products', 'movements', 'equipment', 'bom', 'warehouses'].map(tab => `
              <button class="sub-tab ${tab === activeSubTab ? 'active' : ''}" data-tab="${tab}">
                ${{ products: 'کالاها', movements: 'حواله‌ها', equipment: 'تجهیزات', bom: 'فرمول ساخت', warehouses: 'انبارها' }[tab]}
              </button>
            `).join('')}
          </div>
        </div>

        <div style="display:flex;gap:8px;padding:8px 16px">
          <div class="card" style="flex:1;text-align:center;padding:10px">
            <div style="font-size:1.4rem;font-weight:800;color:var(--accent)">${s.totalProducts}</div>
            <div style="font-size:0.7rem;color:var(--text-muted)">کل کالاها</div>
          </div>
          <div class="card" style="flex:1;text-align:center;padding:10px">
            <div style="font-size:1.4rem;font-weight:800;color:var(--rose)">${s.lowStockCount}</div>
            <div style="font-size:0.7rem;color:var(--text-muted)">کم‌موجودی</div>
          </div>
          <div class="card" style="flex:1;text-align:center;padding:10px">
            <div style="font-size:1.4rem;font-weight:800;color:var(--emerald)">${s.todayMovements}</div>
            <div style="font-size:0.7rem;color:var(--text-muted)">حواله امروز</div>
          </div>
        </div>

        ${s.lowStockCount > 0 ? `<div class="alert-banner">⚠️ <strong>${s.lowStockCount}</strong> محصول به نقطه سفارش مجدد رسیده است</div>` : ''}
        <div id="inv-tab-content"></div>
      </div>
    `;

        container.querySelectorAll('.sub-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                activeSubTab = btn.dataset.tab;
                container.querySelectorAll('.sub-tab').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                renderSubTab(document.getElementById('inv-tab-content'));
            });
        });

        renderSubTab(document.getElementById('inv-tab-content'));
    }

    function renderSubTab(el) {
        if (!el) return;
        switch (activeSubTab) {
            case 'products': renderProducts(el); break;
            case 'movements': renderMovements(el); break;
            case 'equipment': renderEquipment(el); break;
            case 'bom': renderBOM(el); break;
            case 'warehouses': renderWarehouses(el); break;
        }
    }

    // ---- Products ----
    function renderProducts(el) {
        const products = DB.Inventory.getProducts(_cId);
        el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.InventoryModule.showProductForm()">➕ کالای جدید</button>
      </div>
      <div class="search-bar">
        <i class="icon-search"></i>
        <input type="text" id="product-search" placeholder="جستجو در کالاها..." oninput="window.InventoryModule.filterProducts(this.value)"/>
      </div>
      <div id="product-list">
        ${products.map(p => productCard(p)).join('') || emptyState('📦', 'کالایی ثبت نشده', 'اولین کالای خود را اضافه کنید')}
      </div>
    `;
    }

    function productCard(p) {
        const stockPct = p.reorderPoint > 0 ? Math.min(100, (p.currentStock / (p.reorderPoint * 3)) * 100) : 100;
        return `
      <div class="product-card" onclick="window.InventoryModule.showProductDetail('${p.id}')">
        <div class="product-icon">📦</div>
        <div style="flex:1;min-width:0">
          <div style="font-size:0.9rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p.name}</div>
          <div style="font-size:0.7rem;color:var(--text-muted)">${p.category || ''} · ${p.sku || ''}</div>
          <div class="product-stock-bar ${p.currentStock <= (p.reorderPoint || 0) && p.reorderPoint > 0 ? 'stock-low' : 'stock-ok'}">
            <div class="product-stock-fill" style="width:${stockPct}%"></div>
          </div>
        </div>
        <div style="text-align:left;flex-shrink:0">
          <div style="font-size:1rem;font-weight:800">${fmtN(p.currentStock)}</div>
          <div style="font-size:0.7rem;color:var(--text-muted)">${p.unit || 'عدد'}</div>
          ${p.currentStock <= (p.reorderPoint || 0) && p.reorderPoint > 0 ? '<span class="badge badge-danger" style="margin-top:2px">کم‌موجود</span>' : ''}
        </div>
      </div>
    `;
    }

    function filterProducts(query) {
        const products = DB.Inventory.getProducts(_cId);
        const filtered = query ? products.filter(p => (p.name || '').includes(query) || (p.sku || '').includes(query)) : products;
        const list = document.getElementById('product-list');
        if (list) list.innerHTML = filtered.map(p => productCard(p)).join('') || emptyState('🔍', 'کالایی یافت نشد', '');
    }

    function showProductDetail(id) {
        const p = DB.Inventory.getProduct(id, _cId);
        if (!p) return;
        const moves = DB.Inventory.getMovements(_cId).filter(m => m.productId === id).reverse().slice(0, 5);
        showModal(p.name, `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px">
        <div class="card" style="text-align:center"><div style="font-size:1.6rem;font-weight:800;color:var(--accent)">${fmtN(p.currentStock)}</div><div style="font-size:0.7rem;color:var(--text-muted)">موجودی</div></div>
        <div class="card" style="text-align:center"><div style="font-size:1.6rem;font-weight:800;color:var(--rose)">${fmtN(p.reorderPoint || 0)}</div><div style="font-size:0.7rem;color:var(--text-muted)">نقطه سفارش</div></div>
        <div class="card" style="text-align:center"><div style="font-size:1rem;font-weight:700;color:var(--emerald)">${fmtM(p.sellPrice)}</div><div style="font-size:0.7rem;color:var(--text-muted)">قیمت فروش</div></div>
        <div class="card" style="text-align:center"><div style="font-size:1rem;font-weight:700">${fmtM(p.costPrice)}</div><div style="font-size:0.7rem;color:var(--text-muted)">قیمت تمام‌شده</div></div>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:16px">
        <button class="btn-success flex-1" onclick="window.InventoryModule.showMoveForm('in','${p.id}','${p.name}')">📥 ورود</button>
        <button class="btn-danger flex-1" onclick="window.InventoryModule.showMoveForm('out','${p.id}','${p.name}')">📤 خروج</button>
      </div>
      ${moves.length ? `<div style="font-size:0.8rem;font-weight:700;margin-bottom:8px">آخرین حواله‌ها</div>
        ${moves.map(m => `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--divider);font-size:0.8rem">
          <span style="color:${m.type === 'in' ? 'var(--emerald)' : 'var(--rose)'}">${m.type === 'in' ? 'ورود' : 'خروج'} · ${m.reference || ''}</span>
          <span style="font-weight:700">${fmtN(m.quantity)} ${p.unit || ''}</span>
        </div>`).join('')}` : ''}
    `, null);
    }

    function showMoveForm(type, productId, productName) {
        const warehouses = DB.Inventory.getWarehouses(_cId);
        const prods = DB.Inventory.getProducts(_cId);
        showModal(`${type === 'in' ? 'ورود به' : 'خروج از'} انبار`, `
      <div class="form-group">
        <label>کالا</label>
        <select id="move-product" class="form-select">
          ${prods.map(p => `<option value="${p.id}" ${p.id === productId ? 'selected' : ''}>${p.name} (موجودی: ${fmtN(p.currentStock)})</option>`).join('')}
        </select>
      </div>
      <div class="form-row">
        <div class="form-group"><label>تعداد</label><input type="number" id="move-qty" class="form-input" placeholder="0" min="1"/></div>
        <div class="form-group"><label>تاریخ</label><input type="date" id="move-date" class="form-input" value="${new Date().toISOString().split('T')[0]}"/></div>
      </div>
      <div class="form-group">
        <label>انبار</label>
        <select id="move-warehouse" class="form-select">
          <option value="">هیچکدام</option>
          ${warehouses.map(w => `<option value="${w.id}">${w.name}</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><label>مرجع</label><input type="text" id="move-ref" class="form-input" placeholder="شماره حواله..."/></div>
    `, () => {
            const selProd = document.getElementById('move-product').value;
            const qty = parseFloat(document.getElementById('move-qty').value);
            if (!selProd || !qty || qty <= 0) { App.showToast('اطلاعات ناقص است', 'error'); return false; }
            DB.Inventory.createMovement({ type, productId: selProd, quantity: qty, date: document.getElementById('move-date').value, reference: document.getElementById('move-ref').value, warehouseId: document.getElementById('move-warehouse').value }, _cId);
            App.showToast(`حواله ${type === 'in' ? 'ورود' : 'خروج'} ثبت شد`, 'success');
            return true;
        });
    }

    function showProductForm() {
        showModal('کالای جدید', `
      <div class="form-group"><label>نام کالا</label><input type="text" id="prd-name" class="form-input"/></div>
      <div class="form-row">
        <div class="form-group"><label>دسته‌بندی</label><select id="prd-cat" class="form-select"><option>مواد اولیه</option><option>محصولات</option><option>قطعات</option><option>مواد مصرفی</option><option>کالای تجاری</option></select></div>
        <div class="form-group"><label>واحد</label><select id="prd-unit" class="form-select"><option>عدد</option><option>کیلوگرم</option><option>لیتر</option><option>متر</option><option>بسته</option></select></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>قیمت تمام‌شده</label><input type="number" id="prd-cost" class="form-input" placeholder="0"/></div>
        <div class="form-group"><label>قیمت فروش</label><input type="number" id="prd-sell" class="form-input" placeholder="0"/></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>موجودی اولیه</label><input type="number" id="prd-stock" class="form-input" placeholder="0"/></div>
        <div class="form-group"><label>نقطه سفارش</label><input type="number" id="prd-reorder" class="form-input" placeholder="0"/></div>
      </div>
      <div class="form-group"><label>کد / بارکد</label><input type="text" id="prd-sku" class="form-input" placeholder="SKU یا بارکد"/></div>
    `, () => {
            const name = document.getElementById('prd-name').value.trim();
            if (!name) { App.showToast('نام را وارد کنید', 'error'); return false; }
            DB.Inventory.createProduct({ name, category: document.getElementById('prd-cat').value, unit: document.getElementById('prd-unit').value, costPrice: parseFloat(document.getElementById('prd-cost').value) || 0, sellPrice: parseFloat(document.getElementById('prd-sell').value) || 0, currentStock: parseFloat(document.getElementById('prd-stock').value) || 0, reorderPoint: parseFloat(document.getElementById('prd-reorder').value) || 0, sku: document.getElementById('prd-sku').value }, _cId);
            App.showToast('کالا اضافه شد', 'success');
            return true;
        });
    }

    // ---- Movements ----
    function renderMovements(el) {
        const moves = DB.Inventory.getMovements(_cId).reverse();
        const pMap = DB.Inventory.getProducts(_cId).reduce((m, p) => { m[p.id] = p; return m; }, {});
        el.innerHTML = `
      <div style="padding:8px 16px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button class="btn-success full-width" onclick="window.InventoryModule.showMoveForm('in','','')">📥 ورود</button>
          <button class="btn-danger full-width" onclick="window.InventoryModule.showMoveForm('out','','')">📤 خروج</button>
        </div>
      </div>
      <div class="section-header"><span class="section-title">تاریخچه حواله‌ها</span></div>
      ${moves.slice(0, 25).map(m => {
            const p = pMap[m.productId];
            return `
          <div class="list-item">
            <div class="list-item-avatar" style="background:${m.type === 'in' ? 'var(--emerald-light)' : 'var(--rose-light)'};color:${m.type === 'in' ? 'var(--emerald)' : 'var(--rose)'}">
              ${m.type === 'in' ? '↑' : '↓'}
            </div>
            <div class="list-item-content">
              <div class="list-item-title">${p?.name || 'کالای نامشخص'} · ${m.type === 'in' ? 'ورود' : 'خروج'}</div>
              <div class="list-item-subtitle">${m.reference || ''} · ${m.date || ''}</div>
            </div>
            <div class="list-item-meta"><div class="list-item-value">${fmtN(m.quantity)} ${p?.unit || ''}</div></div>
          </div>`;
        }).join('') || emptyState('📋', 'هیچ حواله‌ای ثبت نشده', '')}
    `;
    }

    // ---- Equipment ----
    function renderEquipment(el) {
        const equipment = DB.Inventory.getEquipment(_cId);
        const today = new Date().toISOString().split('T')[0];
        el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.InventoryModule.showEquipmentForm()">➕ تجهیزات جدید</button>
      </div>
      <div class="section-header"><span class="section-title">دستگاه‌ها و ماشین‌آلات</span></div>
      ${equipment.map(eq => {
            const needsMaint = eq.nextMaintenance && eq.nextMaintenance < today;
            const statusColors = { operational: 'var(--emerald)', maintenance: 'var(--amber)', inactive: 'var(--rose)' };
            const statusLabels = { operational: 'عملیاتی', maintenance: 'در تعمیر', inactive: 'غیرفعال' };
            const sc = statusColors[eq.status] || 'var(--text-muted)';
            return `
          <div class="equipment-card" onclick="window.InventoryModule.showEquipmentDetail('${eq.id}')">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <div>
                <div style="font-size:0.9rem;font-weight:700">${eq.name}</div>
                <div style="font-size:0.72rem;color:var(--text-muted)">${eq.type} · ${eq.serialNumber}</div>
              </div>
              <span class="badge" style="background:${sc}22;color:${sc}">${statusLabels[eq.status] || eq.status}</span>
            </div>
            <div style="display:flex;gap:12px;font-size:0.72rem">
              <span style="color:var(--text-muted)">آخرین سرویس: ${eq.lastMaintenance || '-'}</span>
              <span style="color:${needsMaint ? 'var(--rose)' : 'var(--text-primary)'}">سرویس بعدی: ${eq.nextMaintenance || '-'}</span>
            </div>
            ${needsMaint ? `<div class="alert-banner" style="margin:-4px -16px -16px;border-radius:0 0 12px 12px;font-size:0.75rem">⚠️ نیاز به سرویس دارد</div>` : ''}
          </div>`;
        }).join('') || emptyState('🔧', 'تجهیزاتی ثبت نشده', '')}
    `;
    }

    function showEquipmentDetail(id) {
        const eq = DB.Inventory.getEquipment(_cId).find(e => e.id === id);
        if (!eq) return;
        showModal(eq.name, `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px">
        <div class="card"><div style="font-size:0.7rem;color:var(--text-muted)">نوع</div><div style="font-size:0.85rem;font-weight:600">${eq.type}</div></div>
        <div class="card"><div style="font-size:0.7rem;color:var(--text-muted)">سریال</div><div style="font-size:0.85rem;font-weight:600">${eq.serialNumber}</div></div>
        <div class="card"><div style="font-size:0.7rem;color:var(--text-muted)">تاریخ خرید</div><div style="font-size:0.85rem;font-weight:600">${eq.purchaseDate || '-'}</div></div>
        <div class="card"><div style="font-size:0.7rem;color:var(--text-muted)">سرویس بعدی</div><div style="font-size:0.85rem;font-weight:600;color:var(--accent)">${eq.nextMaintenance || '-'}</div></div>
      </div>
      <div style="font-size:0.85rem;font-weight:700;margin-bottom:8px">تاریخچه تعمیرات</div>
      ${(eq.maintenanceHistory || []).length === 0 ? '<p style="color:var(--text-muted);font-size:0.8rem">تاریخچه‌ای ثبت نشده</p>' :
                (eq.maintenanceHistory || []).map(h => `<div style="padding:8px;background:var(--bg-elevated);border-radius:8px;margin-bottom:6px;font-size:0.8rem"><div style="font-weight:600">${h.description}</div><div style="color:var(--text-muted)">${h.date} · هزینه: ${fmtM(h.cost)}</div></div>`).join('')}
      <button class="btn-primary full-width" style="margin-top:12px" onclick="window.InventoryModule.addMaintenance('${eq.id}')">+ ثبت تعمیر</button>
    `, null);
    }

    function addMaintenance(eqId) {
        closeModal();
        showModal('ثبت تعمیر', `
      <div class="form-group"><label>توضیح عملیات</label><input type="text" id="maint-desc" class="form-input" placeholder="مثلاً: تعویض روغن"/></div>
      <div class="form-row">
        <div class="form-group"><label>هزینه (افغانی)</label><input type="number" id="maint-cost" class="form-input" placeholder="0"/></div>
        <div class="form-group"><label>تاریخ</label><input type="date" id="maint-date" class="form-input" value="${new Date().toISOString().split('T')[0]}"/></div>
      </div>
      <div class="form-group"><label>سرویس بعدی</label><input type="date" id="maint-next" class="form-input"/></div>
    `, () => {
            const eq = DB.Inventory.getEquipment(_cId).find(e => e.id === eqId);
            if (!eq) return false;
            const newRecord = { description: document.getElementById('maint-desc').value, cost: parseFloat(document.getElementById('maint-cost').value) || 0, date: document.getElementById('maint-date').value };
            const history = [...(eq.maintenanceHistory || []), newRecord];
            DB.Inventory.updateEquipment(eqId, { maintenanceHistory: history, lastMaintenance: newRecord.date, nextMaintenance: document.getElementById('maint-next').value, status: 'operational' }, _cId);
            App.showToast('تعمیر ثبت شد', 'success');
            return true;
        });
    }

    function showEquipmentForm() {
        showModal('تجهیزات جدید', `
      <div class="form-group"><label>نام دستگاه</label><input type="text" id="eq-name" class="form-input"/></div>
      <div class="form-row">
        <div class="form-group"><label>نوع</label><select id="eq-type" class="form-select"><option>ماشین‌آلات</option><option>تجهیزات</option><option>ابزارآلات</option><option>وسایل نقلیه</option></select></div>
        <div class="form-group"><label>شماره سریال</label><input type="text" id="eq-serial" class="form-input"/></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>تاریخ خرید</label><input type="date" id="eq-purchase" class="form-input"/></div>
        <div class="form-group"><label>سرویس بعدی</label><input type="date" id="eq-next" class="form-input"/></div>
      </div>
    `, () => {
            const name = document.getElementById('eq-name').value.trim();
            if (!name) { App.showToast('نام را وارد کنید', 'error'); return false; }
            DB.Inventory.createEquipment({ name, type: document.getElementById('eq-type').value, serialNumber: document.getElementById('eq-serial').value, purchaseDate: document.getElementById('eq-purchase').value, nextMaintenance: document.getElementById('eq-next').value, status: 'operational', maintenanceHistory: [] }, _cId);
            App.showToast('تجهیزات ثبت شد', 'success');
            return true;
        });
    }

    // ---- BOM ----
    function renderBOM(el) {
        const boms = DB.Inventory.getBOMs(_cId);
        el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.InventoryModule.showBOMForm()">➕ فرمول ساخت جدید</button>
      </div>
      <div class="section-header"><span class="section-title">فرمول‌های تولید (BOM)</span></div>
      ${boms.map(bom => `
        <div class="bom-card">
          <div class="bom-header">
            <div>
              <div style="font-size:0.9rem;font-weight:700">${bom.productName}</div>
              <div style="font-size:0.72rem;color:var(--text-muted)">${bom.productCode} · ${bom.laborHours || 0} ساعت کار</div>
            </div>
            <button class="btn-primary btn-sm" onclick="window.InventoryModule.produceBOM('${bom.id}')">🏭 تولید</button>
          </div>
          ${(bom.ingredients || []).map(ing => `
            <div class="bom-ingredient"><span>${ing.name}</span><span style="font-weight:700">${ing.quantity} ${ing.unit}</span></div>
          `).join('')}
          <div class="bom-ingredient" style="background:var(--bg-elevated)">
            <span style="font-weight:700">هزینه سربار</span>
            <span style="font-weight:700;color:var(--accent)">${fmtM(bom.overhead)}</span>
          </div>
        </div>
      `).join('') || emptyState('🏭', 'فرمول ساختی تعریف نشده', 'BOM برای محصولات تولیدی تعریف کنید')}
    `;
    }

    function produceBOM(bomId) {
        const bom = DB.Inventory.getBOMs(_cId).find(b => b.id === bomId);
        if (!bom) return;
        const products = DB.Inventory.getProducts(_cId);
        const issues = [];
        let canProduce = true;
        (bom.ingredients || []).forEach(ing => {
            const p = products.find(pr => pr.name === ing.name);
            if (!p || p.currentStock < ing.quantity) { canProduce = false; issues.push(`${ing.name}: موجود ${p?.currentStock || 0}`); }
        });
        if (!canProduce) { App.showToast(`موجودی کافی نیست: ${issues[0]}`, 'error'); return; }
        (bom.ingredients || []).forEach(ing => {
            const p = products.find(pr => pr.name === ing.name);
            if (p) DB.Inventory.createMovement({ type: 'out', productId: p.id, quantity: ing.quantity, date: new Date().toISOString().split('T')[0], reference: `BOM:${bom.productCode}` }, _cId);
        });
        App.showToast(`تولید ${bom.productName} ثبت شد`, 'success');
        App.refresh();
    }

    function showBOMForm() {
        showModal('فرمول ساخت جدید', `
      <div class="form-group"><label>محصول نهایی</label><input type="text" id="bom-product" class="form-input" placeholder="نام محصول"/></div>
      <div class="form-row">
        <div class="form-group"><label>کد محصول</label><input type="text" id="bom-code" class="form-input" placeholder="FP-XXX"/></div>
        <div class="form-group"><label>ساعت کار</label><input type="number" id="bom-labor" class="form-input" placeholder="0" step="0.5"/></div>
      </div>
      <div class="form-group"><label>هزینه سربار (افغانی)</label><input type="number" id="bom-overhead" class="form-input" placeholder="0"/></div>
      <div style="font-size:0.85rem;font-weight:700;margin:12px 0 8px">مواد اولیه</div>
      <div id="bom-ingredients">
        <div style="display:grid;grid-template-columns:2fr 1fr 1fr;gap:6px;margin-bottom:8px">
          <input type="text" class="form-input bom-ing-name" placeholder="نام کالا"/>
          <input type="number" class="form-input bom-ing-qty" placeholder="مقدار"/>
          <input type="text" class="form-input bom-ing-unit" placeholder="واحد" value="عدد"/>
        </div>
      </div>
      <button class="btn-secondary full-width btn-sm" onclick="window.InventoryModule.addBOMIngredient()">+ افزودن جزء</button>
    `, () => {
            const productName = document.getElementById('bom-product').value.trim();
            if (!productName) { App.showToast('نام محصول را وارد کنید', 'error'); return false; }
            const ings = [];
            document.querySelectorAll('#bom-ingredients > div').forEach(row => {
                const n = row.querySelector('.bom-ing-name')?.value.trim();
                const q = parseFloat(row.querySelector('.bom-ing-qty')?.value);
                const u = row.querySelector('.bom-ing-unit')?.value.trim();
                if (n && q > 0) ings.push({ name: n, quantity: q, unit: u || 'عدد' });
            });
            DB.Inventory.createBOM({ productName, productCode: document.getElementById('bom-code').value, laborHours: parseFloat(document.getElementById('bom-labor').value) || 0, overhead: parseFloat(document.getElementById('bom-overhead').value) || 0, ingredients: ings }, _cId);
            App.showToast('فرمول ساخت ثبت شد', 'success');
            return true;
        });
    }

    function addBOMIngredient() {
        const cont = document.getElementById('bom-ingredients');
        if (!cont) return;
        const row = document.createElement('div');
        row.style.cssText = 'display:grid;grid-template-columns:2fr 1fr 1fr;gap:6px;margin-bottom:8px';
        row.innerHTML = `<input type="text" class="form-input bom-ing-name" placeholder="نام کالا"/><input type="number" class="form-input bom-ing-qty" placeholder="مقدار"/><input type="text" class="form-input bom-ing-unit" placeholder="واحد" value="عدد"/>`;
        cont.appendChild(row);
    }

    // ---- Warehouses ----
    function renderWarehouses(el) {
        const warehouses = DB.Inventory.getWarehouses(_cId);
        el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.InventoryModule.showWarehouseForm()">➕ انبار جدید</button>
      </div>
      <div class="section-header"><span class="section-title">انبارها</span></div>
      ${warehouses.map(w => `
        <div class="card" style="margin:0 16px 10px;display:flex;align-items:center;gap:12px">
          <div style="width:44px;height:44px;border-radius:10px;background:var(--violet-light);display:flex;align-items:center;justify-content:center;font-size:1.4rem">🏭</div>
          <div style="flex:1">
            <div style="font-size:0.9rem;font-weight:700">${w.name}</div>
            <div style="font-size:0.72rem;color:var(--text-muted)">${w.location || ''} · مدیر: ${w.manager || ''}</div>
          </div>
        </div>
      `).join('') || emptyState('🏭', 'انباری تعریف نشده', '')}
    `;
    }

    function showWarehouseForm() {
        showModal('انبار جدید', `
      <div class="form-group"><label>نام انبار</label><input type="text" id="wh-name" class="form-input"/></div>
      <div class="form-group"><label>آدرس</label><input type="text" id="wh-location" class="form-input"/></div>
      <div class="form-row">
        <div class="form-group"><label>مدیر انبار</label><input type="text" id="wh-manager" class="form-input"/></div>
        <div class="form-group"><label>ظرفیت</label><input type="number" id="wh-capacity" class="form-input" placeholder="0"/></div>
      </div>
    `, () => {
            const name = document.getElementById('wh-name').value.trim();
            if (!name) { App.showToast('نام انبار را وارد کنید', 'error'); return false; }
            DB.Inventory.createWarehouse({ name, location: document.getElementById('wh-location').value, manager: document.getElementById('wh-manager').value, capacity: parseFloat(document.getElementById('wh-capacity').value) || 0 }, _cId);
            App.showToast('انبار اضافه شد', 'success');
            return true;
        });
    }

    // Helpers
    function fmtN(n) { return new Intl.NumberFormat('fa-IR').format(n || 0); }
    function fmtM(n) { return new Intl.NumberFormat('fa-IR').format(Math.round(n || 0)) + ' ؋'; }
    function emptyState(icon, title, sub) { return `<div class="empty-state"><div class="empty-state-icon">${icon}</div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div>`; }

    pub.render = render;
    pub.filterProducts = filterProducts;
    pub.showProductForm = showProductForm;
    pub.showProductDetail = showProductDetail;
    pub.showMoveForm = showMoveForm;
    pub.showEquipmentDetail = showEquipmentDetail;
    pub.addMaintenance = addMaintenance;
    pub.showEquipmentForm = showEquipmentForm;
    pub.produceBOM = produceBOM;
    pub.showBOMForm = showBOMForm;
    pub.addBOMIngredient = addBOMIngredient;
    pub.showWarehouseForm = showWarehouseForm;
    pub.handleFAB = showProductForm;

    return pub;
})();
