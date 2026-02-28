/**
 * ERP PRO — HR & Payroll Module
 * Employees, attendance, leaves, tasks, payroll, advances
 */

window.HRModule = (() => {
  'use strict';
  let activeSubTab = 'employees';
  let cId = null;
  const pub = {};

  function render(container, company) {
    cId = company.id;
    const s = DB.HR.getSummary(cId);

    container.innerHTML = `
      <div class="hr-page">
        <div class="page-header">
          <div class="page-header-inner">
            <div>
              <div class="page-title">منابع انسانی</div>
              <div class="page-subtitle">${s.totalEmployees} کارمند فعال · ${s.presentToday} حاضر امروز</div>
            </div>
          </div>
          <div class="sub-tabs" style="overflow-x:auto">
            ${['employees', 'attendance', 'piecework', 'payroll', 'tasks', 'leaves'].map(tab => `
              <button class="sub-tab ${tab === activeSubTab ? 'active' : ''}" data-tab="${tab}">
                ${{ employees: 'پرسنل', attendance: 'حضور', piecework: 'کارمزد', payroll: 'حقوق', tasks: 'وظایف', leaves: 'مرخصی' }[tab]}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Quick Stats -->
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:8px 16px">
          ${quickStat(s.totalEmployees, 'کارمند', 'var(--accent)')}
          ${quickStat(s.presentToday, 'حاضر امروز', 'var(--emerald)')}
          ${quickStat(s.pendingLeaves, 'مرخصی', 'var(--amber)')}
          ${quickStat(s.pendingTasks, 'وظیفه', 'var(--violet)')}
        </div>

        <div id="hr-tab-content"></div>
      </div>
    `;

    container.querySelectorAll('.sub-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSubTab = btn.dataset.tab;
        container.querySelectorAll('.sub-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderSubTab(document.getElementById('hr-tab-content'));
      });
    });

    renderSubTab(document.getElementById('hr-tab-content'));
  }

  function quickStat(value, label, color) {
    return `
      <div class="card" style="padding:10px;text-align:center">
        <div style="font-size:1.3rem;font-weight:800;color:${color}">${fmtN(value)}</div>
        <div style="font-size:0.65rem;color:var(--text-muted)">${label}</div>
      </div>
    `;
  }

  function renderSubTab(el) {
    if (!el) return;
    switch (activeSubTab) {
      case 'employees': renderEmployees(el); break;
      case 'attendance': renderAttendance(el); break;
      case 'piecework': renderPiecework(el); break;
      case 'payroll': renderPayroll(el); break;
      case 'tasks': renderTasks(el); break;
      case 'leaves': renderLeaves(el); break;
    }
  }

  // ---- Employees ----
  function renderEmployees(el) {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.HRModule.showEmployeeForm()">➕ کارمند جدید</button>
      </div>
      <div class="search-bar">
        <i class="icon-search"></i>
        <input type="text" id="emp-search" placeholder="جستجو..." oninput="window.HRModule.filterEmp(this.value)"/>
      </div>
      <div id="employee-list">
        ${employees.map(e => employeeCard(e)).join('') || emptyState('💼', 'کارمندی ثبت نشده', '')}
      </div>
    `;
  }

  function filterEmp(q) {
    const employees = DB.HR.getEmployees(cId);
    const filtered = q ? employees.filter(e => e.name?.includes(q) || e.role?.includes(q) || e.department?.includes(q)) : employees;
    const list = document.getElementById('employee-list');
    if (list) list.innerHTML = filtered.map(e => employeeCard(e)).join('') || emptyState('🔍', 'یافت نشد', '');
  }

  function employeeCard(emp) {
    const today = new Date().toISOString().split('T')[0];
    const todayAtt = DB.HR.getAttendanceForEmployee(emp.id, cId).find(a => a.date === today);
    return `
      <div class="employee-card" onclick="window.HRModule.showEmployeeDetail('${emp.id}')">
        <div class="employee-avatar" style="background:${emp.avatarColor || 'var(--accent)'}">
          ${emp.name.charAt(0)}
        </div>
        <div style="flex:1;min-width:0">
          <div style="font-size:0.9rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${emp.name}</div>
          <div style="font-size:0.72rem;color:var(--text-muted)">${emp.role} · ${emp.department}</div>
          <div style="display:flex;gap:6px;margin-top:4px;align-items:center">
            ${todayAtt && !todayAtt.clockOut ? '<span class="badge badge-success" style="font-size:0.6rem">● حاضر</span>' :
        todayAtt?.clockOut ? '<span class="badge badge-neutral" style="font-size:0.6rem">خروج زده</span>' :
          '<span class="badge badge-danger" style="font-size:0.6rem">○ غایب</span>'}
            <span style="font-size:0.7rem;color:var(--text-muted)">${emp.empCode}</span>
          </div>
        </div>
        <div style="text-align:left;flex-shrink:0">
          <div style="font-size:0.9rem;font-weight:700;color:var(--emerald)">${fmtM(emp.salary)}</div>
          <div style="font-size:0.65rem;color:var(--text-muted)">ماهانه</div>
        </div>
      </div>
    `;
  }

  function showEmployeeDetail(id) {
    const emp = DB.HR.getEmployee(id, cId);
    if (!emp) return;
    const today = new Date().toISOString().split('T')[0];
    const todayAtt = DB.HR.getAttendanceForEmployee(emp.id, cId).find(a => a.date === today);
    const tasks = DB.HR.getTasksForEmployee(emp.id, cId);
    const isPresent = todayAtt && !todayAtt.clockOut;
    showModal(emp.name, `
      <div style="display:flex;flex-direction:column;gap:10px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div class="card"><div style="font-size:0.65rem;color:var(--text-muted)">کد پرسنلی</div><div style="font-size:0.85rem;font-weight:700">${emp.empCode}</div></div>
          <div class="card"><div style="font-size:0.65rem;color:var(--text-muted)">دپارتمان</div><div style="font-size:0.85rem;font-weight:700">${emp.department}</div></div>
          <div class="card"><div style="font-size:0.65rem;color:var(--text-muted)">تلفن</div><div style="font-size:0.8rem">${emp.phone || '-'}</div></div>
          <div class="card"><div style="font-size:0.65rem;color:var(--text-muted)">تاریخ استخدام</div><div style="font-size:0.8rem">${emp.hireDate || '-'}</div></div>
        </div>
        <div class="card" style="background:var(--emerald-light);border-color:rgba(16,185,129,0.2)">
          <div style="font-size:0.65rem;color:var(--emerald)">حقوق پایه ماهانه</div>
          <div style="font-size:1.4rem;font-weight:800;color:var(--emerald);font-family:var(--font-en)">${fmtM(emp.salary)}</div>
        </div>
        <!-- Attendance for today -->
        <div style="display:flex;gap:8px">
          ${!todayAtt || !isPresent ? `
            <button class="btn-success flex-1" onclick="window.HRModule.clockIn('${emp.id}')">↑ ورود</button>
          ` : `
            <button class="btn-danger flex-1" onclick="window.HRModule.clockOut('${emp.id}')">↓ خروج</button>
          `}
          <button class="btn-secondary flex-1" onclick="window.HRModule.showAdvanceForm('${emp.id}','${emp.name}')">💵 مساعده</button>
        </div>
        ${todayAtt ? `
          <div class="card" style="font-size:0.8rem">
            <span>ورود: ${new Date(todayAtt.clockIn).toLocaleTimeString('fa-IR')}</span>
            ${todayAtt.clockOut ? ` · خروج: ${new Date(todayAtt.clockOut).toLocaleTimeString('fa-IR')} · ${todayAtt.totalHours} ساعت` : ''}
          </div>
        ` : ''}
        <!-- Tasks summary -->
        <div style="font-size:0.8rem;font-weight:700">وظایف (${tasks.filter(t => t.status === 'pending').length} در انتظار)</div>
        ${tasks.slice(0, 3).map(t => `
          <div style="display:flex;align-items:center;gap:8px;background:var(--bg-elevated);border-radius:8px;padding:8px;font-size:0.8rem">
            <div class="task-checkbox">${t.status === 'done' ? '✓' : '○'}</div>
            <span style="${t.status === 'done' ? 'opacity:0.5;text-decoration:line-through' : ''}">${t.title}</span>
          </div>
        `).join('')}
      </div>
    `, null);
  }

  function clockIn(empId) {
    DB.HR.clockIn(empId, cId);
    closeModal();
    App.showToast('ورود ثبت شد', 'success');
    App.refresh();
  }

  function clockOut(empId) {
    DB.HR.clockOut(empId, cId);
    closeModal();
    App.showToast('خروج ثبت شد', 'success');
    App.refresh();
  }

  function showAdvanceForm(empId, empName) {
    closeModal();
    showModal(`مساعده - ${empName}`, `
      <div class="form-group"><label>مبلغ مساعده (افغانی)</label><input type="number" id="adv-amount" class="form-input" placeholder="0"/></div>
      <div class="form-group"><label>تاریخ</label><input type="date" id="adv-date" class="form-input" value="${new Date().toISOString().split('T')[0]}"/></div>
      <div class="form-group"><label>توضیح</label><input type="text" id="adv-desc" class="form-input" placeholder="اختیاری"/></div>
    `, () => {
      const amount = parseFloat(document.getElementById('adv-amount').value);
      if (!amount || amount <= 0) { App.showToast('مبلغ را وارد کنید', 'error'); return false; }
      const now = new Date();
      DB.HR.createAdvance({
        employeeId: empId, employeeName: empName, amount,
        date: document.getElementById('adv-date').value,
        description: document.getElementById('adv-desc').value,
        month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
      }, cId);
      App.showToast('مساعده ثبت شد', 'success');
      return true;
    });
  }

  function showEmployeeForm() {
    const depts = ['مالی', 'تولید', 'فروش', 'لجستیک', 'IT', 'اداری', 'بازاریابی'];
    const colors = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#f97316'];
    showModal('کارمند جدید', `
      <div class="form-row">
        <div class="form-group"><label>نام کامل</label><input type="text" id="emp-name" class="form-input"/></div>
        <div class="form-group"><label>سمت</label><input type="text" id="emp-role" class="form-input" placeholder="مثلاً: حسابدار"/></div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>دپارتمان</label>
          <select id="emp-dept" class="form-select">
            ${depts.map(d => `<option>${d}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>حقوق پایه (افغانی)</label><input type="number" id="emp-salary" class="form-input" placeholder="0"/></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>تلفن</label><input type="tel" id="emp-phone" class="form-input" placeholder="07XXXXXXXX"/></div>
        <div class="form-group"><label>ایمیل</label><input type="email" id="emp-email" class="form-input"/></div>
      </div>
      <div class="form-group"><label>تاریخ استخدام</label><input type="date" id="emp-hire" class="form-input" value="${new Date().toISOString().split('T')[0]}"/></div>
    `, () => {
      const name = document.getElementById('emp-name').value.trim();
      const role = document.getElementById('emp-role').value.trim();
      const salary = parseFloat(document.getElementById('emp-salary').value);
      if (!name || !role || !salary) { App.showToast('اطلاعات ناقص است', 'error'); return false; }
      DB.HR.createEmployee({
        name, role,
        department: document.getElementById('emp-dept').value,
        salary,
        phone: document.getElementById('emp-phone').value,
        email: document.getElementById('emp-email').value,
        hireDate: document.getElementById('emp-hire').value,
        avatarColor: colors[Math.floor(Math.random() * colors.length)],
      }, cId);
      App.showToast('کارمند ثبت شد', 'success');
      return true;
    });
  }

  // ---- Attendance ----
  function renderAttendance(el) {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    const today = new Date().toISOString().split('T')[0];
    const attendance = DB.HR.getAttendance(cId).filter(a => a.date === today);
    const attMap = attendance.reduce((m, a) => { m[a.employeeId] = a; return m; }, {});
    const shifts = DB.getAll('shifts', cId);

    el.innerHTML = `
      <div class="attendance-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <div style="font-size:0.9rem;font-weight:700">حضور و غیاب امروز</div>
          <button class="btn-text" onclick="window.HRModule.showShiftManager()">⚙️ مدیریت شیفت‌ها</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px">
          <div style="text-align:center">
            <div style="font-size:1.2rem;font-weight:800;color:var(--emerald)">${attendance.filter(a => a.status === 'present').length}</div>
            <div style="font-size:0.65rem;color:var(--text-muted)">حاضر</div>
          </div>
          <div style="text-align:center">
            <div style="font-size:1.2rem;font-weight:800;color:var(--rose)">${employees.length - attendance.length}</div>
            <div style="font-size:0.65rem;color:var(--text-muted)">غایب</div>
          </div>
          <div style="text-align:center">
            <div style="font-size:1.2rem;font-weight:800;color:var(--amber)">${DB.HR.getLeaves(cId).filter(l => l.status === 'approved' && l.startDate <= today && l.endDate >= today).length}</div>
            <div style="font-size:0.65rem;color:var(--text-muted)">مرخصی</div>
          </div>
        </div>

        <!-- Active Shifts -->
        ${shifts.length > 0 ? `
          <div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap">
            ${shifts.map(s => `
              <span style="display:inline-flex;align-items:center;gap:4px;padding:3px 10px;background:${s.color || 'var(--accent)'}22;border:1px solid ${s.color || 'var(--accent)'}44;border-radius:20px;font-size:0.7rem;font-weight:600;color:${s.color || 'var(--accent)'}">
                🕐 ${s.name} (${s.startTime}–${s.endTime})
              </span>
            `).join('')}
          </div>
        ` : ''}

        ${employees.map(emp => {
      const att = attMap[emp.id];
      const isPresent = att && !att.clockOut;
      const isLeft = att && att.clockOut;
      const empShift = shifts.find(s => (emp.shiftId === s.id));
      return `
            <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--divider)">
              <div style="width:38px;height:38px;border-radius:50%;background:${emp.avatarColor || 'var(--accent)'};display:flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:0.9rem;flex-shrink:0">
                ${emp.name.charAt(0)}
              </div>
              <div style="flex:1">
                <div style="display:flex;align-items:center;gap:6px">
                  <span style="font-size:0.85rem;font-weight:600">${emp.name}</span>
                  ${empShift ? `<span style="font-size:0.6rem;padding:1px 6px;background:${empShift.color || 'var(--accent)'}22;color:${empShift.color || 'var(--accent)'};border-radius:10px;font-weight:600">${empShift.name}</span>` : ''}
                </div>
                <div style="font-size:0.72rem;color:var(--text-muted)">
                  ${att ? `ورود: ${new Date(att.clockIn).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}` : ''}
                  ${isLeft ? ` · خروج: ${new Date(att.clockOut).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}` : ''}
                </div>
              </div>
              <div style="display:flex;gap:6px">
                ${!att ? `<button class="btn-success btn-xs" onclick="window.HRModule.manualClockIn('${emp.id}')">↑ ورود</button>` : ''}
                ${isPresent ? `<button class="btn-danger btn-xs" onclick="window.HRModule.manualClockOut('${emp.id}')">↓ خروج</button>` : ''}
                ${isLeft ? `<span class="badge badge-neutral">${att.totalHours}h</span>` : ''}
                ${!att ? `<span class="badge badge-danger">غایب</span>` : ''}
              </div>
            </div>
          `;
    }).join('')}
      </div>

      <!-- Weekly Report -->
      <div class="section-header"><span class="section-title">گزارش هفتگی</span></div>
      ${renderWeeklyReport()}
    `;
  }

  function manualClockIn(empId) {
    DB.HR.clockIn(empId, cId);
    App.showToast('ورود ثبت شد', 'success');
    App.refresh();
  }

  function manualClockOut(empId) {
    DB.HR.clockOut(empId, cId);
    App.showToast('خروج ثبت شد', 'success');
    App.refresh();
  }

  function renderWeeklyReport() {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    return employees.map(emp => {
      const lastWeek = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        lastWeek.push(d.toISOString().split('T')[0]);
      }
      const att = DB.HR.getAttendanceForEmployee(emp.id, cId);
      const attMap = att.reduce((m, a) => { m[a.date] = a; return m; }, {});
      const totalHours = att.filter(a => lastWeek.includes(a.date)).reduce((s, a) => s + (a.totalHours || 0), 0);
      return `
        <div class="card" style="margin:0 16px 8px;padding:12px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <span style="font-size:0.85rem;font-weight:700">${emp.name}</span>
            <span style="font-size:0.8rem;font-weight:700;color:var(--accent)">${Math.round(totalHours * 10) / 10}h این هفته</span>
          </div>
          <div style="display:flex;gap:3px">
            ${lastWeek.map(day => {
        const a = attMap[day];
        const dayOfWeek = new Date(day).toLocaleDateString('fa-IR', { weekday: 'short' });
        const h = a?.totalHours || 0;
        return `
                <div style="flex:1;text-align:center">
                  <div style="height:30px;border-radius:4px;background:${a ? 'var(--accent)' : 'var(--bg-elevated)'};opacity:${a ? Math.max(0.3, h / 8) : 0.3};margin-bottom:2px" title="${h}h"></div>
                  <div style="font-size:0.55rem;color:var(--text-muted)">${dayOfWeek}</div>
                </div>
              `;
      }).join('')}
          </div>
        </div>
      `;
    }).join('');
  }

  // ---- Payroll ----
  function renderPayroll(el) {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();
    const payrolls = DB.HR.getPayrolls(cId).filter(p => p.month === `${year}-${String(month).padStart(2, '0')}`);

    el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.HRModule.generateAllPayrolls()">⚙ محاسبه حقوق ماه جاری</button>
      </div>
      <div class="section-header">
        <span class="section-title">فیش حقوقی ${now.toLocaleDateString('fa-IR', { year: 'numeric', month: 'long' })}</span>
        ${payrolls.length > 0 ? `<span class="badge badge-success">${payrolls.length} نفر</span>` : ''}
      </div>
      ${payrolls.length === 0 ? `
        <div class="empty-state">
          <div class="empty-state-icon">💰</div>
          <h3>فیش حقوقی صادر نشده</h3>
          <p>روی دکمه محاسبه حقوق کلیک کنید</p>
        </div>
      ` : payrolls.map(p => payslipCard(p)).join('')}
    `;
  }

  function payslipCard(p) {
    return `
      <div class="payslip-card" onclick="window.HRModule.showPayslipDetail('${p.id}')">
        <div class="payslip-header">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <div>
              <div style="font-size:0.9rem;font-weight:700">${p.employeeName}</div>
              <div style="font-size:0.72rem;opacity:0.75">${p.month}</div>
            </div>
            <div style="text-align:left">
              <div style="font-size:1.1rem;font-weight:800;font-family:var(--font-en)">${fmtM(p.netSalary)}</div>
              <div style="font-size:0.65rem;opacity:0.75">خالص قابل پرداخت</div>
            </div>
          </div>
        </div>
        <div class="payslip-row">
          <span style="color:var(--text-muted)">حقوق پایه</span>
          <span style="font-family:var(--font-en)">${fmtM(p.baseSalary)}</span>
        </div>
        <div class="payslip-row">
          <span style="color:var(--text-muted)">اضافه‌کاری (${Math.round(p.overtimeHours * 10) / 10}h)</span>
          <span style="color:var(--emerald);font-family:var(--font-en)">+${fmtM(p.overtimePay)}</span>
        </div>
        <div class="payslip-row">
          <span style="color:var(--text-muted)">کسر مساعده</span>
          <span style="color:var(--rose);font-family:var(--font-en)">-${fmtM(p.advanceDeduct)}</span>
        </div>
        <div class="payslip-row total">
          <span>خالص پرداختی</span>
          <span style="color:var(--accent);font-family:var(--font-en)">${fmtM(p.netSalary)}</span>
        </div>
      </div>
    `;
  }

  function showPayslipDetail(id) {
    const p = DB.HR.getPayrolls(cId).find(pr => pr.id === id);
    if (!p) return;
    showModal(`فیش حقوقی - ${p.employeeName}`, `
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:12px">
        <div class="card"><div style="font-size:0.65rem;color:var(--text-muted)">روزهای کاری</div><div style="font-size:1rem;font-weight:700">${p.workDays} روز</div></div>
        <div class="card"><div style="font-size:0.65rem;color:var(--text-muted)">ساعت کار</div><div style="font-size:1rem;font-weight:700">${Math.round(p.totalHours * 10) / 10} ساعت</div></div>
      </div>
      ${payslipCard(p)}
      <button class="btn-primary full-width" style="margin-top:12px" onclick="window.HRModule.payPayroll('${p.id}')">✓ تایید و پرداخت</button>
    `, null);
  }

  function payPayroll(id) {
    DB.update('payrolls', id, { status: 'paid' }, cId);
    closeModal();
    App.showToast('حقوق پرداخت شد', 'success');
    App.refresh();
  }

  function generateAllPayrolls() {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    const now = new Date();
    let count = 0;
    employees.forEach(e => {
      const result = DB.HR.generatePayroll(e.id, now.getMonth() + 1, now.getFullYear(), cId);
      if (result) count++;
    });
    App.showToast(`حقوق ${count} نفر محاسبه شد`, 'success');
    App.refresh();
  }

  // ---- Tasks ----
  function renderTasks(el) {
    const tasks = DB.HR.getTasks(cId).reverse();
    el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.HRModule.showTaskForm()">➕ وظیفه جدید</button>
      </div>
      <div class="filter-chips">
        <button class="chip active" data-status="">همه</button>
        <button class="chip" data-status="pending">در انتظار</button>
        <button class="chip" data-status="done">انجام‌شده</button>
      </div>
      <div id="task-list" class="task-board">
        ${tasks.map(t => taskItem(t)).join('') || emptyState('✅', 'وظیفه‌ای وجود ندارد', '')}
      </div>
    `;

    el.querySelectorAll('.chip[data-status]').forEach(chip => {
      chip.addEventListener('click', () => {
        el.querySelectorAll('.chip[data-status]').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        const status = chip.dataset.status;
        const filtered = status ? tasks.filter(t => t.status === status) : tasks;
        document.getElementById('task-list').innerHTML = filtered.map(t => taskItem(t)).join('') || emptyState('✅', 'یافت نشد', '');
      });
    });
  }

  function taskItem(task) {
    const priorityColors = { high: 'var(--rose)', medium: 'var(--amber)', low: 'var(--emerald)' };
    const priorityLabels = { high: 'فوری', medium: 'متوسط', low: 'عادی' };
    const isDone = task.status === 'done';
    return `
      <div class="task-item ${isDone ? 'completed' : ''}" onclick="window.HRModule.toggleTask('${task.id}')">
        <div class="task-checkbox" style="${isDone ? 'background:var(--emerald);border-color:var(--emerald);color:white' : ''}">${isDone ? '✓' : ''}</div>
        <div class="task-priority" style="background:${priorityColors[task.priority] || 'var(--text-muted)'}"></div>
        <div style="flex:1;min-width:0">
          <div style="font-size:0.85rem;font-weight:600;${isDone ? 'text-decoration:line-through;opacity:0.6' : ''}">${task.title}</div>
          <div style="font-size:0.72rem;color:var(--text-muted)">${task.assigneeName || ''} · ${task.dueDate || ''}</div>
        </div>
        <span class="badge" style="background:${priorityColors[task.priority]}22;color:${priorityColors[task.priority]};font-size:0.6rem">${priorityLabels[task.priority] || ''}</span>
      </div>
    `;
  }

  function toggleTask(id) {
    DB.HR.toggleTask(id, cId);
    App.refresh();
  }

  function showTaskForm() {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    showModal('وظیفه جدید', `
      <div class="form-group"><label>عنوان وظیفه</label><input type="text" id="task-title" class="form-input"/></div>
      <div class="form-row">
        <div class="form-group">
          <label>مسئول</label>
          <select id="task-assignee" class="form-select">
            <option value="">بدون مسئول</option>
            ${employees.map(e => `<option value="${e.id}" data-name="${e.name}">${e.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>اولویت</label>
          <select id="task-priority" class="form-select">
            <option value="high">فوری</option>
            <option value="medium" selected>متوسط</option>
            <option value="low">عادی</option>
          </select>
        </div>
      </div>
      <div class="form-group"><label>سررسید</label><input type="date" id="task-due" class="form-input"/></div>
      <div class="form-group"><label>توضیح</label><textarea id="task-desc" class="form-textarea" placeholder="جزئیات وظیفه..."></textarea></div>
    `, () => {
      const title = document.getElementById('task-title').value.trim();
      if (!title) { App.showToast('عنوان را وارد کنید', 'error'); return false; }
      const assigneeEl = document.getElementById('task-assignee');
      DB.HR.createTask({
        title,
        assignedTo: assigneeEl.value,
        assigneeName: assigneeEl.options[assigneeEl.selectedIndex]?.dataset.name,
        priority: document.getElementById('task-priority').value,
        dueDate: document.getElementById('task-due').value,
        description: document.getElementById('task-desc').value,
      }, cId);
      App.showToast('وظیفه ثبت شد', 'success');
      return true;
    });
  }

  // ---- Leaves ----
  function renderLeaves(el) {
    const leaves = DB.HR.getLeaves(cId).reverse();
    el.innerHTML = `
      <div style="padding:8px 16px">
        <button class="btn-primary full-width" onclick="window.HRModule.showLeaveForm()">➕ درخواست مرخصی</button>
      </div>
      <div class="section-header"><span class="section-title">درخواست‌های مرخصی</span></div>
      ${leaves.map(leave => {
      const statusColors = { pending: 'badge-warning', approved: 'badge-success', rejected: 'badge-danger' };
      const statusLabels = { pending: 'در انتظار', approved: 'تایید', rejected: 'رد شده' };
      const typeLabels = { sick: 'استعلاجی', annual: 'سالانه', personal: 'شخصی', emergency: 'اضطراری' };
      return `
          <div class="leave-request">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px">
              <div>
                <div style="font-size:0.85rem;font-weight:700">${leave.employeeName}</div>
                <div style="font-size:0.72rem;color:var(--text-muted)">${typeLabels[leave.type] || leave.type} · ${leave.startDate} تا ${leave.endDate}</div>
              </div>
              <span class="badge ${statusColors[leave.status] || 'badge-neutral'}">${statusLabels[leave.status] || leave.status}</span>
            </div>
            ${leave.reason ? `<div style="font-size:0.8rem;color:var(--text-secondary)">${leave.reason}</div>` : ''}
            ${leave.status === 'pending' ? `
              <div style="display:flex;gap:8px;margin-top:10px">
                <button class="btn-success flex-1 btn-sm" onclick="window.HRModule.respondLeave('${leave.id}','approved')">✓ تایید</button>
                <button class="btn-danger flex-1 btn-sm" onclick="window.HRModule.respondLeave('${leave.id}','rejected')">✕ رد</button>
              </div>
            ` : ''}
          </div>
        `;
    }).join('') || emptyState('🏖', 'درخواست مرخصی‌ای وجود ندارد', '')}
    `;
  }

  function respondLeave(id, status) {
    DB.HR.updateLeave(id, { status }, cId);
    App.showToast(status === 'approved' ? 'مرخصی تایید شد' : 'مرخصی رد شد', status === 'approved' ? 'success' : 'error');
    App.refresh();
  }

  function showLeaveForm() {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    showModal('درخواست مرخصی', `
      <div class="form-group">
        <label>کارمند</label>
        <select id="lv-emp" class="form-select">
          ${employees.map(e => `<option value="${e.id}" data-name="${e.name}">${e.name}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>نوع مرخصی</label>
        <select id="lv-type" class="form-select">
          <option value="annual">سالانه</option>
          <option value="sick">استعلاجی</option>
          <option value="personal">شخصی</option>
          <option value="emergency">اضطراری</option>
        </select>
      </div>
      <div class="form-row">
        <div class="form-group"><label>از تاریخ</label><input type="date" id="lv-start" class="form-input"/></div>
        <div class="form-group"><label>تا تاریخ</label><input type="date" id="lv-end" class="form-input"/></div>
      </div>
      <div class="form-group"><label>دلیل</label><textarea id="lv-reason" class="form-textarea" placeholder="توضیح..."></textarea></div>
    `, () => {
      const empEl = document.getElementById('lv-emp');
      const startDate = document.getElementById('lv-start').value;
      const endDate = document.getElementById('lv-end').value;
      if (!startDate || !endDate) { App.showToast('تاریخ را وارد کنید', 'error'); return false; }
      DB.HR.createLeave({
        employeeId: empEl.value,
        employeeName: empEl.options[empEl.selectedIndex]?.dataset.name,
        type: document.getElementById('lv-type').value,
        startDate, endDate,
        reason: document.getElementById('lv-reason').value,
      }, cId);
      App.showToast('درخواست مرخصی ثبت شد', 'success');
      return true;
    });
  }

  // ---- Shift Management ----
  function showShiftManager() {
    const shifts = DB.getAll('shifts', cId);
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');

    let html = `
      <div style="margin-bottom:16px">
        <div style="font-size:0.85rem;font-weight:700;margin-bottom:8px">شیفت‌های تعریف‌شده</div>
        ${shifts.length === 0 ? '<div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:12px">هنوز شیفتی تعریف نشده</div>' : ''}
        ${shifts.map(s => `
          <div style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--bg-elevated);border-radius:10px;margin-bottom:6px">
            <div style="width:12px;height:12px;border-radius:50%;background:${s.color}"></div>
            <div style="flex:1">
              <div style="font-size:0.85rem;font-weight:600">${s.name}</div>
              <div style="font-size:0.72rem;color:var(--text-muted)">${s.startTime} — ${s.endTime}</div>
            </div>
            <button class="btn-text" style="font-size:0.7rem;color:var(--rose)" onclick="window.HRModule.deleteShift('${s.id}')">حذف</button>
          </div>
        `).join('')}
      </div>
      <div style="font-size:0.85rem;font-weight:700;margin:16px 0 8px">شیفت جدید</div>
      <div class="form-group"><label>نام شیفت</label><input type="text" id="shift-name" class="form-input" placeholder="مثال: شیفت صبح"/></div>
      <div class="form-row">
        <div class="form-group"><label>ساعت شروع</label><input type="time" id="shift-start" class="form-input" value="08:00"/></div>
        <div class="form-group"><label>ساعت پایان</label><input type="time" id="shift-end" class="form-input" value="16:00"/></div>
      </div>
      <div class="form-group">
        <label>رنگ</label>
        <div style="display:flex;gap:8px;margin-top:4px">
          ${['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#f97316', '#ec4899'].map((c, i) =>
      `<label style="width:32px;height:32px;border-radius:50%;background:${c};cursor:pointer;display:flex;align-items:center;justify-content:center;border:2px solid ${i === 0 ? 'white' : 'transparent'}">
              <input type="radio" name="shift-color" value="${c}" ${i === 0 ? 'checked' : ''} style="display:none" onclick="this.parentElement.parentElement.querySelectorAll('label').forEach(l=>l.style.borderColor='transparent');this.parentElement.style.borderColor='white'"/>
            </label>`
    ).join('')}
        </div>
      </div>
      <div style="font-size:0.85rem;font-weight:700;margin:16px 0 8px">تخصیص شیفت</div>
      ${employees.map(emp => {
      const currentShift = emp.shiftId || '';
      return `
          <div style="display:flex;align-items:center;gap:8px;padding:6px 0">
            <span style="font-size:0.8rem;flex:1">${emp.name}</span>
            <select class="form-select" style="max-width:140px;padding:4px 8px;font-size:0.75rem" data-emp-id="${emp.id}">
              <option value="">بدون شیفت</option>
              ${shifts.map(s => `<option value="${s.id}" ${currentShift === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
            </select>
          </div>
        `;
    }).join('')}
    `;

    showModal('⚙️ مدیریت شیفت‌ها', html, () => {
      // Save new shift if name provided
      const name = document.getElementById('shift-name').value.trim();
      if (name) {
        const color = document.querySelector('input[name="shift-color"]:checked')?.value || '#6366f1';
        DB.insert('shifts', {
          name,
          startTime: document.getElementById('shift-start').value,
          endTime: document.getElementById('shift-end').value,
          color,
        }, cId);
      }
      // Save shift assignments
      document.querySelectorAll('[data-emp-id]').forEach(sel => {
        const empId = sel.dataset.empId;
        DB.HR.updateEmployee(empId, { shiftId: sel.value || null }, cId);
      });
      App.showToast('شیفت‌ها ذخیره شدند', 'success');
      return true;
    });
  }

  function deleteShift(shiftId) {
    const data = DB.getAll('shifts', cId).filter(s => s.id !== shiftId);
    DB._set('shifts', data, cId);
    // Unassign from employees
    DB.HR.getEmployees(cId).forEach(emp => {
      if (emp.shiftId === shiftId) DB.HR.updateEmployee(emp.id, { shiftId: null }, cId);
    });
    closeModal();
    App.showToast('شیفت حذف شد', 'success');
    showShiftManager();
  }

  // ---- Daily Report ----
  function showDailyReport(empId) {
    const emp = DB.HR.getEmployee(empId, cId);
    if (!emp) return;
    showModal(`📝 گزارش کار — ${emp.name}`, `
      <div class="form-group"><label>تاریخ</label><input type="date" id="dr-date" class="form-input" value="${new Date().toISOString().split('T')[0]}"/></div>
      <div class="form-group"><label>شرح کار انجام‌شده</label><textarea id="dr-desc" class="form-textarea" rows="4" placeholder="شرح فعالیت‌های امروز..."></textarea></div>
      <div class="form-row">
        <div class="form-group"><label>ساعات کار</label><input type="number" id="dr-hours" class="form-input" placeholder="8" step="0.5"/></div>
        <div class="form-group"><label>درصد پیشرفت</label><input type="number" id="dr-progress" class="form-input" placeholder="75" min="0" max="100"/></div>
      </div>
    `, () => {
      const desc = document.getElementById('dr-desc').value.trim();
      if (!desc) { App.showToast('شرح کار را وارد کنید', 'error'); return false; }
      DB.HR.createDailyReport({
        employeeId: empId,
        employeeName: emp.name,
        date: document.getElementById('dr-date').value,
        description: desc,
        hours: parseFloat(document.getElementById('dr-hours').value) || 0,
        progress: parseInt(document.getElementById('dr-progress').value) || 0,
      }, cId);
      App.showToast('گزارش ثبت شد', 'success');
      return true;
    });
  }

  // Helpers
  // ============================================================
  // ---- PIECEWORK & SHIFT WORK SYSTEM (کار تعدادی و شیفتی) ----
  // ============================================================
  let pwSubView = 'overview'; // overview | shiftWork | pieceWork | rankings

  function renderPiecework(el) {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    const shiftLogs = DB.getAll('shift_work_logs', cId);
    const pieceLogs = DB.getAll('piece_work_logs', cId);
    const pieceRates = DB.getAll('piece_rates', cId);
    const shifts = DB.getAll('shifts', cId);
    const today = new Date().toISOString().split('T')[0];
    const thisMonth = today.substring(0, 7);

    // Calculate totals
    const monthShiftLogs = shiftLogs.filter(l => l.date?.startsWith(thisMonth));
    const monthPieceLogs = pieceLogs.filter(l => l.date?.startsWith(thisMonth));
    const totalShiftEarnings = monthShiftLogs.reduce((s, l) => s + (l.totalPay || 0), 0);
    const totalPieceEarnings = monthPieceLogs.reduce((s, l) => s + (l.totalPay || 0), 0);
    const totalPieces = monthPieceLogs.reduce((s, l) => s + (l.quantity || 0), 0);
    const totalShifts = monthShiftLogs.length;

    el.innerHTML = `
      <!-- Quick Stat Cards -->
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;padding:8px 16px">
        <div class="card" style="padding:12px;position:relative;overflow:hidden">
          <div style="font-size:0.65rem;color:var(--text-muted)">درآمد شیفتی ماه</div>
          <div style="font-size:1.1rem;font-weight:800;color:var(--accent);margin-top:4px">${fmtM(totalShiftEarnings)}</div>
          <div style="font-size:0.65rem;color:var(--emerald);margin-top:2px">📋 ${fmtN(totalShifts)} شیفت</div>
          <div style="position:absolute;top:-10px;left:-10px;width:50px;height:50px;border-radius:50%;background:var(--accent);opacity:0.06"></div>
        </div>
        <div class="card" style="padding:12px;position:relative;overflow:hidden">
          <div style="font-size:0.65rem;color:var(--text-muted)">درآمد تعدادی ماه</div>
          <div style="font-size:1.1rem;font-weight:800;color:var(--emerald);margin-top:4px">${fmtM(totalPieceEarnings)}</div>
          <div style="font-size:0.65rem;color:var(--violet);margin-top:2px">🔧 ${fmtN(totalPieces)} قطعه</div>
          <div style="position:absolute;top:-10px;left:-10px;width:50px;height:50px;border-radius:50%;background:var(--emerald);opacity:0.06"></div>
        </div>
      </div>

      <!-- Sub Navigation -->
      <div style="display:flex;gap:6px;padding:8px 16px;overflow-x:auto">
        ${[{ k: 'overview', l: '📊 خلاصه', c: 'var(--accent)' }, { k: 'shiftWork', l: '🕐 کار شیفتی', c: 'var(--violet)' }, { k: 'pieceWork', l: '🔧 کار تعدادی', c: 'var(--emerald)' }, { k: 'rankings', l: '🏆 رتبه‌بندی', c: 'var(--amber)' }].map(v => `
          <button class="chip ${pwSubView === v.k ? 'active' : ''}" onclick="window.HRModule.setPwView('${v.k}')" style="white-space:nowrap;${pwSubView === v.k ? 'background:' + v.c + '22;color:' + v.c + ';border-color:' + v.c + '44' : ''}"> ${v.l}</button>
        `).join('')}
      </div>

      <div id="pw-content"></div>
    `;

    renderPwContent();
  }

  function setPwView(view) {
    pwSubView = view;
    renderPwContent();
    document.querySelectorAll('#pw-content').forEach(el => el.parentElement.querySelectorAll('.chip').forEach((c, i) => {
      c.classList.toggle('active', [{ k: 'overview' }, { k: 'shiftWork' }, { k: 'pieceWork' }, { k: 'rankings' }][i]?.k === view);
    }));
  }

  function renderPwContent() {
    const el = document.getElementById('pw-content');
    if (!el) return;
    switch (pwSubView) {
      case 'overview': renderPwOverview(el); break;
      case 'shiftWork': renderShiftWork(el); break;
      case 'pieceWork': renderPieceWork(el); break;
      case 'rankings': renderRankings(el); break;
    }
  }

  // ---- Overview ----
  function renderPwOverview(el) {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    const shiftLogs = DB.getAll('shift_work_logs', cId);
    const pieceLogs = DB.getAll('piece_work_logs', cId);
    const thisMonth = new Date().toISOString().split('T')[0].substring(0, 7);

    // Per-employee earnings this month
    const empEarnings = employees.map(emp => {
      const shiftE = shiftLogs.filter(l => l.employeeId === emp.id && l.date?.startsWith(thisMonth)).reduce((s, l) => s + (l.totalPay || 0), 0);
      const pieceE = pieceLogs.filter(l => l.employeeId === emp.id && l.date?.startsWith(thisMonth)).reduce((s, l) => s + (l.totalPay || 0), 0);
      const pieces = pieceLogs.filter(l => l.employeeId === emp.id && l.date?.startsWith(thisMonth)).reduce((s, l) => s + (l.quantity || 0), 0);
      const shiftCount = shiftLogs.filter(l => l.employeeId === emp.id && l.date?.startsWith(thisMonth)).length;
      return { ...emp, shiftE, pieceE, total: shiftE + pieceE, pieces, shiftCount };
    }).sort((a, b) => b.total - a.total);

    el.innerHTML = `
      <div class="section-header" style="display:flex;justify-content:space-between;align-items:center">
        <span class="section-title">درآمد کارمندان — این ماه</span>
      </div>
      ${empEarnings.length === 0 ? emptyState('👷', 'کارمندی یافت نشد', '') : ''}
      ${empEarnings.map((emp, idx) => `
        <div class="card" style="margin:0 16px 8px;padding:14px">
          <div style="display:flex;align-items:center;gap:12px">
            <div style="position:relative">
              <div style="width:42px;height:42px;border-radius:50%;background:${emp.avatarColor || 'var(--accent)'};display:flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:1rem">${emp.name.charAt(0)}</div>
              ${idx < 3 ? `<div style="position:absolute;top:-4px;right:-4px;width:18px;height:18px;border-radius:50%;background:${['var(--amber)', '#94a3b8', '#cd7f32'][idx]};display:flex;align-items:center;justify-content:center;font-size:0.55rem;color:white;font-weight:800">${idx + 1}</div>` : ''}
            </div>
            <div style="flex:1">
              <div style="font-size:0.85rem;font-weight:700">${emp.name}</div>
              <div style="font-size:0.7rem;color:var(--text-muted)">${emp.role} · ${emp.shiftCount} شیفت · ${fmtN(emp.pieces)} قطعه</div>
            </div>
            <div style="text-align:left">
              <div style="font-size:1rem;font-weight:800;color:var(--accent)">${fmtM(emp.total)}</div>
              <div style="display:flex;gap:8px;font-size:0.6rem;color:var(--text-muted);justify-content:flex-end;margin-top:2px">
                ${emp.shiftE > 0 ? `<span>شیفتی: ${fmtM(emp.shiftE)}</span>` : ''}
                ${emp.pieceE > 0 ? `<span>تعدادی: ${fmtM(emp.pieceE)}</span>` : ''}
              </div>
            </div>
          </div>
          ${emp.total > 0 ? `
            <div style="display:flex;gap:2px;margin-top:10px;height:6px;border-radius:4px;overflow:hidden;background:var(--bg-elevated)">
              <div style="width:${emp.total > 0 ? Math.round(emp.shiftE / emp.total * 100) : 50}%;background:var(--accent);border-radius:4px;transition:width 0.5s"></div>
              <div style="width:${emp.total > 0 ? Math.round(emp.pieceE / emp.total * 100) : 50}%;background:var(--emerald);border-radius:4px;transition:width 0.5s"></div>
            </div>
            <div style="display:flex;justify-content:space-between;margin-top:4px">
              <div style="display:flex;align-items:center;gap:4px;font-size:0.6rem;color:var(--text-muted)"><div style="width:8px;height:8px;border-radius:2px;background:var(--accent)"></div>شیفتی</div>
              <div style="display:flex;align-items:center;gap:4px;font-size:0.6rem;color:var(--text-muted)"><div style="width:8px;height:8px;border-radius:2px;background:var(--emerald)"></div>تعدادی</div>
            </div>
          ` : ''}
        </div>
      `).join('')}
    `;
  }

  // ---- Shift Work (کار شیفتی) ----
  function renderShiftWork(el) {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    const shifts = DB.getAll('shifts', cId);
    const logs = DB.getAll('shift_work_logs', cId).sort((a, b) => b.date?.localeCompare(a.date));
    const recentLogs = logs.slice(0, 20);

    el.innerHTML = `
      <div style="padding:0 16px 8px">
        <button class="btn-primary full-width" onclick="window.HRModule.showShiftWorkForm()">
          🕐 ثبت کار شیفتی جدید
        </button>
      </div>

      ${shifts.length === 0 ? `
        <div class="alert-banner" style="margin:0 16px 12px">
          ⚠️ ابتدا از بخش «حضور و غیاب» شیفت‌ها را تعریف کنید
        </div>
      ` : ''}

      <div class="section-header"><span class="section-title">سوابق اخیر</span></div>
      ${recentLogs.length === 0 ? emptyState('🕐', 'هنوز ثبتی نشده', 'اولین کار شیفتی را ثبت کنید') : ''}
      ${recentLogs.map(log => {
      const emp = employees.find(e => e.id === log.employeeId);
      const shift = shifts.find(s => s.id === log.shiftId);
      return `
          <div class="card" style="margin:0 16px 6px;padding:12px">
            <div style="display:flex;align-items:center;gap:10px">
              <div style="width:36px;height:36px;border-radius:50%;background:${emp?.avatarColor || 'var(--accent)'};display:flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:0.85rem">${emp?.name?.charAt(0) || '?'}</div>
              <div style="flex:1">
                <div style="font-size:0.85rem;font-weight:600">${emp?.name || 'نامشخص'}</div>
                <div style="display:flex;align-items:center;gap:6px;font-size:0.7rem;color:var(--text-muted)">
                  <span>📅 ${log.date}</span>
                  ${shift ? `<span style="padding:1px 6px;background:${shift.color || 'var(--accent)'}22;color:${shift.color || 'var(--accent)'};border-radius:8px;font-size:0.6rem;font-weight:600">${shift.name}</span>` : ''}
                  ${log.overtimeHours > 0 ? `<span style="color:var(--amber)">+${log.overtimeHours}h اضافه‌کاری</span>` : ''}
                </div>
              </div>
              <div style="text-align:left">
                <div style="font-size:0.95rem;font-weight:800;color:var(--accent)">${fmtM(log.totalPay)}</div>
              </div>
            </div>
          </div>
        `;
    }).join('')}
    `;
  }

  function showShiftWorkForm() {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    const shifts = DB.getAll('shifts', cId);
    if (shifts.length === 0) {
      App.showToast('ابتدا شیفت‌ها را تعریف کنید', 'warning');
      return;
    }

    showModal('🕐 ثبت کار شیفتی', `
      <div class="form-group">
        <label>کارمند</label>
        <select id="sw-emp" class="form-select">
          ${employees.map(e => `<option value="${e.id}">${e.name} — ${e.role}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>شیفت</label>
        <select id="sw-shift" class="form-select" onchange="window.HRModule.updateShiftPay()">
          ${shifts.map(s => `<option value="${s.id}" data-rate="${s.payRate || 0}">${s.name} (${s.startTime}–${s.endTime})</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>تاریخ</label>
        <input type="date" id="sw-date" class="form-input" value="${new Date().toISOString().split('T')[0]}"/>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>دستمزد شیفت (؋)</label>
          <input type="number" id="sw-pay" class="form-input" placeholder="500000" value="${shifts[0]?.payRate || 500000}"/>
        </div>
        <div class="form-group">
          <label>اضافه‌کاری (ساعت)</label>
          <input type="number" id="sw-ot" class="form-input" placeholder="0" value="0" step="0.5" oninput="window.HRModule.updateShiftPay()"/>
        </div>
      </div>
      <div class="form-group">
        <label>نرخ اضافه‌کاری (هر ساعت ؋)</label>
        <input type="number" id="sw-ot-rate" class="form-input" placeholder="80000" value="80000" oninput="window.HRModule.updateShiftPay()"/>
      </div>
      <div class="form-group">
        <label>توضیحات</label>
        <input type="text" id="sw-note" class="form-input" placeholder="اختیاری"/>
      </div>
      <div style="background:var(--bg-elevated);border-radius:12px;padding:16px;text-align:center;margin-top:8px">
        <div style="font-size:0.7rem;color:var(--text-muted)">جمع پرداختی</div>
        <div id="sw-total-display" style="font-size:1.5rem;font-weight:800;color:var(--accent);margin-top:4px">${fmtM(shifts[0]?.payRate || 500000)}</div>
      </div>
    `, () => {
      const empId = document.getElementById('sw-emp').value;
      const shiftId = document.getElementById('sw-shift').value;
      const basePay = parseFloat(document.getElementById('sw-pay').value) || 0;
      const otHours = parseFloat(document.getElementById('sw-ot').value) || 0;
      const otRate = parseFloat(document.getElementById('sw-ot-rate').value) || 0;
      const totalPay = basePay + (otHours * otRate);
      DB.insert('shift_work_logs', {
        employeeId: empId,
        shiftId,
        date: document.getElementById('sw-date').value,
        basePay, overtimeHours: otHours, overtimeRate: otRate,
        totalPay,
        note: document.getElementById('sw-note').value,
      }, cId);
      App.showToast('کار شیفتی ثبت شد ✅', 'success');
      return true;
    });
  }

  function updateShiftPay() {
    const base = parseFloat(document.getElementById('sw-pay')?.value) || 0;
    const ot = parseFloat(document.getElementById('sw-ot')?.value) || 0;
    const otRate = parseFloat(document.getElementById('sw-ot-rate')?.value) || 0;
    const total = base + (ot * otRate);
    const display = document.getElementById('sw-total-display');
    if (display) display.textContent = fmtM(total);
  }

  // ---- Piece Work (کار تعدادی / قطعه‌کاری) ----
  function renderPieceWork(el) {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    const rates = DB.getAll('piece_rates', cId);
    const logs = DB.getAll('piece_work_logs', cId).sort((a, b) => b.date?.localeCompare(a.date));
    const recentLogs = logs.slice(0, 20);

    el.innerHTML = `
      <div style="padding:0 16px 8px;display:flex;gap:8px">
        <button class="btn-primary" style="flex:1" onclick="window.HRModule.showPieceWorkForm()">
          🔧 ثبت کار تعدادی
        </button>
        <button class="btn-secondary" style="flex:0 0 auto;padding:11px 16px" onclick="window.HRModule.showPieceRateForm()">
          ⚙️ نرخ‌ها
        </button>
      </div>

      ${rates.length === 0 ? `
        <div class="alert-banner" style="margin:0 16px 12px">
          ⚡ ابتدا نوع کار و نرخ هر واحد را تعریف کنید
        </div>
      ` : `
        <div style="padding:0 16px 8px;display:flex;gap:6px;overflow-x:auto">
          ${rates.map(r => `
            <div style="flex-shrink:0;padding:8px 14px;background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:12px;min-width:120px">
              <div style="font-size:0.75rem;font-weight:700;color:var(--text-primary)">${r.name}</div>
              <div style="font-size:1rem;font-weight:800;color:var(--emerald);margin-top:2px">${fmtM(r.pricePerUnit)}</div>
              <div style="font-size:0.6rem;color:var(--text-muted)">${r.unit || 'عدد'} · هر واحد</div>
            </div>
          `).join('')}
        </div>
      `}

      <div class="section-header"><span class="section-title">سوابق اخیر</span></div>
      ${recentLogs.length === 0 ? emptyState('🔧', 'هنوز ثبتی نشده', 'اولین کار تعدادی را ثبت کنید') : ''}
      ${recentLogs.map(log => {
      const emp = employees.find(e => e.id === log.employeeId);
      const rate = rates.find(r => r.id === log.rateId);
      const qualityColor = (log.qualityPercent || 100) >= 95 ? 'var(--emerald)' : (log.qualityPercent || 100) >= 80 ? 'var(--amber)' : 'var(--rose)';
      return `
          <div class="card" style="margin:0 16px 6px;padding:12px">
            <div style="display:flex;align-items:center;gap:10px">
              <div style="width:36px;height:36px;border-radius:50%;background:${emp?.avatarColor || 'var(--accent)'};display:flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:0.85rem">${emp?.name?.charAt(0) || '?'}</div>
              <div style="flex:1">
                <div style="font-size:0.85rem;font-weight:600">${emp?.name || 'نامشخص'}</div>
                <div style="font-size:0.7rem;color:var(--text-muted)">
                  📅 ${log.date} · ${rate?.name || 'نامشخص'}
                </div>
              </div>
              <div style="text-align:left">
                <div style="font-size:0.95rem;font-weight:800;color:var(--emerald)">${fmtM(log.totalPay)}</div>
                <div style="font-size:0.65rem;color:var(--text-muted)">${fmtN(log.quantity)} × ${fmtM(log.pricePerUnit)}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;margin-top:8px">
              <div style="flex:1;height:4px;background:var(--bg-elevated);border-radius:4px;overflow:hidden">
                <div style="width:${log.qualityPercent || 100}%;height:100%;background:${qualityColor};border-radius:4px;transition:width 0.5s"></div>
              </div>
              <span style="font-size:0.65rem;font-weight:700;color:${qualityColor}">${log.qualityPercent || 100}% کیفیت</span>
            </div>
          </div>
        `;
    }).join('')}
    `;
  }

  function showPieceWorkForm() {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    const rates = DB.getAll('piece_rates', cId);
    if (rates.length === 0) {
      App.showToast('ابتدا نرخ‌ها را تعریف کنید', 'warning');
      showPieceRateForm();
      return;
    }

    showModal('🔧 ثبت کار تعدادی', `
      <div class="form-group">
        <label>کارمند</label>
        <select id="pw-emp" class="form-select">
          ${employees.map(e => `<option value="${e.id}">${e.name} — ${e.role}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>نوع کار</label>
        <select id="pw-rate" class="form-select" onchange="window.HRModule.updatePieceTotal()">
          ${rates.map(r => `<option value="${r.id}" data-price="${r.pricePerUnit}" data-unit="${r.unit || 'عدد'}">${r.name} — ${fmtM(r.pricePerUnit)} / ${r.unit || 'عدد'}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>تاریخ</label>
        <input type="date" id="pw-date" class="form-input" value="${new Date().toISOString().split('T')[0]}"/>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>تعداد انجام‌شده</label>
          <input type="number" id="pw-qty" class="form-input" placeholder="مثال: 150" value="" oninput="window.HRModule.updatePieceTotal()"/>
        </div>
        <div class="form-group">
          <label>کیفیت (%)</label>
          <input type="number" id="pw-quality" class="form-input" min="0" max="100" value="100" oninput="window.HRModule.updatePieceTotal()"/>
        </div>
      </div>
      <div class="form-group">
        <label>نرخ واحد (؋)</label>
        <input type="number" id="pw-price" class="form-input" value="${rates[0]?.pricePerUnit || 0}" oninput="window.HRModule.updatePieceTotal()"/>
      </div>
      <div class="form-group">
        <label>توضیحات</label>
        <input type="text" id="pw-note" class="form-input" placeholder="اختیاری"/>
      </div>

      <!-- Live Calculator -->
      <div style="background:linear-gradient(135deg,#0f172a,#1a1040);border:1px solid var(--border);border-radius:16px;padding:20px;text-align:center;margin-top:12px">
        <div style="font-size:0.7rem;color:var(--text-muted)">محاسبه زنده</div>
        <div style="display:flex;align-items:center;justify-content:center;gap:6px;margin-top:8px">
          <span id="pw-qty-display" style="font-size:1.3rem;font-weight:800;color:var(--violet)">۰</span>
          <span style="font-size:1rem;color:var(--text-muted)">×</span>
          <span id="pw-price-display" style="font-size:1.3rem;font-weight:800;color:var(--emerald)">${fmtM(rates[0]?.pricePerUnit || 0)}</span>
        </div>
        <div style="width:60px;height:2px;background:var(--border);margin:10px auto;border-radius:2px"></div>
        <div id="pw-total-display" style="font-size:2rem;font-weight:800;color:var(--accent)">۰ ؋</div>
        <div id="pw-quality-note" style="font-size:0.65rem;color:var(--text-muted);margin-top:4px"></div>
      </div>
    `, () => {
      const qty = parseInt(document.getElementById('pw-qty').value) || 0;
      if (qty <= 0) { App.showToast('تعداد را وارد کنید', 'error'); return false; }
      const rateId = document.getElementById('pw-rate').value;
      const rate = DB.getAll('piece_rates', cId).find(r => r.id === rateId);
      const price = parseFloat(document.getElementById('pw-price').value) || 0;
      const quality = parseInt(document.getElementById('pw-quality').value) || 100;
      const totalPay = Math.round(qty * price * (quality / 100));
      DB.insert('piece_work_logs', {
        employeeId: document.getElementById('pw-emp').value,
        rateId,
        rateName: rate?.name,
        date: document.getElementById('pw-date').value,
        quantity: qty,
        pricePerUnit: price,
        qualityPercent: quality,
        totalPay,
        note: document.getElementById('pw-note').value,
      }, cId);
      App.showToast(`${fmtN(qty)} واحد ثبت شد — ${fmtM(totalPay)}`, 'success');
      return true;
    });
  }

  function updatePieceTotal() {
    const qty = parseInt(document.getElementById('pw-qty')?.value) || 0;
    const price = parseFloat(document.getElementById('pw-price')?.value) || 0;
    const quality = parseInt(document.getElementById('pw-quality')?.value) || 100;
    const total = Math.round(qty * price * (quality / 100));

    const qd = document.getElementById('pw-qty-display');
    const pd = document.getElementById('pw-price-display');
    const td = document.getElementById('pw-total-display');
    const qn = document.getElementById('pw-quality-note');
    if (qd) qd.textContent = fmtN(qty);
    if (pd) pd.textContent = fmtM(price);
    if (td) td.textContent = fmtM(total);
    if (qn) {
      if (quality < 100) {
        qn.textContent = `⚠️ ${quality}% کیفیت اعمال شده — قبل: ${fmtM(qty * price)}`;
        qn.style.color = quality >= 80 ? 'var(--amber)' : 'var(--rose)';
      } else {
        qn.textContent = '';
      }
    }

    // Update rate price when rate changes
    const rateSelect = document.getElementById('pw-rate');
    if (rateSelect) {
      const selected = rateSelect.options[rateSelect.selectedIndex];
      if (selected?.dataset?.price) {
        const priceInput = document.getElementById('pw-price');
        if (priceInput && (priceInput.value === '' || priceInput.dataset.autoSet === 'true')) {
          priceInput.value = selected.dataset.price;
          priceInput.dataset.autoSet = 'true';
        }
      }
    }
  }

  function showPieceRateForm() {
    const rates = DB.getAll('piece_rates', cId);
    showModal('⚙️ نرخ‌های کار تعدادی', `
      <div style="margin-bottom:16px">
        ${rates.length === 0 ? '<div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px">هنوز نرخی تعریف نشده</div>' : ''}
        ${rates.map(r => `
          <div style="display:flex;align-items:center;gap:8px;padding:10px 12px;background:var(--bg-elevated);border-radius:10px;margin-bottom:6px">
            <div style="font-size:1.2rem">🔧</div>
            <div style="flex:1">
              <div style="font-size:0.85rem;font-weight:700">${r.name}</div>
              <div style="font-size:0.7rem;color:var(--text-muted)">${fmtM(r.pricePerUnit)} / ${r.unit || 'عدد'}</div>
            </div>
            <button class="btn-text" style="font-size:0.7rem;color:var(--rose)" onclick="window.HRModule.deletePieceRate('${r.id}')">حذف</button>
          </div>
        `).join('')}
      </div>
      <div style="font-size:0.85rem;font-weight:700;margin-bottom:8px">نرخ جدید</div>
      <div class="form-group"><label>نام کار / محصول</label><input type="text" id="pr-name" class="form-input" placeholder="مثال: دوخت پیراهن"/></div>
      <div class="form-row">
        <div class="form-group"><label>نرخ هر واحد (؋)</label><input type="number" id="pr-price" class="form-input" placeholder="50000"/></div>
        <div class="form-group">
          <label>واحد شمارش</label>
          <select id="pr-unit" class="form-select">
            <option value="عدد">عدد</option>
            <option value="جفت">جفت</option>
            <option value="متر">متر</option>
            <option value="کیلو">کیلو</option>
            <option value="بسته">بسته</option>
            <option value="دست">دست</option>
            <option value="ثوب">ثوب</option>
          </select>
        </div>
      </div>
      <div class="form-group"><label>توضیح (اختیاری)</label><input type="text" id="pr-desc" class="form-input" placeholder=""/></div>
    `, () => {
      const name = document.getElementById('pr-name').value.trim();
      const price = parseFloat(document.getElementById('pr-price').value);
      if (!name) { App.showToast('نام را وارد کنید', 'error'); return false; }
      if (!price || price <= 0) { App.showToast('نرخ معتبر وارد کنید', 'error'); return false; }
      DB.insert('piece_rates', {
        name,
        pricePerUnit: price,
        unit: document.getElementById('pr-unit').value,
        description: document.getElementById('pr-desc').value,
      }, cId);
      App.showToast('نرخ جدید اضافه شد', 'success');
      return true;
    });
  }

  function deletePieceRate(id) {
    const data = DB.getAll('piece_rates', cId).filter(r => r.id !== id);
    DB._set('piece_rates', data, cId);
    closeModal();
    App.showToast('نرخ حذف شد', 'success');
    showPieceRateForm();
  }

  // ---- Rankings (رتبه‌بندی) ----
  function renderRankings(el) {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active');
    const pieceLogs = DB.getAll('piece_work_logs', cId);
    const shiftLogs = DB.getAll('shift_work_logs', cId);
    const thisMonth = new Date().toISOString().split('T')[0].substring(0, 7);

    // Rankings data
    const rankings = employees.map(emp => {
      const mPiece = pieceLogs.filter(l => l.employeeId === emp.id && l.date?.startsWith(thisMonth));
      const mShift = shiftLogs.filter(l => l.employeeId === emp.id && l.date?.startsWith(thisMonth));
      const totalQty = mPiece.reduce((s, l) => s + (l.quantity || 0), 0);
      const totalEarnings = mPiece.reduce((s, l) => s + (l.totalPay || 0), 0) + mShift.reduce((s, l) => s + (l.totalPay || 0), 0);
      const avgQuality = mPiece.length > 0 ? Math.round(mPiece.reduce((s, l) => s + (l.qualityPercent || 100), 0) / mPiece.length) : 0;
      const days = new Set([...mPiece.map(l => l.date), ...mShift.map(l => l.date)]).size;
      return { ...emp, totalQty, totalEarnings, avgQuality, days, pieceCount: mPiece.length, shiftCount: mShift.length };
    }).filter(e => e.totalEarnings > 0).sort((a, b) => b.totalEarnings - a.totalEarnings);

    const medals = ['🥇', '🥈', '🥉'];

    el.innerHTML = `
      <div class="section-header"><span class="section-title">🏆 رتبه‌بندی این ماه</span></div>

      ${rankings.length === 0 ? emptyState('🏆', 'هنوز داده‌ای نیست', 'از بخش‌های شیفتی و تعدادی ثبت کنید') : ''}

      ${rankings.map((emp, idx) => {
      const qualityColor = emp.avgQuality >= 95 ? 'var(--emerald)' : emp.avgQuality >= 80 ? 'var(--amber)' : 'var(--rose)';
      return `
          <div class="card" style="margin:0 16px 8px;padding:14px;${idx === 0 ? 'border:1px solid var(--amber);box-shadow:0 0 20px rgba(245,158,11,0.15)' : ''}">
            <div style="display:flex;align-items:center;gap:12px">
              <div style="position:relative">
                <div style="width:48px;height:48px;border-radius:50%;background:${emp.avatarColor || 'var(--accent)'};display:flex;align-items:center;justify-content:center;color:white;font-weight:800;font-size:1.1rem;${idx === 0 ? 'box-shadow:0 0 16px rgba(245,158,11,0.4)' : ''}">${emp.name.charAt(0)}</div>
                <div style="position:absolute;top:-6px;right:-6px;font-size:${idx < 3 ? '1.1rem' : '0.7rem'};${idx >= 3 ? 'width:18px;height:18px;border-radius:50%;background:var(--bg-elevated);display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--text-muted)' : ''}">${idx < 3 ? medals[idx] : idx + 1}</div>
              </div>
              <div style="flex:1">
                <div style="font-size:0.9rem;font-weight:800">${emp.name}</div>
                <div style="font-size:0.7rem;color:var(--text-muted)">${emp.role}</div>
                <div style="display:flex;gap:10px;margin-top:6px;flex-wrap:wrap">
                  <div style="font-size:0.65rem;color:var(--text-muted)">📋 ${emp.shiftCount} شیفت</div>
                  <div style="font-size:0.65rem;color:var(--text-muted)">🔧 ${fmtN(emp.totalQty)} قطعه</div>
                  <div style="font-size:0.65rem;color:var(--text-muted)">📅 ${emp.days} روز</div>
                  ${emp.avgQuality > 0 ? `<div style="font-size:0.65rem;color:${qualityColor}">✨ ${emp.avgQuality}% کیفیت</div>` : ''}
                </div>
              </div>
              <div style="text-align:left">
                <div style="font-size:1.2rem;font-weight:800;color:var(--accent)">${fmtM(emp.totalEarnings)}</div>
              </div>
            </div>
          </div>
        `;
    }).join('')}
    `;
  }

  function fmtM(n) { return new Intl.NumberFormat('fa-IR').format(Math.round(n || 0)) + ' ؋'; }
  function fmtN(n) { return new Intl.NumberFormat('fa-IR').format(n || 0); }
  function emptyState(icon, title, sub) {
    return `<div class="empty-state"><div class="empty-state-icon">${icon}</div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div>`;
  }

  // Public API
  pub.render = render;
  pub.filterEmp = filterEmp;
  pub.showEmployeeForm = showEmployeeForm;
  pub.showEmployeeDetail = showEmployeeDetail;
  pub.clockIn = clockIn;
  pub.clockOut = clockOut;
  pub.manualClockIn = manualClockIn;
  pub.manualClockOut = manualClockOut;
  pub.showAdvanceForm = showAdvanceForm;
  pub.showPayslipDetail = showPayslipDetail;
  pub.payPayroll = payPayroll;
  pub.generateAllPayrolls = generateAllPayrolls;
  pub.showTaskForm = showTaskForm;
  pub.toggleTask = toggleTask;
  pub.showLeaveForm = showLeaveForm;
  pub.respondLeave = respondLeave;
  pub.showShiftManager = showShiftManager;
  pub.deleteShift = deleteShift;
  pub.showDailyReport = showDailyReport;
  pub.setPwView = setPwView;
  pub.showShiftWorkForm = showShiftWorkForm;
  pub.updateShiftPay = updateShiftPay;
  pub.showPieceWorkForm = showPieceWorkForm;
  pub.updatePieceTotal = updatePieceTotal;
  pub.showPieceRateForm = showPieceRateForm;
  pub.deletePieceRate = deletePieceRate;
  pub.handleFAB = showEmployeeForm;

  return pub;
})();
