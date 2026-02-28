/**
 * ERP PRO — Dashboard Module
 * Company overview, KPIs, quick actions, recent activity
 */

window.DashboardModule = (() => {

  function render(container, company) {
    if (!company) return;
    const cId = company.id;

    const finSummary = DB.Finance.getSummary(cId);
    const invSummary = DB.Inventory.getSummary(cId);
    const crmSummary = DB.CRM.getSummary(cId);
    const hrSummary = DB.HR.getSummary(cId);
    const txs = DB.Finance.getTransactions(cId).slice(-6).reverse();
    const tasks = DB.HR.getTasks(cId).filter(t => t.status === 'pending').slice(0, 4);

    const now = new Date();
    const persDate = new Intl.DateTimeFormat('fa-IR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(now);

    container.innerHTML = `
      <div class="dashboard-page">

        <!-- Hero -->
        <div class="dashboard-hero">
          <div class="dashboard-greeting">سلام، خوش آمدید 👋</div>
          <div class="dashboard-date">${persDate}</div>
        </div>

        <!-- KPI Cards -->
        <div class="dashboard-kpi-row page-card-stagger">
          ${kpiCard('💰', 'موجودی کل', formatMoney(finSummary.totalBalance), finSummary.income > finSummary.expense ? '+' : '', true, '#6366f1')}
          ${kpiCard('📈', 'درآمد ماه', formatMoney(finSummary.income), '+12%', true, '#10b981')}
          ${kpiCard('📉', 'هزینه ماه', formatMoney(finSummary.expense), '-5%', false, '#f43f5e')}
          ${kpiCard('🏭', 'ارزش انبار', formatMoney(invSummary.totalStockValue), '', null, '#8b5cf6')}
        </div>

        <!-- Quick Actions -->
        <div class="section-header">
          <span class="section-title">دسترسی سریع</span>
        </div>
        <div class="quick-actions">
          ${quickAction('➕', 'فاکتور جدید', 'new-invoice')}
          ${quickAction('💵', 'ثبت تراکنش', 'new-transaction')}
          ${quickAction('📦', 'ورود کالا', 'new-stock-in')}
          ${quickAction('👤', 'مشتری جدید', 'new-customer')}
          ${quickAction('📋', 'وظیفه جدید', 'new-task')}
          ${quickAction('💼', 'کارمند جدید', 'new-employee')}
          ${quickAction('📊', 'گزارش مالی', 'report-finance')}
          ${quickAction('⬇', 'پشتیبان‌گیری', 'backup')}
        </div>

        <!-- KPI Row 2: HR + CRM -->
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; padding:0 16px 16px;">
          <div class="card" style="text-align:center;">
            <div style="font-size:1.8rem;font-weight:800;color:var(--accent);font-family:var(--font-en)">${hrSummary.totalEmployees}</div>
            <div style="font-size:0.75rem;color:var(--text-muted)">کارمند فعال</div>
            <div style="font-size:0.75rem;color:var(--emerald);margin-top:4px">${hrSummary.presentToday} نفر حاضر امروز</div>
          </div>
          <div class="card" style="text-align:center;">
            <div style="font-size:1.8rem;font-weight:800;color:var(--violet);font-family:var(--font-en)">${crmSummary.activeLeads}</div>
            <div style="font-size:0.75rem;color:var(--text-muted)">سرنخ فعال</div>
            <div style="font-size:0.75rem;color:var(--cyan);margin-top:4px">${formatMoney(crmSummary.pipelineValue)} ارزش پایپ‌لاین</div>
          </div>
        </div>

        <!-- Cash Flow Mini Chart -->
        <div class="chart-container">
          <div class="chart-card">
            <div class="chart-title">
              <span>جریان نقدینگی ۷ روز اخیر</span>
              <span style="font-size:0.75rem;color:var(--text-muted)">افغانی</span>
            </div>
            <canvas id="cashflow-chart" height="120"></canvas>
          </div>
        </div>

        <!-- Alerts -->
        ${invSummary.lowStockCount > 0 ? `
          <div class="alert-banner">
            <span>⚠️</span>
            <span><strong>${invSummary.lowStockCount}</strong> محصول به نقطه سفارش رسیده است</span>
            <button class="btn-text btn-xs" onclick="App.navigateTo('inventory')">مشاهده</button>
          </div>
        ` : ''}

        <!-- Pending Tasks -->
        <div class="section-header">
          <span class="section-title">وظایف در انتظار</span>
          <button class="btn-text" onclick="App.navigateTo('hr')">همه ←</button>
        </div>
        <div class="task-board">
          ${tasks.length === 0 ? '<div class="empty-state" style="padding:20px"><p>وظیفه‌ای در انتظار ندارید</p></div>' :
        tasks.map(t => taskItem(t)).join('')}
        </div>

        <!-- Recent Transactions -->
        <div class="section-header">
          <span class="section-title">آخرین تراکنش‌ها</span>
          <button class="btn-text" onclick="App.navigateTo('finance')">همه ←</button>
        </div>
        <div class="recent-list">
          ${txs.length === 0 ? '<div class="empty-state" style="padding:20px"><p>تراکنشی ثبت نشده</p></div>' :
        txs.map(tx => transactionItem(tx)).join('')}
        </div>

        <!-- Receivable / Payable -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:16px">
          <div class="card">
            <div style="font-size:0.7rem;color:var(--text-muted)">دریافتنی</div>
            <div style="font-size:1.1rem;font-weight:800;color:var(--emerald);font-family:var(--font-en);margin-top:4px">${formatMoney(finSummary.receivable)}</div>
            <div style="font-size:0.7rem;color:var(--text-muted)">افغانی</div>
          </div>
          <div class="card">
            <div style="font-size:0.7rem;color:var(--text-muted)">پرداختنی</div>
            <div style="font-size:1.1rem;font-weight:800;color:var(--rose);font-family:var(--font-en);margin-top:4px">${formatMoney(finSummary.payable)}</div>
            <div style="font-size:0.7rem;color:var(--text-muted)">افغانی</div>
          </div>
        </div>

        <div style="height:20px"></div>
      </div>
    `;

    // Bind quick actions
    bindQuickActions(cId);

    // Draw chart
    setTimeout(() => drawCashflowChart(cId), 100);
  }

  function kpiCard(icon, label, value, change, positive, color) {
    const changeHtml = change ? `<span class="stat-change ${positive === true ? 'positive' : positive === false ? 'negative' : 'neutral'}">${positive === true ? '↑' : positive === false ? '↓' : ''} ${change}</span>` : '';
    return `
      <div class="kpi-card">
        <div class="kpi-card-bg" style="background:${color}"></div>
        <div style="font-size:1.4rem">${icon}</div>
        <div class="kpi-label">${label}</div>
        <div class="kpi-value">${value}</div>
        ${changeHtml}
      </div>
    `;
  }

  function quickAction(icon, label, action) {
    return `
      <button class="quick-action-btn hover-scale" data-action="${action}">
        <div class="quick-action-icon">${icon}</div>
        <span>${label}</span>
      </button>
    `;
  }

  function taskItem(task) {
    const priorities = { high: 'priority-high', medium: 'priority-medium', low: 'priority-low' };
    return `
      <div class="task-item ${task.status === 'done' ? 'completed' : ''}">
        <div class="task-checkbox">${task.status === 'done' ? '✓' : ''}</div>
        <div class="task-priority ${priorities[task.priority] || ''}"></div>
        <div style="flex:1;min-width:0">
          <div style="font-size:0.85rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${task.title}</div>
          <div style="font-size:0.72rem;color:var(--text-muted)">${task.assigneeName || ''} · ${task.dueDate || ''}</div>
        </div>
      </div>
    `;
  }

  function transactionItem(tx) {
    const isIncome = tx.type === 'income';
    return `
      <div class="list-item">
        <div class="list-item-avatar" style="background:${isIncome ? 'var(--emerald-light)' : 'var(--rose-light)'}; color:${isIncome ? 'var(--emerald)' : 'var(--rose)'}">
          ${isIncome ? '↑' : '↓'}
        </div>
        <div class="list-item-content">
          <div class="list-item-title">${tx.description}</div>
          <div class="list-item-subtitle">${tx.category || ''} · ${tx.date || ''}</div>
        </div>
        <div class="list-item-meta">
          <div class="list-item-value" style="color:${isIncome ? 'var(--emerald)' : 'var(--rose)'}">
            ${isIncome ? '+' : '-'}${formatMoney(tx.amount)}
          </div>
        </div>
      </div>
    `;
  }

  function drawCashflowChart(cId) {
    const canvas = document.getElementById('cashflow-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const isDark = document.body.classList.contains('theme-dark');

    // Get last 7 days data
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(d.toISOString().split('T')[0]);
    }

    const txs = DB.Finance.getTransactions(cId);
    const income = days.map(day => txs.filter(t => t.date === day && t.type === 'income').reduce((s, t) => s + t.amount, 0));
    const expense = days.map(day => txs.filter(t => t.date === day && t.type === 'expense').reduce((s, t) => s + t.amount, 0));
    const labels = days.map(d => new Date(d).toLocaleDateString('fa-IR', { weekday: 'short' }));

    const W = canvas.parentElement.offsetWidth - 32;
    canvas.width = W;
    canvas.height = 120;

    const maxVal = Math.max(...income, ...expense, 1);
    const padLeft = 10, padRight = 10, padTop = 10, padBottom = 25;
    const chartW = W - padLeft - padRight;
    const chartH = 120 - padTop - padBottom;
    const stepX = chartW / 6;

    // Grid lines
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const y = padTop + (chartH * i / 3);
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(W - padRight, y);
      ctx.stroke();
    }

    // Draw income line
    const drawLine = (data, color, fill) => {
      const points = data.map((v, i) => ({ x: padLeft + i * stepX, y: padTop + chartH - (v / maxVal) * chartH }));
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        const cp1x = (points[i - 1].x + points[i].x) / 2;
        ctx.bezierCurveTo(cp1x, points[i - 1].y, cp1x, points[i].y, points[i].x, points[i].y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Fill
      ctx.lineTo(points[points.length - 1].x, padTop + chartH);
      ctx.lineTo(points[0].x, padTop + chartH);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
      grad.addColorStop(0, fill + '40');
      grad.addColorStop(1, fill + '00');
      ctx.fillStyle = grad;
      ctx.fill();

      // Dots
      points.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
    };

    drawLine(income, '#10b981', '#10b981');
    drawLine(expense, '#f43f5e', '#f43f5e');

    // Labels
    ctx.fillStyle = isDark ? 'rgba(148,163,184,0.8)' : 'rgba(100,116,139,0.8)';
    ctx.font = '9px Vazirmatn, sans-serif';
    ctx.textAlign = 'center';
    labels.forEach((label, i) => {
      ctx.fillText(label, padLeft + i * stepX, 120 - 6);
    });

    // Legend
    ctx.fillStyle = '#10b981';
    ctx.fillRect(padLeft, 4, 12, 4);
    ctx.fillStyle = isDark ? 'rgba(241,245,249,0.6)' : 'rgba(15,23,42,0.6)';
    ctx.font = '9px Vazirmatn, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('درآمد', padLeft + 35, 10);

    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(padLeft + 50, 4, 12, 4);
    ctx.fillStyle = isDark ? 'rgba(241,245,249,0.6)' : 'rgba(15,23,42,0.6)';
    ctx.fillText('هزینه', padLeft + 85, 10);
  }

  function bindQuickActions(cId) {
    document.querySelectorAll('.quick-action-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        switch (action) {
          case 'new-invoice': App.navigateTo('finance'); break;
          case 'new-transaction': App.navigateTo('finance'); break;
          case 'new-stock-in': App.navigateTo('inventory'); break;
          case 'new-customer': App.navigateTo('crm'); break;
          case 'new-task': App.navigateTo('hr'); break;
          case 'new-employee': App.navigateTo('hr'); break;
          case 'report-finance': App.navigateTo('finance'); break;
          case 'backup': App.handleBackup(); break;
        }
      });
    });
  }

  function formatMoney(n) {
    if (!n && n !== 0) return '؋ ۰';
    return '؋ ' + new Intl.NumberFormat('fa-IR').format(Math.round(n));
  }

  return { render };
})();
