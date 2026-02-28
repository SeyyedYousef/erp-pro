/**
 * ERP PRO — Settings Module
 * Company management, theme, backup (encrypted), email backup, shifts
 */

window.SettingsModule = (() => {
  'use strict';
  let cId = null;
  const pub = {};

  function render(container, company) {
    cId = company?.id;
    const settings = DB.Settings.getAll();
    const companies = DB.Companies.getAll();
    const storageUsed = getStorageSize();
    const apiKeySet = !!DB.Settings.get('openai_api_key');
    const backupEmail = DB.Settings.get('backup_email') || '';
    const autoBackup = DB.Settings.get('auto_backup') || false;

    container.innerHTML = `
      <div class="settings-section page-enter">
        <div class="page-title" style="margin-bottom:20px">تنظیمات</div>

        <!-- Company Management -->
        <div style="font-size:0.75rem;font-weight:700;color:var(--text-muted);margin:0 0 8px;text-transform:uppercase;letter-spacing:1px">شرکت‌ها</div>
        <div class="settings-group">
          <div class="settings-item" onclick="App.openCompanySelector()">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:var(--accent-light)">🏢</div>
              <div>
                <div class="settings-item-label">مدیریت شرکت‌ها</div>
                <div class="settings-item-desc">${companies.length} شرکت ثبت‌شده</div>
              </div>
            </div>
            <i class="icon-chevron-left"></i>
          </div>
          <div class="settings-item" onclick="window.SettingsModule.openEditCompany()">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:var(--violet-light)">✏️</div>
              <div>
                <div class="settings-item-label">ویرایش شرکت فعلی</div>
                <div class="settings-item-desc">${company?.name || ''}</div>
              </div>
            </div>
            <i class="icon-chevron-left"></i>
          </div>
        </div>

        <!-- Appearance -->
        <div style="font-size:0.75rem;font-weight:700;color:var(--text-muted);margin:16px 0 8px;text-transform:uppercase;letter-spacing:1px">ظاهر</div>
        <div class="settings-group">
          <div class="settings-item">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:var(--amber-light)">🌙</div>
              <div>
                <div class="settings-item-label">تم تاریک</div>
                <div class="settings-item-desc">تغییر بین تم روشن و تاریک</div>
              </div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="theme-toggle-setting" ${settings.theme !== 'light' ? 'checked' : ''} onchange="window.SettingsModule.toggleTheme(this.checked)"/>
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>

        <!-- Data & Backup -->
        <div style="font-size:0.75rem;font-weight:700;color:var(--text-muted);margin:16px 0 8px;text-transform:uppercase;letter-spacing:1px">داده‌ها و پشتیبان</div>
        <div class="settings-group">
          <div class="settings-item" onclick="window.SettingsModule.doBackup()">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:var(--cyan-light)">⬇️</div>
              <div>
                <div class="settings-item-label">دانلود پشتیبان</div>
                <div class="settings-item-desc">خروجی JSON از کل دیتاها</div>
              </div>
            </div>
            <i class="icon-chevron-left"></i>
          </div>
          <div class="settings-item" onclick="window.SettingsModule.doEncryptedBackup()">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:var(--emerald-light)">🔐</div>
              <div>
                <div class="settings-item-label">پشتیبان رمزنگاری‌شده</div>
                <div class="settings-item-desc">دانلود فایل رمز شده با AES-256</div>
              </div>
            </div>
            <i class="icon-chevron-left"></i>
          </div>
          <div class="settings-item" onclick="window.SettingsModule.importBackup()">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:var(--emerald-light)">⬆️</div>
              <div>
                <div class="settings-item-label">بازیابی از فایل</div>
                <div class="settings-item-desc">بارگذاری فایل پشتیبان JSON یا رمز شده</div>
              </div>
            </div>
            <i class="icon-chevron-left"></i>
          </div>
          <div class="settings-item" onclick="window.SettingsModule.openEmailBackup()">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:var(--orange-light)">📧</div>
              <div>
                <div class="settings-item-label">ارسال پشتیبان به ایمیل</div>
                <div class="settings-item-desc">${backupEmail || 'تنظیم نشده'}</div>
              </div>
            </div>
            <i class="icon-chevron-left"></i>
          </div>
          <div class="settings-item">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:var(--violet-light)">💾</div>
              <div>
                <div class="settings-item-label">فضای استفاده‌شده</div>
                <div class="settings-item-desc">${storageUsed} KB از حافظه مرورگر</div>
              </div>
            </div>
            <div style="font-size:0.8rem;font-weight:700;color:var(--accent);font-family:var(--font-en)">${storageUsed} KB</div>
          </div>
        </div>

        <!-- Cloud Sync (Firebase) -->
        <div style="font-size:0.75rem;font-weight:700;color:var(--text-muted);margin:16px 0 8px;text-transform:uppercase;letter-spacing:1px">☁️ همگام‌سازی ابری</div>
        ${window.FirebaseSync ? window.FirebaseSync.renderSyncPanel() : '<div class="card" style="padding:16px;margin:0 16px 12px"><span style="font-size:0.8rem;color:var(--text-muted)">ماژول همگام‌سازی بارگذاری نشده</span></div>'}

        <!-- User Management (RBAC) -->
        <div style="font-size:0.75rem;font-weight:700;color:var(--text-muted);margin:16px 0 8px;text-transform:uppercase;letter-spacing:1px">کاربران و دسترسی</div>
        <div class="settings-group">
          ${window.AuthModule ? window.AuthModule.renderUserManagement() : ''}
        </div>

        <!-- AI Settings -->
        <div style="font-size:0.75rem;font-weight:700;color:var(--text-muted);margin:16px 0 8px;text-transform:uppercase;letter-spacing:1px">هوش مصنوعی</div>
        <div class="settings-group">
          <div class="settings-item" onclick="App.navigateTo('ai')">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:linear-gradient(135deg,#6366f122,#8b5cf622)">🤖</div>
              <div>
                <div class="settings-item-label">تنظیم OpenAI API Key</div>
                <div class="settings-item-desc">${apiKeySet ? '<span style="color:var(--emerald)">● متصل</span>' : '<span style="color:var(--rose)">○ متصل نشده</span>'}</div>
              </div>
            </div>
            <i class="icon-chevron-left"></i>
          </div>
        </div>

        <!-- Currency & Region -->
        <div style="font-size:0.75rem;font-weight:700;color:var(--text-muted);margin:16px 0 8px;text-transform:uppercase;letter-spacing:1px">منطقه و ارز</div>
        <div class="settings-group">
          <div class="settings-item">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:var(--amber-light)">💱</div>
              <div>
                <div class="settings-item-label">ارز پیش‌فرض</div>
                <div class="settings-item-desc">${company?.currency || 'AFN — افغانی'}</div>
              </div>
            </div>
            <div style="font-size:1.1rem;font-weight:800;color:var(--accent)">؋</div>
          </div>
        </div>

        <!-- Danger Zone -->
        <div style="font-size:0.75rem;font-weight:700;color:var(--rose);margin:16px 0 8px;text-transform:uppercase;letter-spacing:1px">ناحیه خطر</div>
        <div class="settings-group">
          <div class="settings-item" onclick="window.SettingsModule.resetCompanyData()">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:var(--rose-light)">⚠️</div>
              <div>
                <div class="settings-item-label" style="color:var(--rose)">پاک‌کردن داده‌های شرکت</div>
                <div class="settings-item-desc">حذف تمام داده‌های شرکت فعلی</div>
              </div>
            </div>
          </div>
          <div class="settings-item" onclick="window.SettingsModule.reseedData()">
            <div class="settings-item-left">
              <div class="settings-icon" style="background:var(--amber-light)">🔄</div>
              <div>
                <div class="settings-item-label">بازیابی داده‌های نمونه</div>
                <div class="settings-item-desc">بارگذاری مجدد داده‌های دمو</div>
              </div>
            </div>
          </div>
        </div>

        <!-- App Info -->
        <div class="card" style="text-align:center;margin-top:24px">
          <div style="font-size:2rem;margin-bottom:8px">
            <svg viewBox="0 0 40 40" fill="none" width="40" height="40" style="display:inline-block">
              <rect width="40" height="40" rx="10" fill="url(#settingsGrad)"/>
              <path d="M10 20 L20 10 L30 20 L20 30 Z" stroke="white" stroke-width="2" fill="none"/>
              <circle cx="20" cy="20" r="4" fill="white"/>
              <defs><linearGradient id="settingsGrad" x1="0" y1="0" x2="40" y2="40"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#8b5cf6"/></linearGradient></defs>
            </svg>
          </div>
          <div style="font-size:1rem;font-weight:800;background:var(--grad-aurora);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text">ERP Pro</div>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:4px">نسخه ۲.۰ — آفلاین، چند شرکتی، رمزنگاری</div>
          <div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px">ساخته شده با ❤️</div>
        </div>

        <div style="height:30px"></div>
      </div>

      <!-- Hidden file input for import -->
      <input type="file" id="backup-file-input" accept=".json,.enc" style="display:none" onchange="window.SettingsModule.doImport(this)"/>
    `;
  }

  function toggleTheme(isDark) {
    const theme = isDark ? 'dark' : 'light';
    document.body.className = `theme-${theme}`;
    DB.Settings.set('theme', theme);
    const icon = document.getElementById('theme-icon');
    if (icon) icon.className = isDark ? 'icon-sun' : 'icon-moon';
  }

  function doBackup() {
    DB.Backup.downloadJSON(cId);
    App.showToast('فایل پشتیبان دانلود شد', 'success');
  }

  // ---- Encrypted Backup (AES-256-GCM via Web Crypto API) ----
  async function doEncryptedBackup() {
    showModal('🔐 پشتیبان رمزنگاری‌شده', `
      <div style="text-align:center;margin-bottom:16px">
        <div style="font-size:2.5rem;margin-bottom:8px">🔐</div>
        <div style="font-size:0.85rem;color:var(--text-secondary)">لطفاً یک رمز عبور برای رمزنگاری انتخاب کنید</div>
      </div>
      <div class="form-group"><label>رمز عبور</label><input type="password" id="enc-pass" class="form-input" placeholder="حداقل ۶ کاراکتر"/></div>
      <div class="form-group"><label>تکرار رمز عبور</label><input type="password" id="enc-pass2" class="form-input" placeholder="تکرار رمز"/></div>
      <div style="font-size:0.7rem;color:var(--text-muted);margin-top:8px;padding:8px;background:var(--bg-elevated);border-radius:8px">
        ⚠️ این رمز را به خاطر بسپارید. بدون آن بازیابی غیر ممکن است.
      </div>
    `, async () => {
      const pass = document.getElementById('enc-pass').value;
      const pass2 = document.getElementById('enc-pass2').value;
      if (pass.length < 6) { App.showToast('رمز باید حداقل ۶ کاراکتر باشد', 'error'); return false; }
      if (pass !== pass2) { App.showToast('رمزها مطابقت ندارند', 'error'); return false; }
      try {
        const json = DB.Backup.export(cId);
        const encrypted = await encryptData(json, pass);
        const blob = new Blob([encrypted], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `erp_backup_encrypted_${new Date().toISOString().split('T')[0]}.enc`;
        a.click();
        URL.revokeObjectURL(url);
        App.showToast('پشتیبان رمزنگاری‌شده دانلود شد ✅', 'success');
      } catch (e) {
        App.showToast('خطا در رمزنگاری: ' + e.message, 'error');
        return false;
      }
      return true;
    });
  }

  async function encryptData(plaintext, password) {
    const enc = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial, { name: 'AES-GCM', length: 256 }, false, ['encrypt']
    );
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plaintext));
    const header = enc.encode('ERPPRO_ENC_V1\n');
    const result = new Uint8Array(header.length + salt.length + iv.length + encrypted.byteLength);
    result.set(header, 0);
    result.set(salt, header.length);
    result.set(iv, header.length + salt.length);
    result.set(new Uint8Array(encrypted), header.length + salt.length + iv.length);
    return result;
  }

  async function decryptData(buffer, password) {
    const enc = new TextEncoder();
    const dec = new TextDecoder();
    const headerLen = 'ERPPRO_ENC_V1\n'.length;
    const data = new Uint8Array(buffer);
    const headerStr = dec.decode(data.slice(0, headerLen));
    if (headerStr !== 'ERPPRO_ENC_V1\n') throw new Error('فرمت فایل نامعتبر');
    const salt = data.slice(headerLen, headerLen + 16);
    const iv = data.slice(headerLen + 16, headerLen + 28);
    const encrypted = data.slice(headerLen + 28);
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
    );
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, encrypted);
    return dec.decode(decrypted);
  }

  // ---- Email Backup ----
  function openEmailBackup() {
    const email = DB.Settings.get('backup_email') || '';
    showModal('📧 ارسال پشتیبان به ایمیل', `
      <div style="text-align:center;margin-bottom:16px">
        <div style="font-size:2.5rem;margin-bottom:8px">📧</div>
        <div style="font-size:0.85rem;color:var(--text-secondary)">آدرس ایمیل خود را وارد کنید</div>
      </div>
      <div class="form-group"><label>ایمیل</label><input type="email" id="backup-email" class="form-input" placeholder="example@mail.com" value="${email}"/></div>
      <div style="font-size:0.7rem;color:var(--text-muted);margin-top:8px;padding:8px;background:var(--bg-elevated);border-radius:8px">
        📌 پشتیبان به صورت فایل JSON پیوست ایمیل ارسال خواهد شد. لطفاً اپلیکیشن ایمیل خود را نصب داشته باشید.
      </div>
    `, () => {
      const emailVal = document.getElementById('backup-email').value.trim();
      if (!emailVal || !emailVal.includes('@')) { App.showToast('ایمیل معتبر وارد کنید', 'error'); return false; }
      DB.Settings.set('backup_email', emailVal);
      sendBackupViaEmail(emailVal);
      return true;
    });
  }

  function sendBackupViaEmail(email) {
    try {
      const jsonData = DB.Backup.export(cId);
      const encoded = encodeURIComponent(jsonData.substring(0, 1800));
      const subject = encodeURIComponent(`ERP Pro Backup — ${new Date().toLocaleDateString('fa-IR')}`);
      const body = encodeURIComponent(
        `پشتیبان سیستم ERP Pro\n` +
        `تاریخ: ${new Date().toLocaleDateString('fa-IR')}\n` +
        `شرکت: ${DB.Companies.getById(cId)?.name || ''}\n\n` +
        `⚠️ فایل پشتیبان کامل در کلیپ‌بورد شما کپی شده است.\n` +
        `لطفاً آن را به صورت فایل .json ذخیره کنید.\n\n` +
        `حجم: ${Math.round(jsonData.length / 1024)} KB`
      );
      // Copy backup to clipboard
      navigator.clipboard.writeText(jsonData).then(() => {
        App.showToast('پشتیبان در کلیپ‌بورد کپی شد', 'info');
      }).catch(() => { });
      // Open email client via mailto
      window.open(`mailto:${email}?subject=${subject}&body=${body}`, '_self');
      App.showToast('اپلیکیشن ایمیل باز شد — لطفاً فایل پشتیبان را پیوست کنید', 'success');
      // Also download the file for attachment
      DB.Backup.downloadJSON(cId);
    } catch (e) {
      App.showToast('خطا: ' + e.message, 'error');
    }
  }

  function importBackup() {
    document.getElementById('backup-file-input')?.click();
  }

  function doImport(input) {
    const file = input.files[0];
    if (!file) return;
    const isEncrypted = file.name.endsWith('.enc');

    if (isEncrypted) {
      showModal('🔐 بازیابی فایل رمز شده', `
        <div style="text-align:center;margin-bottom:16px">
          <div style="font-size:2.5rem;margin-bottom:8px">🔓</div>
          <div style="font-size:0.85rem;color:var(--text-secondary)">رمز عبور خود را وارد کنید</div>
        </div>
        <div class="form-group"><label>رمز عبور</label><input type="password" id="dec-pass" class="form-input" placeholder="رمز عبور"/></div>
      `, async () => {
        const pass = document.getElementById('dec-pass').value;
        if (!pass) { App.showToast('رمز عبور را وارد کنید', 'error'); return false; }
        const reader = new FileReader();
        reader.onload = async (e) => {
          try {
            const decrypted = await decryptData(e.target.result, pass);
            const result = DB.Backup.import(decrypted);
            if (result) {
              App.showToast('داده‌ها بازیابی شدند ✅', 'success');
              setTimeout(() => location.reload(), 1500);
            } else {
              App.showToast('خطا در بازیابی', 'error');
            }
          } catch (err) {
            App.showToast('رمز عبور اشتباه یا فایل خراب است', 'error');
          }
        };
        reader.readAsArrayBuffer(file);
        return true;
      });
    } else {
      const reader = new FileReader();
      reader.onload = e => {
        const result = DB.Backup.import(e.target.result);
        if (result) {
          App.showToast('داده‌ها بازیابی شدند ✅', 'success');
          setTimeout(() => location.reload(), 1500);
        } else {
          App.showToast('خطا در بازیابی فایل', 'error');
        }
      };
      reader.readAsText(file);
    }
  }

  function resetCompanyData() {
    showModal('⚠️ هشدار', `
      <div style="text-align:center;padding:16px">
        <div style="font-size:3rem;margin-bottom:12px">⚠️</div>
        <div style="font-size:1rem;font-weight:700;color:var(--rose)">پاک‌کردن تمام داده‌های شرکت</div>
        <div style="font-size:0.85rem;color:var(--text-secondary);margin-top:8px">این عمل غیرقابل بازگشت است. همه فاکتورها، تراکنش‌ها، کارمندان و...</div>
        <div style="margin-top:16px">
          <button class="btn-danger full-width" onclick="window.SettingsModule.confirmReset()">تایید - پاک‌کردن همه</button>
        </div>
      </div>
    `, null);
  }

  function confirmReset() {
    const tables = ['accounts', 'journals', 'invoices', 'checks', 'cash_accounts', 'transactions',
      'products', 'stock_moves', 'equipment', 'boms', 'warehouses',
      'customers', 'leads', 'interactions', 'campaigns', 'sales_orders',
      'employees', 'attendance', 'leaves', 'tasks', 'daily_reports', 'payrolls', 'advances', 'shifts'];
    tables.forEach(t => DB._set(t, [], cId));
    closeModal();
    App.showToast('داده‌ها پاک شدند', 'success');
    App.refresh();
  }

  function reseedData() {
    DB.seedDemoData(cId);
    App.showToast('داده‌های نمونه بارگذاری شدند', 'success');
    App.refresh();
  }

  function openEditCompany() {
    const co = DB.Companies.getById(cId);
    if (!co) return;
    showModal('ویرایش شرکت', `
      <div class="form-group"><label>نام شرکت</label><input type="text" id="edit-co-name" class="form-input" value="${co.name}"/></div>
      <div class="form-group">
        <label>نوع کسب‌وکار</label>
        <select id="edit-co-type" class="form-select">
          <option value="trading" ${co.type === 'trading' ? 'selected' : ''}>بازرگانی</option>
          <option value="manufacturing" ${co.type === 'manufacturing' ? 'selected' : ''}>تولیدی</option>
          <option value="services" ${co.type === 'services' ? 'selected' : ''}>خدماتی</option>
          <option value="digital" ${co.type === 'digital' ? 'selected' : ''}>دیجیتال</option>
          <option value="retail" ${co.type === 'retail' ? 'selected' : ''}>خرده‌فروشی</option>
        </select>
      </div>
    `, () => {
      const name = document.getElementById('edit-co-name').value.trim();
      if (!name) { App.showToast('نام را وارد کنید', 'error'); return false; }
      DB.Companies.update(cId, { name, type: document.getElementById('edit-co-type').value });
      App.showToast('اطلاعات شرکت به‌روز شد', 'success');
      return true;
    });
  }

  function getStorageSize() {
    let total = 0;
    for (let key in localStorage) {
      if (key.startsWith('erp_pro_')) {
        total += (localStorage[key].length || 0) * 2;
      }
    }
    return Math.round(total / 1024);
  }

  // Public API
  pub.render = render;
  pub.toggleTheme = toggleTheme;
  pub.doBackup = doBackup;
  pub.doEncryptedBackup = doEncryptedBackup;
  pub.importBackup = importBackup;
  pub.doImport = doImport;
  pub.openEmailBackup = openEmailBackup;
  pub.resetCompanyData = resetCompanyData;
  pub.confirmReset = confirmReset;
  pub.reseedData = reseedData;
  pub.openEditCompany = openEditCompany;

  return pub;
})();
