/**
 * ERP PRO — AI Analytics Core
 * Business intelligence, forecasting, AI chat advisor
 */

window.AIModule = (() => {
  'use strict';
  let cId = null;
  let apiKey = '';
  let chatHistory = [];
  let isApiConnected = false;
  const pub = {};

  function render(container, company) {
    cId = company.id;
    apiKey = DB.Settings.get('openai_api_key') || '';
    isApiConnected = !!apiKey;
    chatHistory = DB.Settings.get('ai_chat_history') || [];

    container.innerHTML = `
      <div class="ai-page">
        <div class="page-header">
          <div class="page-header-inner">
            <div>
              <div class="page-title">هوش مصنوعی</div>
              <div class="page-subtitle">مشاور هوشمند کسب‌وکار</div>
            </div>
          </div>
        </div>

        <!-- AI Hero -->
        <div class="ai-hero">
          <div class="ai-hero-icon">🤖</div>
          <div class="ai-hero-title">دستیار هوشمند ERP</div>
          <div class="ai-hero-subtitle">تحلیل داده‌های کسب‌وکار، پیش‌بینی و مشاوره مدیریتی</div>
        </div>

        <!-- API Key Config -->
        <div class="api-key-card">
          <div class="api-status">
            <div class="api-status-dot ${isApiConnected ? 'connected' : ''}"></div>
            <span style="font-size:0.8rem;color:var(--text-secondary)">${isApiConnected ? 'متصل به OpenAI' : 'کلید API وارد نشده'}</span>
          </div>
          <div class="form-group">
            <label>OpenAI API Key</label>
            <div class="input-group">
              <input type="password" id="ai-api-key" class="form-input" placeholder="sk-..." value="${apiKey}" style="padding-right:14px"/>
            </div>
          </div>
          <div style="display:flex;gap:8px">
            <button class="btn-primary flex-1" onclick="window.AIModule.saveApiKey()">💾 ذخیره کلید</button>
            <button class="btn-secondary" onclick="window.AIModule.clearApiKey()">✕ پاک‌کردن</button>
          </div>
          <div style="margin-top:10px;padding:8px;background:var(--bg-elevated);border-radius:8px;font-size:0.72rem;color:var(--text-muted)">
            🔐 کلید API شما فقط به صورت محلی ذخیره می‌شود و هرگز به سرور ارسال نمی‌شود.
          </div>
        </div>

        <!-- Auto Insights -->
        <div class="section-header">
          <span class="section-title">✨ تحلیل خودکار</span>
          <button class="btn-text" onclick="window.AIModule.generateInsights()">🔄 به‌روزرسانی</button>
        </div>
        <div id="ai-insights">
          ${generateLocalInsights(cId)}
        </div>

        <!-- AI Chat -->
        <div class="section-header">
          <span class="section-title">💬 مشاور هوشمند</span>
          <button class="btn-text btn-xs" onclick="window.AIModule.clearChat()">پاک‌کردن</button>
        </div>
        <div class="ai-chat" id="ai-chat">
          ${chatHistory.length === 0 ? `
            <div class="chat-bubble ai">سلام! من دستیار هوشمند ERP شما هستم. می‌توانم داده‌های کسب‌وکار شما را تحلیل کنم و پیشنهادات مدیریتی ارائه دهم. چه کمکی می‌توانم بکنم؟</div>
          ` : chatHistory.map(msg => `
            <div class="chat-bubble ${msg.role === 'user' ? 'user' : 'ai'}">${msg.content}</div>
          `).join('')}
        </div>

        <!-- Quick Prompts -->
        <div style="padding:0 16px;overflow-x:auto;white-space:nowrap;margin-bottom:10px">
          ${quickPrompts().map(p => `
            <button class="chip" onclick="window.AIModule.sendQuickPrompt('${p.query}')" style="margin-left:6px">${p.label}</button>
          `).join('')}
        </div>

        <!-- Chat Input -->
        <div class="chat-input-area">
          <input type="text" id="chat-input" placeholder="سوال یا دستور خود را بنویسید..." 
            onkeypress="if(event.key==='Enter')window.AIModule.sendMessage()"/>
          <button class="chat-send-btn" onclick="window.AIModule.sendMessage()">➤</button>
        </div>

        <!-- Forecasting -->
        <div class="section-header"><span class="section-title">📈 پیش‌بینی مالی</span></div>
        <div id="forecast-section">
          ${generateForecast(cId)}
        </div>

        <div style="height:20px"></div>
      </div>
    `;

    setTimeout(() => {
      const chat = document.getElementById('ai-chat');
      if (chat) chat.scrollTop = chat.scrollHeight;
    }, 100);
  }

  // ---- API Key ----
  function saveApiKey() {
    const key = document.getElementById('ai-api-key')?.value.trim();
    if (!key) { App.showToast('کلید API را وارد کنید', 'error'); return; }
    if (!key.startsWith('sk-')) { App.showToast('فرمت کلید صحیح نیست (باید با sk- شروع شود)', 'warning'); }
    DB.Settings.set('openai_api_key', key);
    apiKey = key; isApiConnected = true;
    App.showToast('کلید API ذخیره شد', 'success');
    App.refresh();
  }

  function clearApiKey() {
    DB.Settings.set('openai_api_key', '');
    apiKey = ''; isApiConnected = false;
    App.showToast('کلید API پاک شد', 'info');
    App.refresh();
  }

  // ---- AI Chat ----
  async function sendMessage() {
    const input = document.getElementById('chat-input');
    if (!input) return;
    const message = input.value.trim();
    if (!message) return;
    input.value = '';
    addChatBubble('user', message);
    chatHistory.push({ role: 'user', content: message });

    if (!apiKey) {
      const localResponse = generateLocalResponse(message, cId);
      setTimeout(() => {
        addChatBubble('ai', localResponse);
        chatHistory.push({ role: 'assistant', content: localResponse });
        DB.Settings.set('ai_chat_history', chatHistory.slice(-20));
      }, 800);
      return;
    }

    const typingId = 'typing-' + Date.now();
    addTypingBubble(typingId);

    try {
      const systemPrompt = buildSystemPrompt(cId);
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            ...chatHistory.slice(-10).map(m => ({ role: m.role, content: m.content })),
          ],
          max_tokens: 500, temperature: 0.7,
        }),
      });
      removeTypingBubble(typingId);
      if (!response.ok) { const err = await response.json(); throw new Error(err.error?.message || 'خطای API'); }
      const data = await response.json();
      const aiMessage = data.choices[0].message.content;
      addChatBubble('ai', aiMessage);
      chatHistory.push({ role: 'assistant', content: aiMessage });
      DB.Settings.set('ai_chat_history', chatHistory.slice(-20));
    } catch (err) {
      removeTypingBubble(typingId);
      const fallback = generateLocalResponse(message, cId);
      addChatBubble('ai', `⚠️ خطا در اتصال به OpenAI. پاسخ محلی:\n\n${fallback}`);
      chatHistory.push({ role: 'assistant', content: fallback });
    }
  }

  function sendQuickPrompt(prompt) {
    const input = document.getElementById('chat-input');
    if (input) { input.value = prompt; sendMessage(); }
  }

  function clearChat() {
    chatHistory = [];
    DB.Settings.set('ai_chat_history', []);
    App.refresh();
  }

  function addChatBubble(role, content) {
    const chat = document.getElementById('ai-chat');
    if (!chat) return;
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${role}`;
    bubble.innerHTML = content.replace(/\n/g, '<br>');
    chat.appendChild(bubble);
    chat.scrollTop = chat.scrollHeight;
  }

  function addTypingBubble(id) {
    const chat = document.getElementById('ai-chat');
    if (!chat) return;
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble ai typing';
    bubble.id = id;
    bubble.innerHTML = '<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>';
    chat.appendChild(bubble);
    chat.scrollTop = chat.scrollHeight;
  }

  function removeTypingBubble(id) { document.getElementById(id)?.remove(); }

  function buildSystemPrompt(cId) {
    const finS = DB.Finance.getSummary(cId);
    const invS = DB.Inventory.getSummary(cId);
    const crmS = DB.CRM.getSummary(cId);
    const hrS = DB.HR.getSummary(cId);
    const co = DB.Companies.getById(cId) || {};
    const lowStock = DB.Inventory.getLowStockProducts(cId).map(p => p.name);
    return `تو دستیار هوشمند ERP شرکت "${co.name}" هستی. واحد پول: افغانی. داده‌های فعلی:
مالی: درآمد ماه=${fmtM(finS.income)}, هزینه=${fmtM(finS.expense)}, سود=${fmtM(finS.profit)}, موجودی کل=${fmtM(finS.totalBalance)}
انبار: ${invS.totalProducts} محصول, ${invS.lowStockCount} کم‌موجود${lowStock.length ? `: [${lowStock.join(', ')}]` : ''}
CRM: ${crmS.totalCustomers} مشتری, ${crmS.activeLeads} سرنخ فعال, ارزش پایپ‌لاین=${fmtM(crmS.pipelineValue)}
HR: ${hrS.totalEmployees} کارمند, ${hrS.presentToday} حاضر, ${hrS.pendingTasks} وظیفه در انتظار
به فارسی/دری پاسخ ده. پاسخ‌هایت را کوتاه، عملی و مفید کن.`;
  }

  function generateLocalResponse(message, cId) {
    const finS = DB.Finance.getSummary(cId);
    const invS = DB.Inventory.getSummary(cId);
    const crmS = DB.CRM.getSummary(cId);
    const hrS = DB.HR.getSummary(cId);
    const lowerMsg = message.toLowerCase();

    if (lowerMsg.includes('سود') || lowerMsg.includes('درآمد') || lowerMsg.includes('مالی')) {
      const margin = finS.income > 0 ? Math.round((finS.profit / finS.income) * 100) : 0;
      return `📊 **وضعیت مالی ماه جاری:**\n\n• درآمد: ${fmtM(finS.income)}\n• هزینه: ${fmtM(finS.expense)}\n• ${finS.profit >= 0 ? 'سود' : 'زیان'}: ${fmtM(Math.abs(finS.profit))}\n• حاشیه سود: ${margin}%\n\n${margin > 20 ? '✅ عملکرد مالی خوب است.' : margin > 0 ? '⚠️ حاشیه سود قابل بهبود است.' : '❌ در این ماه زیان‌ده بوده‌اید.'}`;
    }
    if (lowerMsg.includes('انبار') || lowerMsg.includes('موجودی') || lowerMsg.includes('کالا')) {
      const lowStock = DB.Inventory.getLowStockProducts(cId);
      return `📦 **وضعیت انبار:**\n\n• کل کالاها: ${invS.totalProducts}\n• کم‌موجود: ${invS.lowStockCount}\n• ارزش انبار: ${fmtM(invS.totalStockValue)}\n\n${lowStock.length > 0 ? `⚠️ این کالاها نیاز به سفارش دارند:\n${lowStock.slice(0, 3).map(p => `- ${p.name}`).join('\n')}` : '✅ موجودی همه کالاها در سطح مناسب است.'}`;
    }
    if (lowerMsg.includes('مشتری') || lowerMsg.includes('فروش') || lowerMsg.includes('سرنخ')) {
      return `👥 **وضعیت فروش و CRM:**\n\n• مشتریان: ${crmS.totalCustomers}\n• سرنخ فعال: ${crmS.activeLeads}\n• معاملات موفق: ${crmS.wonDeals}\n• ارزش پایپ‌لاین: ${fmtM(crmS.pipelineValue)}\n\n💡 پیشنهاد: روی سرنخ‌هایی که در مرحله مذاکره هستند تمرکز کنید.`;
    }
    if (lowerMsg.includes('کارمند') || lowerMsg.includes('حقوق') || lowerMsg.includes('پرسنل')) {
      return `💼 **وضعیت منابع انسانی:**\n\n• کارمندان فعال: ${hrS.totalEmployees}\n• حاضر امروز: ${hrS.presentToday}\n• مرخصی در انتظار: ${hrS.pendingLeaves}\n• وظایف باز: ${hrS.pendingTasks}\n\n💡 برای بهبود بهره‌وری، وظایف معوق را پیگیری کنید.`;
    }
    if (lowerMsg.includes('پیش‌بینی') || lowerMsg.includes('آینده')) {
      const nextMonth = finS.income * 1.1;
      return `📈 **پیش‌بینی ماه آینده:**\n\n• درآمد پیش‌بینی: ${fmtM(nextMonth)}\n• هزینه پیش‌بینی: ${fmtM(finS.expense * 1.05)}\n• سود پیش‌بینی: ${fmtM(nextMonth - finS.expense * 1.05)}\n\n⚠️ بر اساس روند ماه جاری. OpenAI API = دقت بیشتر.`;
    }
    if (lowerMsg.includes('بهبود') || lowerMsg.includes('پیشنهاد')) {
      return `💡 **پیشنهادات بهبود:**\n\n1. ${invS.lowStockCount > 0 ? `${invS.lowStockCount} کالای کم‌موجود را سفارش دهید` : 'موجودی مناسب'}\n2. ${finS.expense > finS.income * 0.8 ? 'هزینه‌ها بالاست' : 'نسبت هزینه/درآمد مناسب'}\n3. ${crmS.activeLeads > 5 ? `${crmS.activeLeads} سرنخ فعال - پیگیری را تسریع کنید` : 'سرنخ بیشتری جذب کنید'}\n4. ${hrS.pendingTasks > 3 ? 'وظایف معوق را اولویت‌بندی کنید' : 'وضعیت وظایف خوب است'}`;
    }
    return `🤖 داده‌های کسب‌وکار شما:\n\n📊 درآمد: ${fmtM(finS.income)} | 💰 سود: ${fmtM(finS.profit)}\n📦 انبار: ${invS.totalProducts} کالا | 👥 مشتریان: ${crmS.totalCustomers}\n\nچه موضوعی تحلیل شود؟ (مالی، انبار، فروش، پرسنل، پیش‌بینی)`;
  }

  function generateLocalInsights(cId) {
    const finS = DB.Finance.getSummary(cId);
    const invS = DB.Inventory.getSummary(cId);
    const crmS = DB.CRM.getSummary(cId);
    const hrS = DB.HR.getSummary(cId);
    const lowStock = DB.Inventory.getLowStockProducts(cId);
    const insights = [];
    const margin = finS.income > 0 ? Math.round((finS.profit / finS.income) * 100) : 0;

    insights.push({
      color: finS.profit >= 0 ? 'var(--emerald)' : 'var(--rose)',
      icon: finS.profit >= 0 ? '📈' : '📉',
      title: `حاشیه سود: ${margin}%`,
      text: finS.profit >= 0
        ? `در ماه جاری ${fmtM(finS.profit)} سود کسب کرده‌اید.`
        : `در ماه جاری ${fmtM(Math.abs(finS.profit))} زیان داشته‌اید.`
    });

    if (lowStock.length > 0) {
      insights.push({
        color: 'var(--amber)', icon: '⚠️', title: `هشدار موجودی: ${lowStock.length} کالا`,
        text: `${lowStock.map(p => p.name).slice(0, 2).join('، ')} به نقطه سفارش مجدد رسیده‌اند.`
      });
    }
    if (crmS.activeLeads > 0) {
      insights.push({
        color: 'var(--accent)', icon: '🎯', title: `فرصت‌های فروش: ${crmS.activeLeads} سرنخ`,
        text: `ارزش کل پایپ‌لاین ${fmtM(crmS.pipelineValue)} است.`
      });
    }
    if (hrS.pendingTasks > 0) {
      insights.push({
        color: 'var(--violet)', icon: '📋', title: `وظایف معوق: ${hrS.pendingTasks}`,
        text: `${hrS.pendingTasks} وظیفه در انتظار انجام است.`
      });
    }
    const cashRatio = finS.totalBalance > 0 ? Math.round((finS.expense / finS.totalBalance) * 100) : 0;
    insights.push({
      color: cashRatio > 80 ? 'var(--rose)' : 'var(--cyan)', icon: cashRatio > 80 ? '❗' : '💵',
      title: `نقدینگی: ${fmtM(finS.totalBalance)}`,
      text: cashRatio > 80 ? 'موجودی نقدی پایین. وصول مطالبات توصیه می‌شود.' : 'وضعیت نقدینگی مناسب است.'
    });

    return insights.map(ins => `
      <div class="insight-card" style="--insight-color:${ins.color}">
        <div class="insight-title"><span>${ins.icon}</span><span>${ins.title}</span></div>
        <div class="insight-text">${ins.text}</div>
      </div>
    `).join('');
  }

  function generateInsights() {
    const el = document.getElementById('ai-insights');
    if (el) el.innerHTML = generateLocalInsights(cId);
    App.showToast('تحلیل به‌روز شد', 'success');
  }

  function generateForecast(cId) {
    const txs = DB.Finance.getTransactions(cId);
    if (txs.length < 3) {
      return `<div class="insight-card"><div class="insight-text">برای پیش‌بینی دقیق، حداقل چند ماه داده مالی لازم است.</div></div>`;
    }
    const finS = DB.Finance.getSummary(cId);
    const growth = 0.08;
    const months = ['ماه بعد', 'دو ماه دیگر', 'سه ماه دیگر'];
    return `
      <div style="padding:0 16px 16px">
        <div class="card">
          <div class="chart-title" style="margin-bottom:12px">پیش‌بینی درآمد ۳ ماه آینده</div>
          <div style="display:flex;gap:8px">
            ${months.map((m, i) => {
      const projected = finS.income * Math.pow(1 + growth, i + 1);
      return `<div style="flex:1;text-align:center;padding:10px;background:var(--bg-elevated);border-radius:10px">
                <div style="font-size:0.65rem;color:var(--text-muted);margin-bottom:4px">${m}</div>
                <div style="font-size:0.85rem;font-weight:800;color:var(--accent)">${fmtM(projected)}</div>
                <div style="font-size:0.6rem;color:var(--emerald)">+${Math.round(growth * (i + 1) * 100)}%</div>
              </div>`;
    }).join('')}
          </div>
          <div style="margin-top:10px;font-size:0.72rem;color:var(--text-muted)">
            ⚡ پیش‌بینی بر اساس نرخ رشد فرضی ۸٪ ماهانه.
          </div>
        </div>
        <div class="card" style="margin-top:8px">
          <div style="font-size:0.9rem;font-weight:700;margin-bottom:10px">تحلیل کارایی کارکنان</div>
          ${generateEmployeePerformance(cId)}
        </div>
      </div>
    `;
  }

  function generateEmployeePerformance(cId) {
    const employees = DB.HR.getEmployees(cId).filter(e => e.status === 'active').slice(0, 4);
    if (employees.length === 0) return '<p style="color:var(--text-muted);font-size:0.8rem">کارمندی ثبت نشده</p>';
    return employees.map(emp => {
      const att = DB.HR.getAttendanceForEmployee(emp.id, cId);
      const presentDays = att.slice(-30).filter(a => a.status === 'present').length;
      const totalHours = att.slice(-30).reduce((s, a) => s + (a.totalHours || 0), 0);
      const tasks = DB.HR.getTasksForEmployee(emp.id, cId);
      const doneTasks = tasks.filter(t => t.status === 'done').length;
      const score = Math.min(100, Math.round((presentDays / 22) * 50 + (doneTasks / Math.max(tasks.length, 1)) * 50));
      return `
        <div style="margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <span style="font-size:0.8rem;font-weight:600">${emp.name}</span>
            <span style="font-size:0.75rem;font-weight:700;color:${score >= 70 ? 'var(--emerald)' : score >= 50 ? 'var(--amber)' : 'var(--rose)'}">${score}/100</span>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${score}%;background:${score >= 70 ? 'var(--grad-success)' : score >= 50 ? 'var(--grad-warn)' : 'var(--grad-danger)'}"></div></div>
          <div style="font-size:0.65rem;color:var(--text-muted);margin-top:2px">${presentDays} روز حضور · ${doneTasks}/${tasks.length} وظیفه · ${Math.round(totalHours)}h</div>
        </div>
      `;
    }).join('');
  }

  function quickPrompts() {
    return [
      { label: '💰 خلاصه مالی', query: 'وضعیت مالی شرکت را تحلیل کن' },
      { label: '📦 انبار', query: 'وضعیت انبار و کالاهای کم‌موجود را بررسی کن' },
      { label: '👥 فروش', query: 'وضعیت فروش و سرنخ‌های فعال را بررسی کن' },
      { label: '📈 پیش‌بینی', query: 'درآمد ماه آینده را پیش‌بینی کن' },
      { label: '💡 بهبود', query: 'چه پیشنهاداتی برای بهبود کسب‌وکار داری؟' },
    ];
  }

  function fmtM(n) { return new Intl.NumberFormat('fa-IR').format(Math.round(n || 0)) + ' ؋'; }

  // Public API
  pub.render = render;
  pub.saveApiKey = saveApiKey;
  pub.clearApiKey = clearApiKey;
  pub.sendMessage = sendMessage;
  pub.sendQuickPrompt = sendQuickPrompt;
  pub.clearChat = clearChat;
  pub.generateInsights = generateInsights;

  return pub;
})();
