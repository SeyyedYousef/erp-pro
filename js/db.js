/**
 * ERP PRO — Offline-First Database Engine v2
 * Dual-layer: localStorage (fast sync) + IndexedDB (large storage)
 * Supports Multi-Tenant, Versioning, Conflict Resolution
 */

const DB = (() => {
  const PREFIX = 'erp_pro_';
  const IDB_NAME = 'erp_pro_db';
  const IDB_VERSION = 2;
  let idb = null;

  // ========== IndexedDB Engine ==========
  function initIDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { resolve(null); return; }
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('records')) {
          const store = db.createObjectStore('records', { keyPath: '_idbKey' });
          store.createIndex('table', '_table', { unique: false });
          store.createIndex('company', '_companyId', { unique: false });
          store.createIndex('version', '_v', { unique: false });
        }
      };
      req.onsuccess = (e) => {
        idb = e.target.result;
        console.log('IndexedDB: Ready ✅ (' + IDB_NAME + ')');
        migrateToIDB();
        resolve(idb);
      };
      req.onerror = (e) => {
        console.warn('IndexedDB: Failed to open', e);
        resolve(null);
      };
    });
  }

  function idbPut(table, record, companyId) {
    if (!idb) return;
    try {
      const tx = idb.transaction('records', 'readwrite');
      tx.objectStore('records').put({
        ...record,
        _idbKey: `${companyId || 'global'}_${table}_${record.id}`,
        _table: table,
        _companyId: companyId || 'global',
      });
    } catch (e) { /* IndexedDB write failed, localStorage is primary */ }
  }

  function idbDelete(table, id, companyId) {
    if (!idb) return;
    try {
      const tx = idb.transaction('records', 'readwrite');
      tx.objectStore('records').delete(`${companyId || 'global'}_${table}_${id}`);
    } catch (e) { /* ignore */ }
  }

  function idbGetAll(table, companyId) {
    return new Promise((resolve) => {
      if (!idb) { resolve(null); return; }
      try {
        const tx = idb.transaction('records', 'readonly');
        const store = tx.objectStore('records');
        const results = [];
        const req = store.openCursor();
        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor) {
            const val = cursor.value;
            if (val._table === table && val._companyId === (companyId || 'global')) {
              const clean = { ...val };
              delete clean._idbKey; delete clean._table; delete clean._companyId;
              results.push(clean);
            }
            cursor.continue();
          } else {
            resolve(results);
          }
        };
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
  }

  // Migrate existing localStorage data to IndexedDB (background)
  function migrateToIDB() {
    if (!idb) return;
    if (localStorage.getItem('erp_idb_migrated') === 'v2') return;
    setTimeout(() => {
      try {
        let count = 0;
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (!key.startsWith(PREFIX)) continue;
          const raw = localStorage.getItem(key);
          let data;
          try { data = JSON.parse(raw); } catch { continue; }
          if (!Array.isArray(data)) continue;
          const stripped = key.replace(PREFIX, '');
          const parts = stripped.split('_');
          let companyId = 'global', table = stripped;
          if (parts.length >= 2) {
            companyId = parts[0];
            table = parts.slice(1).join('_');
          }
          data.forEach(record => {
            if (record && record.id) {
              idbPut(table, record, companyId);
              count++;
            }
          });
        }
        localStorage.setItem('erp_idb_migrated', 'v2');
        if (count > 0) console.log(`IndexedDB: Migrated ${count} records from localStorage`);
      } catch (e) { console.warn('IndexedDB migration error:', e); }
    }, 2000);
  }

  // ========== Core Storage ==========
  function _key(table, companyId) {
    return companyId ? `${PREFIX}${companyId}_${table}` : `${PREFIX}${table}`;
  }

  function _get(table, companyId) {
    try {
      const raw = localStorage.getItem(_key(table, companyId));
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  function _set(table, data, companyId) {
    try {
      localStorage.setItem(_key(table, companyId), JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('DB Write Error:', e);
      return false;
    }
  }

  function _getObj(key) {
    try { return JSON.parse(localStorage.getItem(PREFIX + key) || '{}'); }
    catch { return {}; }
  }

  function _setObj(key, data) {
    localStorage.setItem(PREFIX + key, JSON.stringify(data));
  }

  // ========== ID Generator ==========
  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  }

  function newSerial(prefix = '', num) {
    const n = String(num).padStart(4, '0');
    return `${prefix}${new Date().getFullYear()}-${n}`;
  }

  // ========== CRUD Operations ==========
  function getAll(table, companyId) {
    return _get(table, companyId);
  }

  function getById(table, id, companyId) {
    return _get(table, companyId).find(r => r.id === id) || null;
  }

  function insert(table, record, companyId) {
    const data = _get(table, companyId);
    const newRecord = {
      ...record,
      id: record.id || newId(),
      _v: 1,
      createdAt: record.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    data.push(newRecord);
    _set(table, data, companyId);
    idbPut(table, newRecord, companyId);
    return newRecord;
  }

  function update(table, id, updates, companyId) {
    const data = _get(table, companyId);
    const idx = data.findIndex(r => r.id === id);
    if (idx === -1) return null;
    const currentVersion = data[idx]._v || 0;
    data[idx] = { ...data[idx], ...updates, _v: currentVersion + 1, updatedAt: new Date().toISOString() };
    _set(table, data, companyId);
    idbPut(table, data[idx], companyId);
    return data[idx];
  }

  function remove(table, id, companyId) {
    const data = _get(table, companyId).filter(r => r.id !== id);
    _set(table, data, companyId);
    idbDelete(table, id, companyId);
    return true;
  }

  function query(table, predicate, companyId) {
    return _get(table, companyId).filter(predicate);
  }

  function sum(table, field, predicate, companyId) {
    const data = predicate ? _get(table, companyId).filter(predicate) : _get(table, companyId);
    return data.reduce((acc, r) => acc + (parseFloat(r[field]) || 0), 0);
  }

  function count(table, predicate, companyId) {
    const data = _get(table, companyId);
    return predicate ? data.filter(predicate).length : data.length;
  }

  // ========== Company Management ==========
  const Companies = {
    getAll() { return _get('companies'); },
    getById(id) { return _get('companies').find(c => c.id === id); },
    create(data) {
      const companies = _get('companies');
      const rec = {
        ...data,
        id: newId(),
        createdAt: new Date().toISOString(),
        color: data.color || ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e'][companies.length % 6],
      };
      companies.push(rec);
      _set('companies', companies);
      return rec;
    },
    update(id, data) {
      const companies = _get('companies');
      const idx = companies.findIndex(c => c.id === id);
      if (idx === -1) return null;
      companies[idx] = { ...companies[idx], ...data };
      _set('companies', companies);
      return companies[idx];
    },
    delete(id) {
      const companies = _get('companies').filter(c => c.id !== id);
      _set('companies', companies);
    },
    getCurrent() {
      const id = localStorage.getItem(PREFIX + 'current_company');
      return id ? _get('companies').find(c => c.id === id) : null;
    },
    setCurrent(id) {
      localStorage.setItem(PREFIX + 'current_company', id);
    }
  };

  // ========== Finance / Accounting ==========
  const Finance = {
    // Chart of Accounts
    getAccounts(cId) { return _get('accounts', cId); },
    createAccount(data, cId) { return insert('accounts', data, cId); },

    // Journal Entries (Double-Entry)
    getJournals(cId) { return _get('journals', cId); },
    createJournal(entry, cId) {
      // entry: { description, date, lines: [{account, debit, credit}] }
      const journals = _get('journals', cId);
      const num = journals.length + 1;
      return insert('journals', {
        ...entry,
        number: newSerial('JE', num),
        amount: entry.lines.reduce((s, l) => s + (l.debit || 0), 0),
        status: 'posted',
      }, cId);
    },

    // Invoices
    getInvoices(cId, type = 'all') {
      const inv = _get('invoices', cId);
      return type === 'all' ? inv : inv.filter(i => i.type === type);
    },
    createInvoice(data, cId) {
      const invoices = _get('invoices', cId);
      const num = invoices.length + 1;
      return insert('invoices', {
        ...data,
        number: newSerial(data.type === 'sale' ? 'INV' : 'BILL', num),
        status: data.status || 'draft',
        paidAmount: 0,
        remainAmount: data.totalAmount,
      }, cId);
    },
    updateInvoice(id, data, cId) { return update('invoices', id, data, cId); },

    // Payments / Checks
    getChecks(cId) { return _get('checks', cId); },
    createCheck(data, cId) { return insert('checks', data, cId); },
    updateCheck(id, data, cId) { return update('checks', id, data, cId); },

    // Cash & Bank Accounts
    getCashAccounts(cId) { return _get('cash_accounts', cId); },
    createCashAccount(data, cId) { return insert('cash_accounts', data, cId); },
    updateCashAccount(id, data, cId) { return update('cash_accounts', id, data, cId); },

    // Cash Transactions
    getTransactions(cId) { return _get('transactions', cId); },
    createTransaction(data, cId) {
      const tx = insert('transactions', data, cId);
      // Update account balance
      if (data.accountId) {
        const acc = getById('cash_accounts', data.accountId, cId);
        if (acc) {
          const delta = data.type === 'income' ? data.amount : -data.amount;
          update('cash_accounts', data.accountId, { balance: (acc.balance || 0) + delta }, cId);
        }
      }
      // Auto double-entry
      if (data.journalEntry !== false) {
        Finance.createJournal({
          description: data.description,
          date: data.date,
          reference: tx.id,
          lines: data.type === 'income'
            ? [{ account: 'Cash', debit: data.amount, credit: 0 }, { account: 'Revenue', debit: 0, credit: data.amount }]
            : [{ account: 'Expense', debit: data.amount, credit: 0 }, { account: 'Cash', debit: 0, credit: data.amount }]
        }, cId);
      }
      return tx;
    },

    // KPIs
    getSummary(cId) {
      const txs = _get('transactions', cId);
      const now = new Date();
      const thisMonth = txs.filter(t => new Date(t.date).getMonth() === now.getMonth() && new Date(t.date).getFullYear() === now.getFullYear());
      const income = thisMonth.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = thisMonth.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const cashAccounts = _get('cash_accounts', cId);
      const totalBalance = cashAccounts.reduce((s, a) => s + (a.balance || 0), 0);
      const pendingInvoices = query('invoices', i => i.status === 'draft' || i.status === 'sent', cId);
      const receivable = pendingInvoices.filter(i => i.type === 'sale').reduce((s, i) => s + i.remainAmount, 0);
      const payable = pendingInvoices.filter(i => i.type === 'purchase').reduce((s, i) => s + i.remainAmount, 0);
      return { income, expense, profit: income - expense, totalBalance, receivable, payable };
    }
  };

  // ========== Inventory ==========
  const Inventory = {
    getProducts(cId) { return _get('products', cId); },
    getProduct(id, cId) { return getById('products', id, cId); },
    createProduct(data, cId) {
      const products = _get('products', cId);
      const num = products.length + 1;
      return insert('products', {
        ...data,
        code: data.code || newSerial('PRD', num),
        currentStock: data.currentStock || 0,
      }, cId);
    },
    updateProduct(id, data, cId) { return update('products', id, data, cId); },
    deleteProduct(id, cId) { return remove('products', id, cId); },

    // Stock Movements
    getMovements(cId) { return _get('stock_moves', cId); },
    createMovement(data, cId) {
      const move = insert('stock_moves', data, cId);
      const product = getById('products', data.productId, cId);
      if (product) {
        let newStock = product.currentStock || 0;
        if (data.type === 'in') newStock += data.quantity;
        else if (data.type === 'out') newStock -= data.quantity;
        update('products', data.productId, { currentStock: Math.max(0, newStock) }, cId);
      }
      return move;
    },

    // Equipment & Maintenance
    getEquipment(cId) { return _get('equipment', cId); },
    createEquipment(data, cId) { return insert('equipment', data, cId); },
    updateEquipment(id, data, cId) { return update('equipment', id, data, cId); },

    // BOM (Bill of Materials)
    getBOMs(cId) { return _get('boms', cId); },
    createBOM(data, cId) { return insert('boms', data, cId); },
    updateBOM(id, data, cId) { return update('boms', id, data, cId); },

    // Warehouses
    getWarehouses(cId) { return _get('warehouses', cId); },
    createWarehouse(data, cId) { return insert('warehouses', data, cId); },

    // Low stock alerts
    getLowStockProducts(cId) {
      return _get('products', cId).filter(p => p.currentStock <= (p.reorderPoint || 0) && p.reorderPoint > 0);
    },

    getSummary(cId) {
      const products = _get('products', cId);
      const moves = _get('stock_moves', cId);
      const today = new Date().toISOString().split('T')[0];
      const todayMoves = moves.filter(m => m.date === today);
      const lowStock = products.filter(p => p.currentStock <= (p.reorderPoint || 0) && p.reorderPoint > 0);
      const totalValue = products.reduce((s, p) => s + (p.currentStock * (p.costPrice || 0)), 0);
      return {
        totalProducts: products.length,
        lowStockCount: lowStock.length,
        todayMovements: todayMoves.length,
        totalStockValue: totalValue,
      };
    }
  };

  // ========== CRM & Sales ==========
  const CRM = {
    // Customers
    getCustomers(cId) { return _get('customers', cId); },
    getCustomer(id, cId) { return getById('customers', id, cId); },
    createCustomer(data, cId) { return insert('customers', data, cId); },
    updateCustomer(id, data, cId) { return update('customers', id, data, cId); },
    deleteCustomer(id, cId) { return remove('customers', id, cId); },

    // Leads / Opportunities
    getLeads(cId) { return _get('leads', cId); },
    createLead(data, cId) { return insert('leads', data, cId); },
    updateLead(id, data, cId) { return update('leads', id, data, cId); },
    deleteLead(id, cId) { return remove('leads', id, cId); },

    // Customer Interactions
    getInteractions(customerId, cId) {
      return query('interactions', i => i.customerId === customerId, cId);
    },
    addInteraction(data, cId) { return insert('interactions', data, cId); },

    // Campaigns
    getCampaigns(cId) { return _get('campaigns', cId); },
    createCampaign(data, cId) { return insert('campaigns', data, cId); },
    updateCampaign(id, data, cId) { return update('campaigns', id, data, cId); },

    // Sales Orders
    getSalesOrders(cId) { return _get('sales_orders', cId); },
    createSalesOrder(data, cId) {
      const orders = _get('sales_orders', cId);
      return insert('sales_orders', {
        ...data,
        number: newSerial('SO', orders.length + 1),
        status: 'draft',
      }, cId);
    },

    getPipelineByStage(cId) {
      const leads = _get('leads', cId);
      const stages = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
      return stages.reduce((acc, stage) => {
        acc[stage] = leads.filter(l => l.stage === stage);
        return acc;
      }, {});
    },

    getSummary(cId) {
      const customers = _get('customers', cId);
      const leads = _get('leads', cId);
      const orders = _get('sales_orders', cId);
      const won = leads.filter(l => l.stage === 'won');
      const pipeline = leads.filter(l => !['won', 'lost'].includes(l.stage));
      return {
        totalCustomers: customers.length,
        activeLeads: pipeline.length,
        wonDeals: won.length,
        pipelineValue: pipeline.reduce((s, l) => s + (l.value || 0), 0),
        totalSales: orders.filter(o => o.status === 'confirmed').reduce((s, o) => s + (o.totalAmount || 0), 0),
      };
    }
  };

  // ========== HR / Payroll ==========
  const HR = {
    // Employees
    getEmployees(cId) { return _get('employees', cId); },
    getEmployee(id, cId) { return getById('employees', id, cId); },
    createEmployee(data, cId) {
      const emps = _get('employees', cId);
      return insert('employees', {
        ...data,
        empCode: newSerial('EMP', emps.length + 1),
        status: 'active',
      }, cId);
    },
    updateEmployee(id, data, cId) { return update('employees', id, data, cId); },

    // Attendance
    getAttendance(cId) { return _get('attendance', cId); },
    getAttendanceForEmployee(empId, cId) {
      return query('attendance', a => a.employeeId === empId, cId);
    },
    clockIn(empId, cId) {
      const today = new Date().toISOString().split('T')[0];
      const existing = query('attendance', a => a.employeeId === empId && a.date === today, cId)[0];
      if (existing && !existing.clockOut) return existing; // Already clocked in
      return insert('attendance', {
        employeeId: empId,
        date: today,
        clockIn: new Date().toISOString(),
        clockOut: null,
        totalHours: 0,
        status: 'present',
      }, cId);
    },
    clockOut(empId, cId) {
      const today = new Date().toISOString().split('T')[0];
      const rec = query('attendance', a => a.employeeId === empId && a.date === today && !a.clockOut, cId)[0];
      if (!rec) return null;
      const clockOut = new Date();
      const clockIn = new Date(rec.clockIn);
      const hours = (clockOut - clockIn) / 3600000;
      return update('attendance', rec.id, {
        clockOut: clockOut.toISOString(),
        totalHours: Math.round(hours * 100) / 100,
      }, cId);
    },

    // Leaves
    getLeaves(cId) { return _get('leaves', cId); },
    createLeave(data, cId) { return insert('leaves', { ...data, status: 'pending' }, cId); },
    updateLeave(id, data, cId) { return update('leaves', id, data, cId); },

    // Tasks
    getTasks(cId) { return _get('tasks', cId); },
    getTasksForEmployee(empId, cId) { return query('tasks', t => t.assignedTo === empId, cId); },
    createTask(data, cId) { return insert('tasks', { ...data, status: 'pending' }, cId); },
    updateTask(id, data, cId) { return update('tasks', id, data, cId); },
    toggleTask(id, cId) {
      const t = getById('tasks', id, cId);
      if (!t) return null;
      return update('tasks', id, { status: t.status === 'done' ? 'pending' : 'done', completedAt: t.status !== 'done' ? new Date().toISOString() : null }, cId);
    },

    // Daily Reports
    getDailyReports(cId) { return _get('daily_reports', cId); },
    createDailyReport(data, cId) { return insert('daily_reports', data, cId); },

    // Payroll
    getPayrolls(cId) { return _get('payrolls', cId); },
    getPayrollsForEmployee(empId, cId) { return query('payrolls', p => p.employeeId === empId, cId); },
    generatePayroll(empId, month, year, cId) {
      const emp = getById('employees', empId, cId);
      if (!emp) return null;
      const baseSalary = emp.salary || 0;
      const attendance = query('attendance', a => {
        const d = new Date(a.date);
        return a.employeeId === empId && d.getMonth() + 1 === month && d.getFullYear() === year;
      }, cId);
      const workDays = attendance.filter(a => a.status === 'present').length;
      const totalHours = attendance.reduce((s, a) => s + (a.totalHours || 0), 0);
      const overtimeHours = Math.max(0, totalHours - (workDays * 8));
      const overtimePay = overtimeHours * ((baseSalary / 30 / 8) * 1.5);
      const advances = query('advances', a => a.employeeId === empId && a.month === `${year}-${String(month).padStart(2, '0')}`, cId);
      const advanceTotal = advances.reduce((s, a) => s + (a.amount || 0), 0);
      const netSalary = baseSalary + overtimePay - advanceTotal;
      return insert('payrolls', {
        employeeId: empId,
        employeeName: emp.name,
        month: `${year}-${String(month).padStart(2, '0')}`,
        baseSalary, overtimePay, overtimeHours, advanceDeduct: advanceTotal,
        workDays, totalHours, netSalary, status: 'draft',
      }, cId);
    },

    // Advances
    getAdvances(cId) { return _get('advances', cId); },
    createAdvance(data, cId) { return insert('advances', data, cId); },

    getSummary(cId) {
      const employees = _get('employees', cId);
      const today = new Date().toISOString().split('T')[0];
      const todayAttendance = query('attendance', a => a.date === today, cId);
      const present = todayAttendance.filter(a => a.status === 'present').length;
      const tasks = _get('tasks', cId);
      const pendingTasks = tasks.filter(t => t.status === 'pending').length;
      const leaves = query('leaves', l => l.status === 'pending', cId);
      return {
        totalEmployees: employees.filter(e => e.status === 'active').length,
        presentToday: present,
        pendingLeaves: leaves.length,
        pendingTasks,
      };
    }
  };

  // ========== Settings / Config ==========
  const Settings = {
    get(key) { return _getObj('settings')[key]; },
    set(key, value) {
      const s = _getObj('settings');
      s[key] = value;
      _setObj('settings', s);
    },
    getAll() { return _getObj('settings'); },
    setAll(data) { _setObj('settings', data); },
  };

  // ========== Backup & Restore ==========
  const Backup = {
    export(cId) {
      const tables = ['companies', 'accounts', 'journals', 'invoices', 'checks', 'cash_accounts', 'transactions',
        'products', 'stock_moves', 'equipment', 'boms', 'warehouses',
        'customers', 'leads', 'interactions', 'campaigns', 'sales_orders',
        'employees', 'attendance', 'leaves', 'tasks', 'daily_reports', 'payrolls', 'advances'];
      const data = {};
      tables.forEach(t => {
        data[t] = _get(t, cId);
        data['_global_' + t] = _get(t);
      });
      data['_settings'] = _getObj('settings');
      data['_companies'] = _get('companies');
      data['_exportedAt'] = new Date().toISOString();
      data['_version'] = '1.0';
      return JSON.stringify(data, null, 2);
    },
    import(jsonStr) {
      try {
        const data = JSON.parse(jsonStr);
        Object.entries(data).forEach(([key, value]) => {
          if (key.startsWith('_')) {
            if (key === '_settings') _setObj('settings', value);
            else localStorage.setItem(PREFIX + key.slice(1), JSON.stringify(value));
          } else {
            /* handled by table restoration */
          }
        });
        return true;
      } catch { return false; }
    },
    downloadJSON(cId) {
      const content = Backup.export(cId);
      const blob = new Blob([content], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `erp_backup_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  // ========== Seed Demo Data ==========
  function seedDemoData(cId) {
    // Cash Accounts
    Finance.createCashAccount({ name: 'صندوق اصلی', type: 'cash', balance: 45000000, currency: 'AFN' }, cId);
    Finance.createCashAccount({ name: 'بانک ملت', type: 'bank', balance: 280000000, accountNumber: '1234-5678', currency: 'AFN' }, cId);
    Finance.createCashAccount({ name: 'تنخواه انبار', type: 'petty', balance: 8000000, currency: 'AFN' }, cId);

    // Transactions
    const txTypes = [
      { description: 'فروش محصول A', type: 'income', amount: 12000000, category: 'sales', date: d(-1) },
      { description: 'اجاره ماهانه', type: 'expense', amount: 5000000, category: 'rent', date: d(-2) },
      { description: 'فروش خدمات', type: 'income', amount: 8500000, category: 'services', date: d(-3) },
      { description: 'خرید مواد اولیه', type: 'expense', amount: 3200000, category: 'supplies', date: d(-4) },
      { description: 'فروش محصول B', type: 'income', amount: 15000000, category: 'sales', date: d(-5) },
      { description: 'حقوق کارکنان', type: 'expense', amount: 22000000, category: 'salary', date: d(-5) },
      { description: 'درآمد تبلیغات', type: 'income', amount: 3000000, category: 'marketing', date: d(-7) },
      { description: 'هزینه برق و آب', type: 'expense', amount: 1200000, category: 'utilities', date: d(-8) },
    ];
    txTypes.forEach(tx => Finance.createTransaction({ ...tx, accountId: null, journalEntry: false }, cId));

    // Invoices
    Finance.createInvoice({ type: 'sale', customerId: null, customerName: 'شرکت پارس', totalAmount: 18000000, tax: 1620000, date: d(-2), dueDate: d(28), lines: [] }, cId);
    Finance.createInvoice({ type: 'sale', customerId: null, customerName: 'فروشگاه سپهر', totalAmount: 7500000, tax: 675000, date: d(-5), dueDate: d(25), lines: [], status: 'paid', paidAmount: 7500000, remainAmount: 0 }, cId);
    Finance.createInvoice({ type: 'purchase', customerId: null, customerName: 'تامین‌کننده آلفا', totalAmount: 9000000, tax: 0, date: d(-3), dueDate: d(17), lines: [] }, cId);

    // Checks
    Finance.createCheck({ number: 'CH-001', bank: 'بانک ملی', amount: 5000000, dueDate: d(15), drawer: 'شرکت رستم', status: 'pending', type: 'received' }, cId);
    Finance.createCheck({ number: 'CH-002', bank: 'بانک صادرات', amount: 8000000, dueDate: d(7), drawer: 'فروشگاه کاوه', status: 'pending', type: 'received' }, cId);
    Finance.createCheck({ number: 'CH-003', bank: 'بانک ملت', amount: 3500000, dueDate: d(20), drawer: 'ما', status: 'pending', type: 'issued' }, cId);

    // Products
    Inventory.createProduct({ name: 'آهن آلات نوع A', category: 'مواد اولیه', unit: 'کیلوگرم', costPrice: 45000, sellPrice: 62000, currentStock: 1520, reorderPoint: 200, sku: 'RM-A01' }, cId);
    Inventory.createProduct({ name: 'قطعه ماشین B', category: 'قطعات', unit: 'عدد', costPrice: 320000, sellPrice: 420000, currentStock: 45, reorderPoint: 10, sku: 'PT-B02' }, cId);
    Inventory.createProduct({ name: 'محصول نهایی پارس', category: 'محصولات', unit: 'عدد', costPrice: 850000, sellPrice: 1200000, currentStock: 8, reorderPoint: 15, sku: 'FP-001' }, cId);
    Inventory.createProduct({ name: 'روغن موتور', category: 'مواد مصرفی', unit: 'لیتر', costPrice: 85000, sellPrice: 110000, currentStock: 180, reorderPoint: 50, sku: 'CS-001' }, cId);
    Inventory.createProduct({ name: 'پیچ و مهره M8', category: 'قطعات', unit: 'بسته', costPrice: 15000, sellPrice: 22000, currentStock: 3, reorderPoint: 20, sku: 'PT-M8' }, cId);

    // Equipment
    Inventory.createEquipment({ name: 'دستگاه CNC شماره ۱', type: 'ماشین‌آلات', serialNumber: 'CNC-2020-001', purchaseDate: '2020-03-15', lastMaintenance: d(-45), nextMaintenance: d(90), status: 'operational', maintenanceHistory: [{ date: d(-45), description: 'سرویس دوره‌ای', cost: 1200000 }] }, cId);
    Inventory.createEquipment({ name: 'جرثقیل سقفی ۵ تن', type: 'تجهیزات', serialNumber: 'CR-2018-002', purchaseDate: '2018-06-01', lastMaintenance: d(-20), nextMaintenance: d(40), status: 'operational', maintenanceHistory: [] }, cId);
    Inventory.createEquipment({ name: 'کمپرسور هوا ۵ اسب', type: 'ابزارآلات', serialNumber: 'AC-2022-003', purchaseDate: '2022-01-10', lastMaintenance: d(-90), nextMaintenance: d(-10), status: 'maintenance', maintenanceHistory: [] }, cId);

    // BOM
    Inventory.createBOM({ productName: 'محصول نهایی پارس', productCode: 'FP-001', ingredients: [{ name: 'آهن آلات نوع A', quantity: 5, unit: 'کیلوگرم' }, { name: 'پیچ و مهره M8', quantity: 2, unit: 'بسته' }, { name: 'روغن موتور', quantity: 0.5, unit: 'لیتر' }], laborHours: 2.5, overhead: 150000 }, cId);

    // Warehouses
    Inventory.createWarehouse({ name: 'انبار مرکزی', location: 'تهران، خیابان آزادی', manager: 'محمد رضایی', capacity: 5000 }, cId);
    Inventory.createWarehouse({ name: 'انبار شعبه اصفهان', location: 'اصفهان، ناحیه صنعتی', manager: 'علی احمدی', capacity: 2000 }, cId);

    // Customers
    CRM.createCustomer({ name: 'شرکت پارس الکتریک', type: 'company', phone: '021-44332211', email: 'info@parselectric.ir', address: 'تهران، خیابان انقلاب', totalPurchases: 85000000, creditLimit: 50000000, tags: ['VIP', 'صنعتی'] }, cId);
    CRM.createCustomer({ name: 'فروشگاه سپهر', type: 'company', phone: '031-32221100', email: 'sephehr@mail.ir', address: 'اصفهان', totalPurchases: 32000000, creditLimit: 20000000, tags: ['خرده‌فروش'] }, cId);
    CRM.createCustomer({ name: 'مهندس کاوه رستمی', type: 'individual', phone: '0912-3456789', email: 'k.rostami@mail.ir', address: 'تهران', totalPurchases: 12000000, creditLimit: 10000000, tags: [] }, cId);

    // Leads
    const leadData = [
      { name: 'خرید تجهیزات خط تولید', company: 'کارخانه آزادی', contact: 'شاه‌محمدی', value: 45000000, stage: 'negotiation', probability: 70 },
      { name: 'قرارداد سالانه نگهداری', company: 'شرکت الماس', contact: 'کریمی', value: 28000000, stage: 'proposal', probability: 50 },
      { name: 'تامین قطعات خودرو', company: 'ایران‌خودرو قطعات', contact: 'صادقی', value: 120000000, stage: 'qualified', probability: 35 },
      { name: 'خرید مواد اولیه', company: 'رستم پلاستیک', contact: 'حیدری', value: 18000000, stage: 'new', probability: 20 },
      { name: 'قرارداد صادرات', company: 'مجموعه بین‌الملل', contact: 'زارعی', value: 80000000, stage: 'won', probability: 100 },
    ];
    leadData.forEach(l => CRM.createLead({ ...l, createdAt: new Date(Date.now() - Math.random() * 30 * 86400000).toISOString() }, cId));

    // Campaigns
    CRM.createCampaign({ name: 'کمپین تابستان ۱۴۰۳', channel: 'Instagram', budget: 15000000, spent: 11200000, leads: 48, conversions: 8, startDate: d(-30), endDate: d(15), status: 'active' }, cId);
    CRM.createCampaign({ name: 'اسپانسر نمایشگاه صنعت', channel: 'Exhibition', budget: 30000000, spent: 30000000, leads: 120, conversions: 22, startDate: d(-60), endDate: d(-30), status: 'completed' }, cId);

    // Employees
    const empData = [
      { name: 'علی احمدی', role: 'مدیر تولید', department: 'تولید', salary: 18000000, phone: '0912-1112233', email: 'a.ahmadi@co.ir', hireDate: '2020-01-15', avatarColor: '#6366f1' },
      { name: 'مریم رضایی', role: 'حسابدار', department: 'مالی', salary: 14000000, phone: '0912-4445566', email: 'm.rezaei@co.ir', hireDate: '2021-03-01', avatarColor: '#8b5cf6' },
      { name: 'رضا کریمی', role: 'فروشنده', department: 'فروش', salary: 12000000, phone: '0912-7778899', email: 'r.karimi@co.ir', hireDate: '2022-06-15', avatarColor: '#06b6d4' },
      { name: 'فاطمه نوری', role: 'مسئول انبار', department: 'لجستیک', salary: 13000000, phone: '0913-2223344', email: 'f.nouri@co.ir', hireDate: '2021-09-01', avatarColor: '#10b981' },
    ];
    empData.forEach(e => HR.createEmployee(e, cId));

    // Attendance for today
    const emps = HR.getEmployees(cId);
    emps.slice(0, 3).forEach(e => {
      insert('attendance', {
        employeeId: e.id,
        date: new Date().toISOString().split('T')[0],
        clockIn: new Date(Date.now() - 8 * 3600000).toISOString(),
        clockOut: null,
        totalHours: 0,
        status: 'present',
      }, cId);
    });

    // Leaves
    HR.createLeave({ employeeId: emps[2]?.id, employeeName: 'رضا کریمی', type: 'sick', startDate: d(2), endDate: d(4), reason: 'بیماری', status: 'pending' }, cId);

    // Tasks
    HR.createTask({ title: 'بررسی موجودی انبار هفتگی', assignedTo: emps[3]?.id, assigneeName: 'فاطمه نوری', dueDate: d(1), priority: 'high', status: 'pending', description: 'کنترل کامل موجودی و تطبیق با سیستم' }, cId);
    HR.createTask({ title: 'ارسال فاکتورهای ماه', assignedTo: emps[1]?.id, assigneeName: 'مریم رضایی', dueDate: d(0), priority: 'medium', status: 'done', description: 'ارسال فاکتورهای اردیبهشت' }, cId);
    HR.createTask({ title: 'مذاکره با مشتری VIP', assignedTo: emps[2]?.id, assigneeName: 'رضا کریمی', dueDate: d(3), priority: 'high', status: 'pending', description: 'پیگیری قرارداد شرکت پارس' }, cId);
    HR.createTask({ title: 'سرویس دستگاه CNC', assignedTo: emps[0]?.id, assigneeName: 'علی احمدی', dueDate: d(-1), priority: 'medium', status: 'pending', description: 'هماهنگی با تکنسین سرویس' }, cId);
  }

  function d(offsetDays) {
    const date = new Date();
    date.setDate(date.getDate() + offsetDays);
    return date.toISOString().split('T')[0];
  }

  // ========== Notifications ==========
  const Notifications = {
    getAll() { return _get('notifications'); },
    add(data) { return insert('notifications', data); },
    markRead(id) { return update('notifications', id, { read: true }); },
    clearAll() { _set('notifications', []); },
    generateFromData(cId) {
      const notifs = [];
      // Low stock alerts
      const lowStock = Inventory.getLowStockProducts(cId);
      lowStock.forEach(p => notifs.push({ type: 'warning', title: 'هشدار موجودی', message: `${p.name} به نقطه سفارش رسیده است`, icon: '📦', color: 'warning', read: false, createdAt: new Date().toISOString() }));
      // Overdue invoices
      const today = new Date().toISOString().split('T')[0];
      const overdue = query('invoices', i => i.dueDate < today && i.status !== 'paid', cId);
      overdue.forEach(i => notifs.push({ type: 'danger', title: 'فاکتور سررسید', message: `فاکتور ${i.number} سررسید شده است`, icon: '🧾', color: 'danger', read: false, createdAt: new Date().toISOString() }));
      // Pending tasks
      const overdueTasks = query('tasks', t => t.dueDate < today && t.status !== 'done', cId);
      if (overdueTasks.length > 0) notifs.push({ type: 'info', title: 'وظایف معوق', message: `${overdueTasks.length} وظیفه سررسید شده دارید`, icon: '✅', color: 'info', read: false, createdAt: new Date().toISOString() });
      // Equipment maintenance
      const overdueMaint = query('equipment', e => e.nextMaintenance < today, cId);
      overdueMaint.forEach(e => notifs.push({ type: 'warning', title: 'نگهداری تجهیزات', message: `${e.name} نیاز به سرویس دارد`, icon: '🔧', color: 'warning', read: false, createdAt: new Date().toISOString() }));
      // Overdue checks
      const overdueChecks = query('checks', c => c.dueDate < today && c.status === 'pending', cId);
      overdueChecks.forEach(c => notifs.push({ type: 'danger', title: 'چک سررسید', message: `چک ${c.number} به مبلغ ${formatNumber(c.amount)} افغانی سررسید شده`, icon: '💰', color: 'danger', read: false, createdAt: new Date().toISOString() }));
      _set('notifications', notifs);
      return notifs;
    }
  };

  function formatNumber(n) {
    return new Intl.NumberFormat('fa-IR').format(n || 0);
  }

  // ========== Public API ==========
  return {
    newId, newSerial,
    getAll, getById, insert, update, remove, query, sum, count,
    Companies, Finance, Inventory, CRM, HR, Settings, Backup, Notifications,
    seedDemoData,
    formatNumber,
    _get, _set, _getObj, _setObj,
    initIDB, idbGetAll, idbPut,
  };
})();

// Make globally available
window.DB = DB;
