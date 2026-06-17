import {
  loadState,
  saveState,
  loadSettings,
  saveSettings,
  uid,
  today,
  nowString,
  money,
  numberValue,
  intValue,
  invoiceTotal,
  invoiceRemaining,
  dateInRange,
  exportBackup,
  importBackupText,
  collections,
} from './data/store.js';
import { tr, languageOptions, dirForLanguage } from './translations.js';
import { FirebaseSmartSync, hasFirebaseConfig, getFirebaseConfigStatus } from './firebaseSmartSync.js';
import { BRANDING } from './config/branding.js';

const managerIcons = {
  customers: '👥', inventory: '📦', debts: '💰', maintenance: '🛠️', suppliers: '🚚', invoices: '📑', returns: '↩️', stockMovements: '🔁', purchases: '🛒', expenses: '💸', dailyClosings: '📆', notes: '📝', trash: '🗑️',
};
const managerColors = {
  customers: '#1976d2', inventory: '#009688', debts: '#b73640', maintenance: '#ef6c00', suppliers: '#54606e', invoices: '#3f51b5', returns: '#795548', stockMovements: '#006064', purchases: '#6d4c41', expenses: '#d84315', dailyClosings: '#5e35b1', notes: '#7e57c2', trash: '#795548',
};

export class AllOpticsApp {
  constructor(root) {
    this.root = root;
    this.state = loadState();
    this.settings = loadSettings();
    this.screen = 'home';
    this.stack = [];
    this.recordsTab = 'customers';
    this.search = '';
    this.globalSearch = '';
    this.selectedManager = 'customers';
    this.editingId = null;
    this.cart = [];
    this.lastInvoice = null;
    this.message = '';
    this.dateFilter = { from: '', to: '' };
    this.confirmDialog = null;
    this.customerDetailsOpen = false;
    this.eyeExamCollector = null;
    this.syncStatus = { connected: false, message: '' };
    this.quickEditMode = false;
    this.longPressTimer = null;
    this.longPressTriggered = false;
    this.homeTapTimes = [];
    this.barcodeAutoTimer = null;
    this.pendingRenderTimer = null;
    this.calcHistory = this.state.calculatorHistory || [];
    this.smartSync = new FirebaseSmartSync({
      getState: () => this.state,
      setState: (state) => { this.state = state; this.persist(false); this.render(); },
      getSettings: () => this.settings,
      setSettings: (settings, meta = {}) => { this.settings = { ...this.settings, ...settings }; this.applySettings(); this.persist(false); if (!meta.fromFirebase) this.syncAppSettings(); this.render(); },
      onStatus: (status) => { this.syncStatus = status; this.toast(status.message || 'Firebase'); this.render(); },
      onDelta: (delta) => { if (delta.collection !== 'appSettings') this.toast(`Sync: ${delta.collection} / ${delta.type}`); },
    });
  }

  start() {
    this.applySettings();
    this.root.addEventListener('click', (e) => this.handleClick(e));
    this.root.addEventListener('input', (e) => this.handleInput(e));
    this.root.addEventListener('submit', (e) => this.handleSubmit(e));
    this.root.addEventListener('change', (e) => this.handleChange(e));
    this.root.addEventListener('keydown', (e) => this.handleKeyDown(e));
    this.root.addEventListener('pointerdown', (e) => this.handlePointerDown(e));
    this.root.addEventListener('pointerup', () => this.cancelLongPress());
    this.root.addEventListener('pointercancel', () => this.cancelLongPress());
    this.root.addEventListener('pointerleave', () => this.cancelLongPress());
    window.addEventListener('online', () => { this.flushPendingDeletes(); this.flushPendingSync(); this.syncAppSettings(); });
    this.render();
    this.restoreManagerSession();
  }

  async restoreManagerSession() {
    if (!this.settings.managerMode) return;

    try {
      const user = await this.smartSync.restoreSession();
      if (!user) return;

      const activeCollections = Array.isArray(this.settings.activeSyncCollections) && this.settings.activeSyncCollections.length
        ? this.settings.activeSyncCollections
        : [...collections];

      this.settings.managerMode = true;
      this.settings.activeSyncCollections = activeCollections;
      this.smartSync.startAllCollections(activeCollections);
      this.persist(false);
      await this.flushPendingDeletes();
      await this.flushPendingSync();
      this.render();
    } catch (err) {
      this.toast(err.message || 'تعذر استرجاع وضع المدير');
    }
  }

  t(key) { return tr(this.settings.language, key); }

  applySettings() {
    this.settings.direction = dirForLanguage(this.settings.language);
    document.documentElement.lang = this.settings.language;
    document.documentElement.dir = this.settings.direction;
    document.documentElement.style.setProperty('--primary', this.settings.primaryColor || '#1976d2');
    document.body.classList.toggle('dark', this.settings.theme === 'dark');
    document.body.classList.toggle('big-text', Boolean(this.settings.bigText));
    document.body.classList.toggle('compact-view', Boolean(this.settings.compactView));
    document.body.classList.toggle('desktop-mode', this.settings.layoutMode === 'desktop');
  }

  persist(push = true, collectionName = null, item = null) {
    saveState(this.state);
    saveSettings(this.settings);
    if (push && collectionName && item) {
      item.updatedAtMillis = Date.now();
      item.updatedAt = item.updatedAt || nowString();
      if (this.syncStatus.connected) {
        this.smartSync.pushOne(collectionName, item).catch((err) => {
          this.queueSync(collectionName, item.id);
          this.toast(err.message);
        });
      } else {
        this.queueSync(collectionName, item.id);
      }
    }
  }

  syncAppSettings() {
    if (!this.syncStatus.connected) return;
    this.smartSync.pushAppSettings(this.settings).catch((err) => this.toast(err.message));
  }

  toast(message) {
    this.message = message || '';
    if (message) setTimeout(() => { if (this.message === message) { this.message = ''; this.render(); } }, 2600);
  }

  navigate(screen, options = {}) {
    if (!options.replace && this.screen !== screen) this.stack.push(this.screen);
    this.screen = screen;
    if (options.recordsTab) this.recordsTab = options.recordsTab;
    if (options.manager) this.selectedManager = options.manager;
    if (options.editingId !== undefined) this.editingId = options.editingId;
    this.search = '';
    this.render();
  }

  back() {
    this.screen = this.stack.pop() || 'home';
    this.editingId = null;
    this.render();
  }

  screenTitle() {
    if (this.screen === 'home') return BRANDING.appName || this.t('app_name');
    const map = {
      home: 'app_name', records: 'records', pos: 'sale', more: 'more', customer_form: this.editingId ? 'edit_customer' : 'add_customer', inventory_form: this.editingId ? 'edit_inventory' : 'add_inventory', debt_form: 'add_debt', maintenance_form: 'add_maintenance', reports: 'reports', sales_center: 'sales_center', general_management: 'general_management', system_center: 'system_center', settings_center: 'settings_center', about: 'about', calculator: 'calculator', notes_screen: 'app_notes', global_search: 'global_search', backup: 'backup', security: 'security', firebase_hidden: 'firebase_settings', appearance: 'appearance', language: 'language', close_center: 'closing', invoices: 'invoices', expenses: 'expenses', stock_movements: 'stock_movements', trash: 'trash', manager_home: this.managerTitle(this.selectedManager), manager_content: this.managerTitle(this.selectedManager),
    };
    return this.t(map[this.screen] || 'app_name');
  }

  render() {
    this.applySettings();
    this.eyeExamCollector = null;
    this.root.innerHTML = `
      <div class="phone-shell">
        <header class="app-header">
          ${this.screen !== 'home' ? `<button class="round-back" data-action="back">›</button>` : '<span></span>'}
          <h1>${this.escape(this.screenTitle())}</h1>
          <div class="header-actions"><button class="mode-toggle" data-action="toggle-layout-mode" title="وضع الكمبيوتر / الموبايل">${this.settings.layoutMode === 'desktop' ? '📱' : '💻'}</button><span class="sync-pill ${this.syncStatus.connected ? 'on' : ''}">${this.syncStatus.connected ? '●' : '○'}</span></div>
        </header>
        <main class="content" id="content">${this.renderScreen()}</main>
        <nav class="bottom-nav">
          ${this.navButton('home', '⌂', 'home')}
          ${this.navButton('records', '👥', 'records')}
          ${this.navButton('pos', '🧾', 'sale')}
          ${this.navButton('more', '☰', 'more')}
        </nav>
        ${this.message ? `<div class="toast">${this.escape(this.message)}</div>` : ''}
        ${this.renderConfirmDialog()}
      </div>
    `;
    this.afterRender();
  }

  navButton(screen, icon, labelKey) {
    const active = screen === this.screen || (screen === 'records' && ['customer_form', 'inventory_form'].includes(this.screen)) || (screen === 'pos' && this.screen === 'pos') || (screen === 'more' && !['home', 'records', 'customer_form', 'inventory_form', 'pos'].includes(this.screen));
    return `<button class="nav-item ${active ? 'active' : ''}" data-screen="${screen}"><span>${icon}</span><b>${this.t(labelKey)}</b></button>`;
  }

  renderScreen() {
    switch (this.screen) {
      case 'home': return this.renderHome();
      case 'records': return this.renderRecords();
      case 'customer_form': return this.renderCustomerForm();
      case 'inventory_form': return this.renderInventoryForm();
      case 'debt_form': return this.renderDebtForm();
      case 'maintenance_form': return this.renderMaintenanceForm();
      case 'pos': return this.renderPos();
      case 'more': return this.renderMore();
      case 'reports': return this.renderReports();
      case 'sales_center': return this.renderSalesCenter();
      case 'general_management': return this.renderGeneralManagement();
      case 'manager_home': return this.renderManagerHome();
      case 'manager_content': return this.renderManagerContent();
      case 'system_center': return this.renderSystemCenter();
      case 'settings_center': return this.renderSettingsCenter();
      case 'about': return this.renderAbout();
      case 'calculator': return this.renderCalculator();
      case 'notes_screen': return this.renderNotes();
      case 'global_search': return this.renderGlobalSearch();
      case 'backup': return this.renderBackup();
      case 'security': return this.renderSecurity();
      case 'firebase_hidden': return this.renderFirebase();
      case 'appearance': return this.renderAppearance();
      case 'language': return this.renderLanguage();
      case 'close_center': return this.renderCloseCenter();
      case 'invoices': return this.renderInvoices();
      case 'expenses': return this.renderExpenses();
      case 'stock_movements': return this.renderStockMovements();
      case 'trash': return this.renderTrash();
      default: return this.renderHome();
    }
  }

  renderHome() {
    const quick = this.state.quickShortcuts || [];
    return `
      ${this.card(`<h2>${this.t('today_overview')}</h2>${this.renderStatGrid()}`)}
      <h2 class="section-heading">${this.t('quick_add')}</h2>
      <div class="quick-grid ${this.quickEditMode ? 'editing' : ''}">${quick.map((key) => this.quickCard(key)).join('')}</div>
      <div class="hint center">${this.quickEditMode ? 'وضع الحذف مفعل: اضغط على أي إضافة سريعة لحذفها، أو اضغط الرئيسية من الشريط السفلي لإغلاق الوضع.' : this.t('quick_edit_hint')}</div>
      ${this.card(`<h2>${this.t('alerts')}</h2><p>• ${this.t('expenses')}: ${money(this.totalExpenses())}</p><p>• ${this.t('debts')}: ${this.state.debts.length}</p><p>• ${this.t('maintenance')}: ${this.state.maintenance.length}</p><p>• ${this.t('local_save')}</p>`)}
    `;
  }

  renderStatGrid() {
    return `<div class="stat-grid">
      ${this.stat(this.t('inventory'), this.state.inventory.length)}
      ${this.stat(this.t('customers'), this.state.customers.length)}
      ${this.stat(this.t('debts'), this.state.debts.length)}
      ${this.stat(this.t('expenses'), money(this.totalExpenses()))}
    </div>`;
  }

  renderRecords() {
    return `
      <div class="tabs two">
        <button class="tab ${this.recordsTab === 'inventory' ? 'active' : ''}" data-tab="inventory">▣ ${this.t('inventory')}</button>
        <button class="tab ${this.recordsTab === 'customers' ? 'active' : ''}" data-tab="customers">👥 ${this.t('customers')}</button>
      </div>
      ${this.recordsTab === 'inventory' ? this.renderInventoryList() : this.renderCustomerList()}
    `;
  }

  renderCustomerList() {
    const list = this.filteredCustomers();
    return `
      <button class="primary wide" data-open-form="customer_form">+ ${this.t('add_customer')}</button>
      <input class="search" data-search="customers" placeholder="${this.t('search_customers')}" value="${this.escapeAttr(this.search)}" />
      ${this.card(`<h2>${this.t('customer_summary')}</h2><p>${this.t('customers')}: ${this.state.customers.length}</p><p>VIP: ${this.state.customers.filter((c) => c.category === 'VIP').length}</p><p>${this.t('exams')}: ${this.state.customers.reduce((s, c) => s + (c.exams?.length || 0), 0)}</p>`)}
      ${list.length ? list.map((c) => this.customerCard(c)).join('') : this.empty(this.t('no_customers'))}
    `;
  }

  customerCard(c) {
    const exams = c.exams || [];
    const oldExam = exams[0];
    const latest = exams[exams.length - 1];
    return this.card(`
      <h2>${c.pinned ? '📌 ' : ''}${this.escape(c.name || this.t('not_set'))}</h2>
      <p>${this.t('phone')}: ${this.escape(c.phone || this.t('not_set'))}</p>
      <p>${this.t('category')}: ${this.escape(c.category || this.t('normal'))}</p>
      <p>${this.t('birthday')}: ${this.escape(c.birthday || this.t('not_set'))}</p>
      ${oldExam ? `<p>${this.t('old_exam')}: ${this.escape(this.examOneLine(oldExam))}</p>` : ''}
      ${latest && latest !== oldExam ? `<p class="primary-text">${this.t('new_exam')}: ${this.escape(this.examOneLine(latest))}</p>` : ''}
      <div class="actions three">
        <button data-edit-customer="${c.id}">✏️ ${this.t('edit')}</button>
        <button data-pin-customer="${c.id}">📌 ${c.pinned ? this.t('unpin_note') : this.t('pin_note')}</button>
        <button class="danger" data-delete-customer="${c.id}">🗑️ ${this.t('delete')}</button>
      </div>
    `);
  }

  renderInventoryList() {
    const list = this.filteredInventory();
    return `
      <button class="primary wide" data-open-form="inventory_form">+ ${this.t('add_inventory')}</button>
      <input class="search" data-search="inventory" placeholder="${this.t('search_inventory')}" value="${this.escapeAttr(this.search)}" />
      ${this.card(`<h2>${this.t('inventory_summary')}</h2><p>${this.t('inventory')}: ${this.state.inventory.length}</p><p>${this.t('value')}: ${money(this.state.inventory.reduce((s, i) => s + this.quantityForValue(i) * Number(i.sellPrice || 0), 0))}</p>`)}
      ${list.length ? list.map((i) => this.inventoryCard(i)).join('') : this.empty(this.t('no_inventory'))}
    `;
  }

  inventoryCard(i) {
    return this.card(`
      <h2>${i.pinned ? '📌 ' : ''}${this.escape(i.name || this.t('not_set'))}</h2>
      <p>${this.t('type')}: ${this.escape(i.type || this.t('not_set'))} | ${this.t('company')}: ${this.escape(i.company || this.t('not_set'))}</p>
      <p>${this.t('quantity')}: ${this.displayQuantity(i)}</p>
      <p>${this.t('buy_price')}: ${money(i.buyPrice)} | ${this.t('sell_price')}: ${money(i.sellPrice)}</p>
      <p>${this.t('location')}: ${this.escape(i.location || this.t('not_set'))} | ${this.t('barcode')}: ${this.escape(i.barcode || '')}</p>
      <div class="actions three">
        <button data-edit-inventory="${i.id}">✏️ ${this.t('edit')}</button>
        <button data-pin-inventory="${i.id}">📌 ${i.pinned ? this.t('unpin_note') : this.t('pin_note')}</button>
        <button class="danger" data-delete-inventory="${i.id}">🗑️ ${this.t('delete')}</button>
      </div>
    `);
  }

  renderCustomerForm() {
    const c = this.editingId ? this.state.customers.find((x) => x.id === this.editingId) : null;
    return this.card(`
      <form id="customerForm">
        <input name="name" placeholder="${this.t('name')}" value="${this.escapeAttr(c?.name || '')}" required />
        <input name="phone" placeholder="${this.t('phone')}" value="${this.escapeAttr(c?.phone || '')}" />
        <input name="address" placeholder="${this.t('address')}" value="${this.escapeAttr(c?.address || '')}" />
        <textarea name="notes" placeholder="${this.t('notes')}">${this.escape(c?.notes || '')}</textarea>
        <label>${this.t('birthday')}</label>
        <input name="birthday" type="date" value="${this.escapeAttr(c?.birthday || '')}" />
        <label>${this.t('category')}</label>
        <select name="category">
          ${[this.t('normal'), 'VIP', this.t('gold'), this.t('silver'), this.t('has_debt'), this.t('follow_up')].map((x) => `<option ${x === (c?.category || this.t('normal')) ? 'selected' : ''}>${x}</option>`).join('')}
        </select>
        <div id="eyeExamMount" data-customer-id="${c?.id || ''}"></div>
        <button class="primary wide" type="submit">${this.t('save_customer')}</button>
      </form>
    `);
  }

  async loadEyeExamSection() {
    const mount = this.root.querySelector('#eyeExamMount');
    if (!mount) return;
    try {
      const dynamicImport = new Function('path', 'return import(path)');
      const mod = await dynamicImport('/features/eye-exams/EyeExamSection.js');
      if (mod.ENABLED === false || typeof mod.renderEyeExamSection !== 'function') return;
      const customer = this.editingId ? this.state.customers.find((x) => x.id === this.editingId) : null;
      this.eyeExamCollector = mod.renderEyeExamSection(mount, customer || {}, {
        uid,
        emptyExam: () => ({ id: uid('exam'), date: today(), odSph: '', odCyl: '', odAxis: '', osSph: '', osCyl: '', osAxis: '', note: '' }),
      });
    } catch {
      mount.innerHTML = '';
      this.eyeExamCollector = null;
    }
  }

  renderInventoryForm() {
    const i = this.editingId ? this.state.inventory.find((x) => x.id === this.editingId) : null;
    return this.card(`
      <form id="inventoryForm">
        <label>${this.t('product_name')}</label><input name="name" placeholder="${this.t('product_name')}" value="${this.escapeAttr(i?.name || '')}" required />
        <label>${this.t('barcode')}</label><input name="barcode" placeholder="${this.t('barcode')}" value="${this.escapeAttr(i?.barcode || '')}" />
        <label>${this.t('type')}</label><input name="type" placeholder="${this.t('type')} / ${this.t('custom_type')}" value="${this.escapeAttr(i?.type || '')}" />
        <label>${this.t('company')}</label><input name="company" placeholder="${this.t('company')}" value="${this.escapeAttr(i?.company || '')}" />
        <div class="two-grid labelled-grid"><div><label>${this.t('quantity')}</label><input name="quantity" type="number" placeholder="${this.t('unlimited_if_empty')}" value="${i?.quantity ?? ''}" /></div><div><label>${this.t('location')}</label><input name="location" placeholder="${this.t('location')}" value="${this.escapeAttr(i?.location || '')}" /></div></div>
        <div class="two-grid labelled-grid"><div><label>${this.t('buy_price')}</label><input name="buyPrice" type="number" step="0.01" placeholder="${this.t('buy_price')}" value="${i?.buyPrice ?? ''}" /></div><div><label>${this.t('sell_price')}</label><input name="sellPrice" type="number" step="0.01" placeholder="${this.t('sell_price')}" value="${i?.sellPrice ?? ''}" /></div></div>
        <label>${this.t('notes')}</label><textarea name="notes" placeholder="${this.t('notes')}">${this.escape(i?.notes || '')}</textarea>
        <button class="primary wide" type="submit">${this.t('save_inventory')}</button>
      </form>
    `);
  }


  renderDebtForm() {
    return this.card(`
      <form id="debtForm">
        <label>${this.t('name')}</label><input name="customerName" placeholder="${this.t('name')}" required />
        <label>${this.t('phone')}</label><input name="phone" placeholder="${this.t('phone')}" />
        <label>${this.t('value')}</label><input name="amount" type="number" step="0.01" placeholder="${this.t('value')}" required />
        <label>${this.t('to_date')}</label><input name="date" type="date" value="${today()}" />
        <textarea name="note" placeholder="${this.t('notes')}"></textarea>
        <button class="primary wide" type="submit">${this.t('save')}</button>
      </form>
    `);
  }

  renderMaintenanceForm() {
    return this.card(`
      <form id="maintenanceForm">
        <label>${this.t('name')}</label><input name="customerName" placeholder="${this.t('name')}" required />
        <label>${this.t('phone')}</label><input name="phone" placeholder="${this.t('phone')}" />
        <label>${this.t('details')}</label><textarea name="problem" placeholder="${this.t('details')}"></textarea>
        <input name="date" type="date" value="${today()}" />
        <button class="primary wide" type="submit">${this.t('save')}</button>
      </form>
    `);
  }

  renderPos() {
    return this.settings.layoutMode === 'desktop' ? this.renderPosDesktop() : this.renderPosMobile();
  }

  renderPosMobile() {
    const subtotal = this.cartSubtotal();
    return `
      ${this.card(`<h2>🧾 ${this.t('sale')}</h2><p>${this.t('pos_desc')}</p>`)}
      <input class="search barcode-input" id="barcodeQuick" placeholder="${this.t('product_barcode')}" autocomplete="off" inputmode="text" />
      <h2 class="section-heading">${this.t('sale_return_cart')}</h2>
      ${this.card(this.cart.length ? this.renderCartLines('mobile') : this.t('empty_cart'))}
      ${this.card(`
        <form id="completeSaleForm">
          ${this.renderCustomerSaleFields()}
          <button type="button" class="primary small-wide" data-action="toggle-customer-details">▼ ${this.t('show_customer_details')}</button>
          <h2>${this.t('invoice_discount')}</h2>
          <input name="percentDiscount" data-pos-live type="number" step="0.01" placeholder="${this.t('percent_discount')}" />
          <input name="amountDiscount" data-pos-live type="number" step="0.01" placeholder="${this.t('amount_discount')}" />
          <input name="paid" data-pos-live type="number" step="0.01" placeholder="${this.t('partial_payment')}" />
          <textarea name="note" placeholder="${this.t('notes')}"></textarea>
          <div class="cashier-totals">
            <div><span>${this.t('subtotal_before_discount')}</span><b data-pos-subtotal>${money(subtotal)}</b></div>
            <div><span>${this.t('discount')}</span><b data-pos-discount>0</b></div>
            <div class="primary-line"><span>${this.t('total_after_discount')}</span><b data-pos-total>${money(subtotal)}</b></div>
            <div><span>${this.t('paid')}</span><b data-pos-paid>0</b></div>
            <div class="danger-line"><span>${this.t('remaining')}</span><b data-pos-remaining>${money(subtotal)}</b></div>
          </div>
          <div class="actions two"><button class="primary" type="submit">💵 ${this.t('complete_sale')}</button><button type="button" class="primary" data-action="clear-cart">🧹 ${this.t('empty_cart')}</button></div>
        </form>
      `)}
    `;
  }

  renderPosDesktop() {
    const products = this.state.inventory;
    const subtotal = this.cartSubtotal();
    return `
      <section class="pos-kiosk" dir="${this.settings.direction}">
        <div class="pos-kiosk-top">
          <div class="pos-kiosk-title"><b>🧾 ${this.t('cashier_mode')}</b><span>${this.t('cashier_scan_hint')}</span></div>
          <input class="cashier-barcode" id="cashierBarcode" placeholder="${this.t('barcode_or_name')}" autocomplete="off" inputmode="text" />
          <div class="scan-status">${this.t('auto_add_enabled')}</div>
        </div>
        <div class="pos-kiosk-grid">
          <div class="pos-kiosk-cart">
            <div class="panel-head"><h2>🛒 ${this.t('sale_return_cart')}</h2><button class="mini-btn danger" data-action="clear-cart">🧹 ${this.t('empty_cart')}</button></div>
            <div class="cart-table-wrap">${this.cart.length ? this.renderCartTable() : `<div class="empty">${this.t('empty_cart')}</div>`}</div>
          </div>
          <div class="pos-kiosk-products">
            <h2>📦 ${this.t('quick_products')}</h2>
            <div class="product-search-hint">${this.t('click_product_add')}</div>
            <div class="pos-products-list kiosk-products">
              ${products.slice(0, 30).map((prod) => `<button class="product-tile" data-add-product="${prod.id}"><b>${this.escape(prod.name)}</b><span>${money(prod.sellPrice)}</span><small>${this.t('quantity')}: ${this.displayQuantity(prod)}</small><small>${this.escape(prod.barcode || '-')}</small></button>`).join('') || this.empty(this.t('no_inventory'))}
            </div>
          </div>
          <form id="completeSaleForm" class="pos-kiosk-payment">
            <h2>💵 ${this.t('payment_invoice')}</h2>
            ${this.renderCustomerSaleFields()}
            <button type="button" class="primary small-wide" data-action="toggle-customer-details">▼ ${this.t('show_customer_details')}</button>
            <div class="two-grid compact"><input name="percentDiscount" data-pos-live type="number" step="0.01" placeholder="${this.t('percent_discount')}" /><input name="amountDiscount" data-pos-live type="number" step="0.01" placeholder="${this.t('amount_discount')}" /></div>
            <input name="paid" data-pos-live type="number" step="0.01" placeholder="${this.t('partial_payment')}" />
            <textarea name="note" placeholder="${this.t('notes')}" rows="2"></textarea>
            <div class="cashier-totals compact-totals">
              <div><span>${this.t('subtotal_before_discount')}</span><b data-pos-subtotal>${money(subtotal)}</b></div>
              <div><span>${this.t('discount')}</span><b data-pos-discount>0</b></div>
              <div class="primary-line"><span>${this.t('total_after_discount')}</span><b data-pos-total>${money(subtotal)}</b></div>
              <div><span>${this.t('paid')}</span><b data-pos-paid>0</b></div>
              <div class="danger-line"><span>${this.t('remaining')}</span><b data-pos-remaining>${money(subtotal)}</b></div>
            </div>
            <div class="actions two compact-actions"><button class="primary" type="submit">💵 ${this.t('complete_sale')}</button><button type="button" class="primary" data-action="print-current-invoice">🖨️ ${this.t('print')}</button></div>
          </form>
        </div>
      </section>
    `;
  }

  renderCustomerSaleFields() {
    const categories = [this.t('normal'), 'VIP', this.t('gold'), this.t('silver'), this.t('has_debt'), this.t('follow_up')];
    return `
      <label>${this.t('optional_customer')}</label>
      <input name="customerName" list="customerNames" placeholder="${this.t('optional_customer')}" autocomplete="off" />
      <datalist id="customerNames">${this.state.customers.map((c) => `<option value="${this.escapeAttr(c.name)}"></option>`).join('')}</datalist>
      <div class="customer-extra ${this.customerDetailsOpen ? 'open' : ''}">
        <input name="customerPhone" placeholder="${this.t('phone')}" />
        <input name="customerBirthday" type="date" placeholder="${this.t('birthday')}" />
        <select name="customerCategory">${categories.map((c) => `<option>${this.escape(c)}</option>`).join('')}</select>
      </div>
    `;
  }

  renderMore() {
    const items = [
      ['global_search', this.t('global_search'), this.t('global_search_desc'), '🔎', '#009688'],
      ['calculator', this.t('calculator'), this.t('calculator_desc'), '🧮', '#455a64'],
      ['notes_screen', this.t('app_notes'), this.t('notes_desc'), '📝', '#7e57c2'],
      ['reports', this.t('reports'), this.t('reports_desc'), '▤', '#1976d2'],
      ['sales_center', this.t('sales_center'), this.t('sales_center_desc'), '💼', '#3f51b5'],
      ['general_management', this.t('general_management'), this.t('general_management_desc'), '⚙️', '#1976d2'],
      ['system_center', this.t('system_center'), this.t('system_center_desc'), '🛡️', '#5c6bc0'],
      ['settings_center', this.t('settings_center'), this.t('settings_center_desc'), '🎛️', '#b73640'],
      ['about', this.t('about'), this.t('about_desc'), 'ℹ️', '#54606e'],
    ];
    return `${items.map(([screen, title, desc, icon, color]) => this.colorCard(title, desc, icon, color, `data-screen="${screen}" data-quick-source="${screen}"`)).join('')}<div class="hint center">اضغط مطولًا على أي كرت لإضافته إلى الإضافات السريعة في الرئيسية.</div>`;
  }

  renderSalesCenter() {
    return [
      ['pos', this.t('sale'), this.t('pos_desc'), '🧾', '#2e7d32'],
      ['invoices', this.t('invoices'), this.t('invoice_management_desc'), '📑', '#3f51b5'],
      ['expenses', this.t('expenses'), this.t('expense_management_desc'), '💸', '#d84315'],
      ['stock_movements', this.t('stock_movements'), this.t('stock_movements_desc'), '🔁', '#006064'],
      ['close_center', this.t('closing'), this.t('daily_close_desc'), '📆', '#5e35b1'],
    ].map(([screen, title, desc, icon, color]) => this.colorCard(title, desc, icon, color, `data-screen="${screen}"`)).join('');
  }

  renderGeneralManagement() {
    return collections.map((kind) => this.managerCard(kind)).join('');
  }

  renderManagerHome() {
    const kind = this.selectedManager;
    return `
      ${this.card(`<h2>${this.managerTitle(kind)}</h2><p>${this.managerDesc(kind)}</p><p class="primary-text">${this.t('total')}: ${this.managerCount(kind)}</p>`)}
      <div class="quick-grid">
        ${this.actionCard(this.managerAddTitle(kind), '+', `data-manager-add="${kind}"`)}
        ${this.actionCard(this.t('view_content'), '▤', `data-screen="manager_content"`)}
      </div>
      ${this.card(`<h2>${this.t('export_management')}</h2>${this.exportButtons(this.managerTitle(kind), this.reportText(this.reportKindFromManager(kind)))}`)}
      ${this.card(`<h2>${this.t('management_tools')}</h2><p>${this.t('management_tools_desc')}</p>`)}
    `;
  }

  renderManagerContent() {
    const kind = this.selectedManager;
    return `
      <input class="search" data-search="global" placeholder="${this.t('search')}" value="${this.escapeAttr(this.globalSearch)}" />
      ${this.card(`<h2>${this.managerTitle(kind)}</h2><p>${this.t('total')}: ${this.managerCount(kind)}</p>${this.exportButtons(this.managerTitle(kind), this.reportText(this.reportKindFromManager(kind)))}`)}
      ${this.renderManagerList(kind)}
    `;
  }

  renderManagerList(kind) {
    if (kind === 'customers') return this.filteredCustomers(this.globalSearch).map((c) => this.customerCard(c)).join('') || this.empty(this.t('no_results'));
    if (kind === 'inventory') return this.filteredInventory(this.globalSearch).map((i) => this.inventoryCard(i)).join('') || this.empty(this.t('no_results'));
    const name = this.managerCollection(kind);
    const list = (this.state[name] || []).filter((item) => JSON.stringify(item).toLowerCase().includes((this.globalSearch || '').toLowerCase())).reverse();
    return list.map((item) => this.genericCard(name, item)).join('') || this.empty(this.t('no_results'));
  }

  renderReports() {
    const cards = [
      ['customers', this.t('customer_reports')], ['inventory', this.t('inventory_reports')], ['maintenance', this.t('maintenance_reports')], ['debts', this.t('debt_reports')], ['invoices', this.t('invoice_reports')], ['sales', this.t('sales_reports')], ['profit_raw', this.t('profit_raw_report')], ['profit', this.t('profit_normal_report')], ['expenses', this.t('expense_reports')], ['returns', this.t('return_reports')], ['stock_movements', this.t('stock_movement_management')],
    ];
    return `
      ${this.card(`<h2>🗓️ ${this.t('report_filter')}</h2><p>${this.t('filter_hint')}</p><label>${this.t('from_date')}</label><input type="date" data-date-filter="from" value="${this.dateFilter.from}" /><label>${this.t('to_date')}</label><input type="date" data-date-filter="to" value="${this.dateFilter.to}" />`)}
      ${cards.map(([kind, title]) => this.reportCard(kind, title)).join('')}
    `;
  }

  renderSystemCenter() {
    return `
      ${this.colorCard(this.t('backup'), this.t('backup_desc'), '☁️', '#5c6bc0', 'data-screen="backup"')}
      ${this.colorCard(this.t('security'), this.t('security_desc'), '🔐', '#2e7d32', 'data-screen="security"')}
      ${this.colorCard(this.t('firebase_settings'), this.t('firebase_settings_desc'), '🔥', '#f57c00', 'data-screen="firebase_hidden"')}
      ${this.card(`<h2>🖨️ ${this.t('printer_settings')}</h2><p>${this.t('printer_settings_desc')}</p><label class="switch-line"><span>${this.t('auto_print_after_sale')}</span><input type="checkbox" data-setting="autoPrintAfterSale" ${this.settings.autoPrintAfterSale ? 'checked' : ''}></label>`)}
    `;
  }

  renderSettingsCenter() {
    return `${this.colorCard(this.t('appearance'), this.t('appearance_desc'), '🎨', '#b73640', 'data-screen="appearance"')}${this.colorCard(this.t('language'), this.t('language_desc'), '🌐', '#ef6c00', 'data-screen="language"')}`;
  }

  renderAbout() {
    const abouts = [
      ['about_app_title', 'about_app_body', 'ℹ️'], ['about_sale_title', 'about_sale_body', '🧾'], ['about_records_title', 'about_records_body', '👥'], ['about_customers_title', 'about_customers_body', '👤'], ['about_content_title', 'about_content_body', '▤'], ['about_returns_title', 'about_returns_body', '↩️'],
    ];
    return `${this.card(`<h2>ℹ️ ${this.t('about')}</h2><p>${this.t('about_desc')}</p><p class="hint">اضغط مرتين على عنوان حول التطبيق لإضافة كرت جديد.</p>`)}${abouts.map(([title, body, icon]) => this.card(`<h2>${icon} ${this.t(title)}</h2><p>${this.t(body)}</p>`)).join('')}`;
  }

  renderCalculator() {
    const scientific = this.settings.calculatorMode === 'scientific';
    const keys = scientific
      ? ['C','⌫','(',')','π','e','sin','cos','tan','log','ln','√','x²','^','%','÷','7','8','9','×','4','5','6','-','1','2','3','+','0','.','=']
      : ['C','⌫','%','÷','7','8','9','×','4','5','6','-','1','2','3','+','0','.','(',')','='];
    return this.card(`
      <div class="calc-head"><h2>🧮 ${this.t('calculator')}</h2><button class="primary" data-action="toggle-calculator-mode">${scientific ? 'حاسبة اعتيادية' : 'حاسبة علمية'}</button></div>
      <input id="calcInput" class="calc-display" data-calc-display placeholder="0" autocomplete="off" inputmode="decimal" />
      <div class="calc-result" id="calcResult">0</div>
      <div class="calc-grid ${scientific ? 'scientific' : ''}">
        ${keys.map((key) => `<button class="calc-key ${key === '=' ? 'equal' : ''}" data-calc-key="${key}">${key}</button>`).join('')}
      </div>
      <h2>سجل الحاسبة</h2>
      <div id="calcHistory" class="calc-history">${this.renderCalcHistory()}</div>
    `);
  }

  renderNotes() {
    return `
      ${this.card(`<form id="noteForm"><input name="title" placeholder="عنوان الملاحظة" required><textarea name="body" placeholder="${this.t('notes')}"></textarea><button class="primary wide">${this.t('save')}</button></form>`)}
      ${this.state.notes.slice().reverse().map((n) => this.card(`<h2>${this.escape(n.title)}</h2><p>${this.escape(n.body)}</p><div class="actions"><button class="danger" data-delete-note="${n.id}">${this.t('delete')}</button></div>`)).join('') || this.empty(this.t('no_results'))}
    `;
  }

  renderGlobalSearch() {
    const q = this.globalSearch.toLowerCase().trim();
    const results = [];
    if (q) {
      this.appSearchItems().forEach((item) => {
        if (item.text.toLowerCase().includes(q)) results.push({ type: 'static', item });
      });
      collections.forEach((name) => (this.state[name] || []).forEach((item) => {
        if (JSON.stringify(item).toLowerCase().includes(q)) results.push({ type: 'data', name, item });
      }));
    }
    return `<input class="search" data-search="global" placeholder="${this.t('global_search')}" value="${this.escapeAttr(this.globalSearch)}">
      ${!q ? this.card(`<h2>🔎 ${this.t('global_search')}</h2><p class="hint">اكتب اسم منتج، زبون، لغة، مظهر، Firebase، تقرير، أمان، أو أي قسم داخل الموقع.</p>`) : ''}
      ${q && results.length ? `<div class="unified-search-results">${results.slice(0, 80).map((r) => r.type === 'static' ? this.searchStaticCard(r.item) : this.searchDataCard(r.name, r.item)).join('')}</div>` : ''}
      ${q && !results.length ? this.empty(this.t('no_results')) : ''}`;
  }

  searchStaticCard(r) {
    return `<button class="search-result-card" ${r.attrs}><span class="search-icon" style="background:${r.color}">${r.icon}</span><b>${this.escape(r.title)}</b><small>${this.escape(r.desc)}</small></button>`;
  }

  searchDataCard(name, item) {
    const title = item.name || item.customerName || item.productName || item.title || item.number || item.invoiceNumber || this.collectionLabel(name);
    const desc = [this.collectionLabel(name), item.phone, item.barcode, item.date || item.dateTime, item.amount ? money(item.amount) : ''].filter(Boolean).join(' • ');
    return `<button class="search-result-card" data-search-open="${name}" data-search-id="${item.id || ''}"><span class="search-icon" style="background:#1976d2">🔎</span><b>${this.escape(title)}</b><small>${this.escape(desc)}</small></button>`;
  }

  appSearchItems() {
    const items = [
      ['language', this.t('language'), this.t('language_desc'), '🌐', '#ef6c00', 'data-screen="language"'],
      ['appearance', this.t('appearance'), this.t('appearance_desc'), '🎨', '#b73640', 'data-screen="appearance"'],
      ['firebase_hidden', this.t('firebase_settings'), this.t('firebase_settings_desc'), '🔥', '#f57c00', 'data-screen="firebase_hidden"'],
      ['reports', this.t('reports'), this.t('reports_desc'), '▤', '#1976d2', 'data-screen="reports"'],
      ['pos', this.t('sale'), this.t('pos_desc'), '🧾', '#2e7d32', 'data-screen="pos"'],
      ['invoices', this.t('invoices'), this.t('invoice_management_desc'), '📑', '#3f51b5', 'data-screen="invoices"'],
      ['backup', this.t('backup'), this.t('backup_desc'), '☁️', '#5c6bc0', 'data-screen="backup"'],
      ['security', this.t('security'), this.t('security_desc'), '🔐', '#2e7d32', 'data-screen="security"'],
      ['general_management', this.t('general_management'), this.t('general_management_desc'), '⚙️', '#1976d2', 'data-screen="general_management"'],
      ['calculator', this.t('calculator'), this.t('calculator_desc'), '🧮', '#455a64', 'data-screen="calculator"'],
      ['close_center', this.t('closing'), this.t('daily_close_desc'), '📆', '#5e35b1', 'data-screen="close_center"'],
      ['expenses', this.t('expenses'), this.t('expense_management_desc'), '💸', '#d84315', 'data-screen="expenses"'],
      ['stock_movements', this.t('stock_movements'), this.t('stock_movements_desc'), '🔁', '#006064', 'data-screen="stock_movements"'],
      ['customers', this.t('customer_management'), this.t('customer_management_desc'), '👥', '#1976d2', 'data-manager-kind="customers"'],
      ['inventory', this.t('inventory_management'), this.t('inventory_management_desc'), '📦', '#009688', 'data-manager-kind="inventory"'],
      ['debts', this.t('debt_management'), this.t('debt_management_desc'), '💰', '#b73640', 'data-manager-kind="debts"'],
    ];
    return items.map(([screen, title, desc, icon, color, attrs]) => ({ screen, title, desc, icon, color, attrs, text: `${screen} ${title} ${desc}` }));
  }

  renderBackup() {
    return this.card(`
      <h2>☁️ ${this.t('backup')}</h2>
      <button class="primary wide" data-action="export-backup">${this.t('backup_export')}</button>
      <label class="file-label">${this.t('backup_import')}<input type="file" accept=".json,application/json" data-import-backup hidden /></label>
    `);
  }

  renderSecurity() {
    return this.card(`
      <h2>🔐 ${this.t('security')}</h2>
      <p>${this.t('security_desc')}</p>
      <input id="securityEmail" type="email" placeholder="${this.t('email')}" value="${this.escapeAttr(this.settings.firebaseEmail || '')}" autocomplete="username" />
      <button class="primary wide" data-action="security-reset-password">${this.t('reset_password_email')}</button>
      <h2>${this.t('change_password')}</h2>
      <p>${this.t('change_password_desc')}</p>
      <input id="currentPassword" type="password" placeholder="${this.t('current_password')}" autocomplete="current-password" />
      <input id="newPassword" type="password" placeholder="${this.t('new_password')}" autocomplete="new-password" />
      <input id="confirmPassword" type="password" placeholder="${this.t('confirm_new_password')}" autocomplete="new-password" />
      <button class="primary wide" data-action="security-change-password">${this.t('change_password')}</button>
    `);
  }

  renderFirebase() {
    const status = getFirebaseConfigStatus();
    const configured = status.ok;
    const savedCfg = this.settings.firebaseConfig || {};
    const configKeys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
    const cfg = Object.fromEntries(configKeys.map((key) => [key, savedCfg[key] || status.config?.[key] || '']));
    const managerText = this.syncStatus.connected ? 'تم تفعيل وضع المدير' : 'وضع المدير غير مفعل';
    const configInputs = configKeys.map((key) => `
      <label class="field-label">${key}</label>
      <input class="firebase-secret-input" id="firebase_${key}" type="password" placeholder="${key}" value="${this.escapeAttr(cfg[key] || '')}" autocomplete="off" spellcheck="false">
    `).join('');
    return this.card(`
      <h2>🔥 إعدادات Firebase المخفية</h2>
      <p>هذه الإعدادات لا تظهر للمستخدم العادي. الحفظ المحلي يبقى مفعّلًا.</p>
      <div class="offline-first-note">Offline First: البيع والطباعة والإدخال والإغلاقات تعمل بدون إنترنت، والمزامنة التفاضلية تتم عند الاتصال فقط.</div>
      <p class="primary-text">${managerText}</p>
      <div class="sync-state ${configured ? 'ok' : ''}">${configured ? 'إعدادات Firebase جاهزة' : `إعدادات Firebase ناقصة: ${status.missing.join(', ') || 'غير موجودة'}`}</div>

      <label class="field-label">${this.t('email')}</label>
      <input name="email" id="firebaseEmail" placeholder="${this.t('email')}" value="${this.escapeAttr(this.settings.firebaseEmail || '')}" autocomplete="username">
      <label class="field-label">${this.t('password')}</label>
      <input name="password" id="firebasePassword" type="password" placeholder="${this.t('password')}" autocomplete="current-password">
      <button class="primary wide" data-action="firebase-reset-password">إعادة تعيين الرمز عبر البريد</button>
      <button class="primary wide" data-action="firebase-save-email">حفظ</button>
      <button class="primary wide" data-action="firebase-test">فحص الاتصال</button>
      <button class="primary wide" data-action="firebase-login">تفعيل وضع المدير والمزامنة التلقائية</button>
      <button class="primary wide" data-action="firebase-logout">الخروج من وضع المدير</button>

      <details class="firebase-advanced">
        <summary>⚙️ إعدادات مشروع Firebase المخفية</summary>
        <p class="hint">للقوالب والعملاء الجدد: عدّل القيم من ملف .env.local داخل الفولدر أو من هنا كمدير. القيم مخفية افتراضيًا.</p>
        ${configInputs}
        <button class="secondary wide" data-action="firebase-toggle-secrets" type="button">إظهار / إخفاء القيم</button>
        <button class="primary wide" data-action="firebase-save-config">حفظ إعدادات Firebase</button>
      </details>

      <h2>${this.t('smart_sync')}</h2>
      <p class="hint">المزامنة الآن تلقائية لكل الأقسام بعد تفعيل وضع المدير: الزبائن، المخزون، الديون، الصيانة، الفواتير، المصاريف، الإغلاقات، والملاحظات. لا يوجد زر رفع يدوي.</p>
      <div class="sync-auto-box">⚡ مراقبة مباشرة ثنائية الاتجاه: أي تغيير من الويب أو Android يصل تلقائيًا عبر Firebase عند توفر الإنترنت.</div>
    `);
  }

  renderAppearance() {
    const colors = [
      ['#1976d2', 'أزرق بصري'], ['#009688', 'تركواز'], ['#2e8b57', 'أخضر طبي'], ['#673ab7', 'بنفسجي'], ['#123a56', 'كحلي'], ['#ef6c00', 'برتقالي'], ['#b73640', 'أحمر هادئ'], ['#54606e', 'رمادي فاخر'], ['#b58a15', 'ذهبي'],
    ];
    const current = this.hexToRgb(this.settings.primaryColor || '#1976d2');
    return `
      ${this.card(`<h2>🎨 ${this.t('appearance')}</h2><label class="switch-line"><span>${this.t('dark_mode')}</span><input type="checkbox" data-setting="themeDark" ${this.settings.theme === 'dark' ? 'checked' : ''}></label><label class="switch-line"><span>${this.t('big_text')}</span><input type="checkbox" data-setting="bigText" ${this.settings.bigText ? 'checked' : ''}></label><label class="switch-line"><span>${this.t('compact_view')}</span><input type="checkbox" data-setting="compactView" ${this.settings.compactView ? 'checked' : ''}></label>`)}
      ${this.card(`<h2>${this.t('colors')}</h2>${colors.map(([color, label]) => `<button class="theme-color-btn" style="--card-color:${color}" data-color-choice="${color}">${label}</button>`).join('')}<button class="theme-color-btn" style="--card-color:${this.settings.primaryColor || '#1976d2'}" data-action="apply-custom-color">${this.t('custom_color')}</button><h2>${this.t('custom_color')}</h2><div class="triple-grid"><input id="rgbR" type="number" min="0" max="255" value="${current.r}"><input id="rgbG" type="number" min="0" max="255" value="${current.g}"><input id="rgbB" type="number" min="0" max="255" value="${current.b}"></div><button class="primary wide" data-action="apply-custom-color">${this.t('apply_custom_color')}</button>`)}
    `;
  }

  renderLanguage() {
    return this.card(`<h2>🌐 ${this.t('language')}</h2>${languageOptions.map((l) => `<button class="language-btn ${this.settings.language === l.key ? 'active' : ''}" data-language="${l.key}">${l.label}</button>`).join('')}`);
  }

  renderCloseCenter() {
    const detailMode = this.closeView === 'detail' || String(this.closeView || '').startsWith('detail_');
    const current = this.closeView || 'daily';
    return `
      <div class="close-grid">
        ${this.colorCard(this.t('daily_close'), this.t('daily_close_desc'), '📅', '#5e35b1', 'data-close-view="daily"')}
        ${this.colorCard(this.t('custom_close'), 'تقرير مخصص بيوم أو مدة', '🗓️', '#1976d2', 'data-close-view="custom"')}
        ${this.colorCard(this.t('close_since_last'), 'يجمع كل المبيعات منذ آخر إغلاق محفوظ إلى الآن', '⏱️', '#008577', 'data-close-view="since"')}
        ${this.colorCard('الإغلاق بالتفصيل', 'يفتح الإغلاق اليومي/بين تاريخين/من آخر إغلاق بتفاصيل كل فاتورة وخصم ومصروف ومرتجع', '📚', '#b58a15', 'data-close-view="detail"')}
      </div>
      ${detailMode ? this.renderDetailedCloseChooser(current) : this.renderCloseReport(current)}
    `;
  }

  renderDetailedCloseChooser(current) {
    const selected = current === 'detail' ? 'detail_daily' : current;
    return `
      <h2 class="section-heading">📚 الإغلاق بالتفصيل</h2>
      <div class="close-grid small">
        ${this.colorCard('إغلاق اليوم بالتفصيل', 'كل فاتورة وكل منتج وكل خصم ومصروف ومرتجع لهذا اليوم', '📅', '#5e35b1', 'data-close-view="detail_daily"')}
        ${this.colorCard('إغلاق بين تاريخين بالتفصيل', 'كل التفاصيل ضمن الفترة المختارة', '🗓️', '#1976d2', 'data-close-view="detail_custom"')}
        ${this.colorCard('إغلاق من آخر إغلاق بالتفصيل', 'كل التفاصيل منذ آخر إغلاق محفوظ', '⏱️', '#008577', 'data-close-view="detail_since"')}
      </div>
      ${this.renderCloseReport(selected, true)}
    `;
  }

  closeTitle(kind, detailed = false) {
    const base = kind === 'custom' ? this.t('custom_close') : kind === 'since' ? this.t('close_since_last') : this.t('daily_close');
    return detailed ? `${base} - بالتفصيل` : base;
  }

  renderCloseReport(kind, detailed = false) {
    const baseKind = String(kind || 'daily').replace('detail_', '');
    const isDetailed = detailed || String(kind || '').startsWith('detail_');
    const data = this.closingData(baseKind);
    const title = this.closeTitle(baseKind, isDetailed);
    const text = isDetailed ? this.detailedClosingText(baseKind, data) : this.summaryClosingText(title, data);
    return this.card(`
      <h2>📆 ${title}</h2>
      ${baseKind === 'custom' ? `<p>${this.t('filter_hint')}</p><input type="date" data-date-filter="from" value="${this.dateFilter.from}"><input type="date" data-date-filter="to" value="${this.dateFilter.to}">` : ''}
      <div class="closing-summary-grid">
        <div><span>${this.t('sales_today')}</span><b>${money(data.sales)}</b></div>
        <div><span>${this.t('credit_sales')}</span><b>${money(data.credit)}</b></div>
        <div><span>${this.t('expenses')}</span><b>${money(data.expenses)}</b></div>
        <div><span>${this.t('returns')}</span><b>${money(data.returns)}</b></div>
        <div class="net"><span>${this.t('net_profit')}</span><b>${money(data.net)}</b></div>
      </div>
      ${isDetailed ? this.renderClosingDetails(data) : ''}
      ${this.exportButtons(title, text)}
      <button class="primary wide" data-action="${baseKind === 'custom' ? 'custom-close' : baseKind === 'since' ? 'since-last-close' : 'daily-close'}">${baseKind === 'daily' ? 'حفظ إغلاق اليوم' : 'حفظ إغلاق الفترة'}</button>
    `);
  }

  closingRange(kind) {
    const lastClose = this.state.dailyClosings.slice().reverse()[0]?.date || '';
    const from = kind === 'daily' ? today() : kind === 'since' ? lastClose : this.dateFilter.from;
    const to = kind === 'daily' ? today() : kind === 'since' ? '' : this.dateFilter.to;
    return { from, to };
  }

  closingData(kind) {
    const { from, to } = this.closingRange(kind);
    const invoices = this.state.invoices.filter((i) => dateInRange(i.dateTime, from, to));
    const expenses = this.state.expenses.filter((e) => dateInRange(e.date || e.dateTime, from, to));
    const returns = this.state.returns.filter((r) => dateInRange(r.dateTime || r.date, from, to));
    const stockMovements = this.state.stockMovements.filter((m) => dateInRange(m.dateTime || m.date, from, to));
    const sales = invoices.reduce((s, i) => s + invoiceTotal(i), 0);
    const credit = invoices.reduce((s, i) => s + invoiceRemaining(i), 0);
    const discounts = invoices.reduce((s, i) => s + Number(i.discount || 0), 0);
    const paid = invoices.reduce((s, i) => s + Number(i.paid || 0), 0);
    const exp = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const ret = returns.reduce((s, r) => s + Number(r.amount || 0), 0);
    const itemLines = invoices.flatMap((inv) => (inv.items || []).map((item) => ({ ...item, invoiceNumber: inv.number, invoiceDate: inv.dateTime, customerName: inv.customerName || '' })));
    return { from, to, invoices, expensesList: expenses, returnsList: returns, stockMovements, itemLines, sales, credit, paid, discounts, expenses: exp, returns: ret, net: sales - exp - ret };
  }

  summaryClosingText(title, data) {
    return `${title}\nالفترة: ${data.from || 'البداية'} إلى ${data.to || 'الآن'}\n${this.t('sales_today')}: ${money(data.sales)}\n${this.t('credit_sales')}: ${money(data.credit)}\n${this.t('expenses')}: ${money(data.expenses)}\n${this.t('returns')}: ${money(data.returns)}\nالخصومات: ${money(data.discounts)}\nالمدفوع: ${money(data.paid)}\n${this.t('net_profit')}: ${money(data.net)}`;
  }

  detailedClosingText(kind, data = this.closingData(kind)) {
    const lines = [this.summaryClosingText(this.closeTitle(kind, true), data), '', 'الفواتير:'];
    data.invoices.forEach((inv, i) => {
      lines.push(`${i + 1}. ${inv.number} | ${inv.dateTime} | ${inv.customerName || 'بدون زبون'} | الإجمالي ${money(invoiceTotal(inv))} | الخصم ${money(inv.discount || 0)} | المدفوع ${money(inv.paid || 0)} | المتبقي ${money(invoiceRemaining(inv))}`);
      (inv.items || []).forEach((item, idx) => lines.push(`   - ${idx + 1}) ${item.name || item.barcode || ''} | باركود ${item.barcode || '-'} | كمية ${item.quantity} | سعر ${money(item.unitPrice)} | مجموع ${money(Number(item.quantity || 0) * Number(item.unitPrice || 0))}`));
    });
    lines.push('', 'المصاريف:');
    data.expensesList.forEach((e, i) => lines.push(`${i + 1}. ${e.date || e.dateTime || ''} | ${e.type || e.title || 'مصروف'} | ${money(e.amount)} | ${e.note || ''}`));
    lines.push('', 'المرتجعات:');
    data.returnsList.forEach((r, i) => lines.push(`${i + 1}. ${r.dateTime || r.date || ''} | ${r.productName || ''} | كمية ${r.quantity || ''} | ${money(r.amount || 0)} | فاتورة ${r.invoiceNumber || ''}`));
    lines.push('', 'حركة المخزون:');
    data.stockMovements.forEach((m, i) => lines.push(`${i + 1}. ${m.dateTime || ''} | ${m.productName || ''} | ${m.movementType || ''} | قبل ${m.quantityBefore} | تغير ${m.quantityChange} | بعد ${m.quantityAfter}`));
    return lines.join('\n');
  }

  renderClosingDetails(data) {
    const invoiceRows = data.invoices.slice(0, 80).map((inv) => `<tr><td>${this.escape(inv.number)}</td><td>${this.escape(inv.customerName || 'بدون زبون')}</td><td>${money(invoiceTotal(inv))}</td><td>${money(inv.discount || 0)}</td><td>${money(inv.paid || 0)}</td><td>${money(invoiceRemaining(inv))}</td></tr>`).join('') || `<tr><td colspan="6">لا توجد فواتير</td></tr>`;
    const itemRows = data.itemLines.slice(0, 120).map((item) => `<tr><td>${this.escape(item.invoiceNumber || '')}</td><td>${this.escape(item.name || item.barcode || '')}</td><td>${this.escape(item.barcode || '')}</td><td>${item.quantity}</td><td>${money(item.unitPrice)}</td><td>${money(Number(item.quantity || 0) * Number(item.unitPrice || 0))}</td></tr>`).join('') || `<tr><td colspan="6">لا توجد منتجات</td></tr>`;
    const expenseRows = data.expensesList.slice(0, 80).map((e) => `<tr><td>${this.escape(e.date || e.dateTime || '')}</td><td>${this.escape(e.type || e.title || 'مصروف')}</td><td>${money(e.amount || 0)}</td><td>${this.escape(e.note || '')}</td></tr>`).join('') || `<tr><td colspan="4">لا توجد مصاريف</td></tr>`;
    const returnRows = data.returnsList.slice(0, 80).map((r) => `<tr><td>${this.escape(r.dateTime || r.date || '')}</td><td>${this.escape(r.productName || '')}</td><td>${r.quantity || ''}</td><td>${money(r.amount || 0)}</td><td>${this.escape(r.invoiceNumber || '')}</td></tr>`).join('') || `<tr><td colspan="5">لا توجد مرتجعات</td></tr>`;
    const movementRows = data.stockMovements.slice(0, 80).map((m) => `<tr><td>${this.escape(m.dateTime || '')}</td><td>${this.escape(m.productName || '')}</td><td>${this.escape(m.movementType || '')}</td><td>${this.escape(m.quantityBefore)}</td><td>${this.escape(m.quantityChange)}</td><td>${this.escape(m.quantityAfter)}</td></tr>`).join('') || `<tr><td colspan="6">لا توجد حركة مخزون</td></tr>`;
    return `<div class="detail-closing"><h3>الفواتير</h3><div class="table-scroll"><table><thead><tr><th>رقم</th><th>زبون</th><th>إجمالي</th><th>خصم</th><th>مدفوع</th><th>متبقي</th></tr></thead><tbody>${invoiceRows}</tbody></table></div><h3>المنتجات المباعة/المرتجعة</h3><div class="table-scroll"><table><thead><tr><th>فاتورة</th><th>منتج</th><th>باركود</th><th>كمية</th><th>سعر</th><th>مجموع</th></tr></thead><tbody>${itemRows}</tbody></table></div><h3>المصاريف</h3><div class="table-scroll"><table><thead><tr><th>تاريخ</th><th>نوع</th><th>مبلغ</th><th>ملاحظة</th></tr></thead><tbody>${expenseRows}</tbody></table></div><h3>المرتجعات</h3><div class="table-scroll"><table><thead><tr><th>تاريخ</th><th>منتج</th><th>كمية</th><th>مبلغ</th><th>فاتورة</th></tr></thead><tbody>${returnRows}</tbody></table></div><h3>حركة المخزون</h3><div class="table-scroll"><table><thead><tr><th>تاريخ</th><th>منتج</th><th>نوع</th><th>قبل</th><th>تغير</th><th>بعد</th></tr></thead><tbody>${movementRows}</tbody></table></div></div>`;
  }

  renderInvoices() {
    const list = this.state.invoices.slice().reverse();
    return `<button class="primary wide" data-screen="pos">${this.t('new_sale')}</button>${list.map((inv) => this.invoiceCard(inv)).join('') || this.empty(this.t('no_results'))}`;
  }

  renderExpenses() {
    return `${this.card(`<form id="expenseForm"><input name="type" placeholder="نوع المصروف" required><input name="amount" type="number" step="0.01" placeholder="${this.t('expenses')}" required><input name="date" type="date" value="${today()}"><textarea name="note" placeholder="${this.t('notes')}"></textarea><button class="primary wide">${this.t('save')}</button></form>`)}${this.state.expenses.slice().reverse().map((e) => this.genericCard('expenses', e)).join('') || this.empty(this.t('no_results'))}`;
  }

  renderStockMovements() {
    return `${this.state.stockMovements.slice().reverse().map((m) => this.genericCard('stockMovements', m)).join('') || this.empty(this.t('no_results'))}`;
  }

  renderTrash() {
    return `${this.state.trash.slice().reverse().map((m) => this.genericCard('trash', m)).join('') || this.empty(this.t('no_results'))}`;
  }

  afterRender() {
    if (this.screen === 'customer_form') this.loadEyeExamSection();
    if (this.screen === 'pos') {
      this.updatePosTotals();
      const active = document.activeElement;
      const activeInsidePayment = active && active.closest && active.closest('#completeSaleForm, #cartForm');
      if (this.settings.layoutMode === 'desktop') {
        const barcode = this.root.querySelector('#cashierBarcode');
        if (barcode && !activeInsidePayment) setTimeout(() => barcode.focus({ preventScroll: true }), 40);
      } else if (!active || !['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)) {
        const barcode = this.root.querySelector('#barcodeQuick');
        if (barcode) setTimeout(() => barcode.focus({ preventScroll: true }), 40);
      }
    }
  }

  handlePointerDown(e) {
    const target = e.target.closest('[data-quick-source], [data-quick], .nav-item[data-screen="home"]');
    if (!target || e.target.closest('input, textarea, select')) return;
    this.cancelLongPress();
    this.longPressTimer = setTimeout(() => {
      this.longPressTriggered = true;
      if (target.dataset.quickSource) return this.addQuickShortcut(target.dataset.quickSource);
      if (target.dataset.quick) return this.removeQuickShortcut(target.dataset.quick);
      if (target.matches('.nav-item[data-screen="home"]')) {
        this.quickEditMode = !this.quickEditMode;
        this.screen = 'home';
        this.toast(this.quickEditMode ? 'تم تفعيل حذف الإضافات السريعة' : 'تم إغلاق وضع الحذف');
        return this.render();
      }
    }, 700);
  }

  cancelLongPress() {
    if (this.longPressTimer) clearTimeout(this.longPressTimer);
    this.longPressTimer = null;
  }

  addQuickShortcut(key) {
    const current = new Set(this.state.quickShortcuts || []);
    current.add(key);
    this.state.quickShortcuts = [...current];
    this.persist(false);
    this.toast(`تمت إضافة ${this.quickTitle(key)} إلى الإضافات السريعة`);
    this.render();
  }

  removeQuickShortcut(key) {
    this.state.quickShortcuts = (this.state.quickShortcuts || []).filter((x) => x !== key);
    this.persist(false);
    this.toast(`تم حذف ${this.quickTitle(key)} من الإضافات السريعة`);
    this.render();
  }

  toggleLayoutMode() {
    this.settings.layoutMode = this.settings.layoutMode === 'desktop' ? 'mobile' : 'desktop';
    this.persist(false);
    this.toast(this.settings.layoutMode === 'desktop' ? 'تم تفعيل وضع الكمبيوتر' : 'تم تفعيل وضع الموبايل');
    this.render();
  }

  scheduleRenderPreservingFocus() {
    const active = document.activeElement;
    const marker = this.focusMarker(active);
    if (this.pendingRenderTimer) clearTimeout(this.pendingRenderTimer);
    this.pendingRenderTimer = setTimeout(() => {
      this.render();
      requestAnimationFrame(() => this.restoreFocus(marker));
    }, 180);
  }

  focusMarker(el) {
    if (!el || !['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return null;
    return {
      id: el.id || '',
      name: el.getAttribute('name') || '',
      search: el.dataset.search || '',
      selectionStart: el.selectionStart ?? null,
      selectionEnd: el.selectionEnd ?? null,
    };
  }

  restoreFocus(marker) {
    if (!marker) return;
    const selector = marker.id ? `#${CSS.escape(marker.id)}` : marker.search ? `[data-search="${CSS.escape(marker.search)}"]` : marker.name ? `[name="${CSS.escape(marker.name)}"]` : '';
    const el = selector ? this.root.querySelector(selector) : null;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (marker.selectionStart !== null && typeof el.setSelectionRange === 'function') {
      try { el.setSelectionRange(marker.selectionStart, marker.selectionEnd); } catch {}
    }
  }

  renderConfirmDialog() {
    if (!this.confirmDialog) return '';
    return `<div class="modal-backdrop"><div class="confirm-modal"><h2>${this.escape(this.confirmDialog.title)}</h2><p>${this.escape(this.confirmDialog.body)}</p><div class="actions two"><button class="primary" data-confirm-yes="1">${this.t('yes')}</button><button class="danger" data-confirm-no="1">${this.t('no')}</button></div></div></div>`;
  }

  runConfirmDialog(confirmed) {
    const job = this.confirmDialog;
    this.confirmDialog = null;
    if (confirmed && job?.type === 'reset-report') this.resetReport(job.kind);
    else this.render();
  }

  showConfirm(title, body, type, kind) {
    this.confirmDialog = { title, body, type, kind };
    this.render();
  }

  handleClick(e) {
    if (this.longPressTriggered) { e.preventDefault(); this.longPressTriggered = false; return; }
    const el = e.target.closest('button, [data-screen], [data-quick], [data-tab], [data-language], [data-open-form], [data-export], [data-manager-kind], [data-manager-add], .file-label');
    if (!el) return;
    if (el.dataset.action === 'back') return this.back();
    if (el.dataset.action === 'toggle-layout-mode') return this.toggleLayoutMode();
    if (el.dataset.screen) { if (el.dataset.screen === 'home' && this.registerHomeTap()) return; return this.navigate(el.dataset.screen); }
    if (el.dataset.tab) { this.recordsTab = el.dataset.tab; return this.render(); }
    if (el.dataset.openForm) { this.editingId = null; return this.navigate(el.dataset.openForm); }
    if (el.dataset.quick) return this.openQuick(el.dataset.quick);
    if (el.dataset.language) { this.settings.language = el.dataset.language; this.settings.direction = dirForLanguage(el.dataset.language); this.persist(false); this.syncAppSettings(); return this.render(); }
    if (el.dataset.managerKind) { this.selectedManager = el.dataset.managerKind; return this.navigate('manager_home'); }
    if (el.dataset.managerAdd) return this.openManagerAdd(el.dataset.managerAdd);
    if (el.dataset.export) return this.exportReport(el.dataset.export, el.dataset.title, el.dataset.body);
    this.handleSpecificClick(el);
  }

  handleSpecificClick(el) {
    const d = el.dataset;
    if (d.editCustomer) { this.editingId = d.editCustomer; return this.navigate('customer_form'); }
    if (d.editInventory) { this.editingId = d.editInventory; return this.navigate('inventory_form'); }
    if (d.pinCustomer) return this.togglePin('customers', d.pinCustomer);
    if (d.pinInventory) return this.togglePin('inventory', d.pinInventory);
    if (d.deleteCustomer) return this.deleteItem('customers', d.deleteCustomer);
    if (d.deleteInventory) return this.deleteItem('inventory', d.deleteInventory);
    if (d.deleteNote) return this.deleteItem('notes', d.deleteNote);
    if (d.deleteItem && d.deleteCollection) return this.deleteItem(d.deleteCollection, d.deleteItem);
    if (d.restoreTrash) return this.restoreTrashItem(d.restoreTrash);
    if (d.deleteTrashPermanent) return this.deleteTrashPermanently(d.deleteTrashPermanent);
    if (d.searchOpen) return this.openSearchResult(d.searchOpen, d.searchId || '');
    if (d.closeView) { this.closeView = d.closeView; return this.render(); }
    if (d.removeCart !== undefined) { this.cart.splice(Number(d.removeCart), 1); return this.render(); }
    if (d.cartPlus !== undefined) return this.setCartLineSale(Number(d.cartPlus));
    if (d.cartMinus !== undefined) return this.setCartLineReturn(Number(d.cartMinus));
    if (d.addProduct) return this.addCartProduct(d.addProduct, 1);
    if (d.action === 'clear-cart') { this.cart = []; return this.render(); }
    if (d.action === 'add-barcode-sale') return this.addCartByBarcode(this.root.querySelector('#cashierBarcode, #barcodeQuick')?.value || '', 1, true);
    if (d.action === 'add-barcode-return') return this.addCartByBarcode(this.root.querySelector('#cashierBarcode, #barcodeQuick')?.value || '', 1, true);
    if (d.action === 'print-current-invoice') return this.printCurrentInvoice();
    if (d.action === 'toggle-customer-details') { this.customerDetailsOpen = !this.customerDetailsOpen; return this.render(); }
    if (d.reportManager) return this.openReportManager(d.reportManager);
    if (d.resetReport) return this.askResetReport(d.resetReport);
    if (d.confirmYes) return this.runConfirmDialog(true);
    if (d.confirmNo) return this.runConfirmDialog(false);
    if (d.colorChoice) { this.settings.primaryColor = d.colorChoice; this.persist(false); this.syncAppSettings(); return this.render(); }
    if (d.action === 'apply-custom-color') return this.applyCustomColor();
    if (d.action === 'toggle-compact-view') { this.settings.compactView = !this.settings.compactView; this.persist(false); this.syncAppSettings(); return this.render(); }
    if (d.action === 'toggle-calculator-mode') { this.settings.calculatorMode = this.settings.calculatorMode === 'scientific' ? 'basic' : 'scientific'; this.persist(false); return this.render(); }
    if (d.action === 'security-reset-password') return this.securityResetPassword();
    if (d.action === 'security-change-password') return this.securityChangePassword();
    if (d.calcKey) return this.handleCalcKey(d.calcKey);
    if (d.action === 'calc') return this.calculate();
    if (d.action === 'export-backup') return this.download('AllOpticsWeb51-backup.json', exportBackup(this.state, this.settings), 'application/json');
    if (d.action === 'firebase-toggle-secrets') return this.toggleFirebaseSecrets();
    if (d.action === 'firebase-save-config') return this.firebaseSaveConfig();
    if (d.action === 'firebase-save-email') return this.firebaseSaveEmail();
    if (d.action === 'firebase-test') return this.firebaseTest();
    if (d.action === 'firebase-reset-password') return this.firebaseResetPassword();
    if (d.action === 'firebase-login') return this.firebaseLogin();
    if (d.action === 'firebase-logout') return this.firebaseLogout();
    if (d.action === 'daily-close' || d.action === 'custom-close' || d.action === 'since-last-close') return this.saveClosing(d.action);
    if (d.action === 'save-local-pin') return this.toast(this.t('saved'));
  }

  handleInput(e) {
    const el = e.target;
    if (el.dataset.search === 'customers' || el.dataset.search === 'inventory') { this.search = el.value; this.scheduleRenderPreservingFocus(); }
    if (el.dataset.search === 'global') { this.globalSearch = el.value; this.scheduleRenderPreservingFocus(); }
    if (this.screen === 'pos' && (el.id === 'barcodeQuick' || el.id === 'cashierBarcode')) this.scheduleAutoAddProduct(el);
    if (el.dataset.posLive !== undefined) {
      this.enforceSingleDiscount(el);
      this.updatePosTotals();
    }
  }

  handleKeyDown(e) {
    const el = e.target;
    if (this.screen === 'pos' && (el.id === 'barcodeQuick' || el.id === 'cashierBarcode') && e.key === 'Enter') {
      e.preventDefault();
      this.addCartByBarcode(el.value, 1, true);
      setTimeout(() => {
        const input = this.root.querySelector(el.id === 'cashierBarcode' ? '#cashierBarcode' : '#barcodeQuick');
        if (input) { input.value = ''; input.focus({ preventScroll: true }); }
      }, 40);
    }
    if (this.screen === 'calculator' && el.id === 'calcInput' && e.key === 'Enter') {
      e.preventDefault();
      this.calculate();
    }
  }

  handleChange(e) {
    const el = e.target;
    if (el.dataset.dateFilter) { this.dateFilter[el.dataset.dateFilter] = el.value; this.render(); return; }
    if (el.dataset.setting) {
      const key = el.dataset.setting;
      if (key === 'themeDark') this.settings.theme = el.checked ? 'dark' : 'light';
      else if (key === 'bigText') this.settings.bigText = el.checked;
      else if (key === 'primaryColor') this.settings.primaryColor = el.value;
      else if (key === 'compactView') this.settings.compactView = el.checked;
      else if (key === 'autoPrintAfterSale') this.settings.autoPrintAfterSale = el.checked;
      this.persist(false); this.syncAppSettings(); this.render(); return;
    }
    if (el.dataset.syncCollection) {
      const name = el.dataset.syncCollection;
      const current = new Set(this.settings.activeSyncCollections || []);
      if (el.checked) { current.add(name); this.smartSync.startCollection(name); }
      else { current.delete(name); this.smartSync.stopCollection(name); }
      this.settings.activeSyncCollections = [...current]; this.persist(false); return;
    }
    if (el.dataset.importBackup) return this.importBackupFile(el.files?.[0]);
  }

  handleSubmit(e) {
    e.preventDefault();
    const form = e.target;
    if (form.id === 'customerForm') return this.saveCustomer(form);
    if (form.id === 'inventoryForm') return this.saveInventory(form);
    if (form.id === 'cartForm') return this.addCartItem(form);
    if (form.id === 'completeSaleForm') return this.completeSale(form);
    if (form.id === 'noteForm') return this.saveNote(form);
    if (form.id === 'expenseForm') return this.saveExpense(form);
    if (form.id === 'debtForm') return this.saveDebt(form);
    if (form.id === 'maintenanceForm') return this.saveMaintenance(form);
  }

  saveCustomer(form) {
    const fd = new FormData(form);
    const id = this.editingId || uid('customer');
    const existing = this.state.customers.find((c) => c.id === id);
    const item = {
      id,
      name: fd.get('name')?.toString().trim() || '',
      phone: fd.get('phone')?.toString().trim() || '',
      address: fd.get('address')?.toString().trim() || '',
      birthday: fd.get('birthday')?.toString() || '',
      category: fd.get('category')?.toString() || this.t('normal'),
      notes: fd.get('notes')?.toString() || '',
      exams: this.eyeExamCollector?.collect?.() || existing?.exams || [],
      pinned: existing?.pinned || false,
      updatedAt: nowString(),
    };
    this.upsert('customers', item);
    this.recordsTab = 'customers'; this.editingId = null; this.toast(this.t('customer_saved')); this.navigate('records', { replace: true });
  }

  saveInventory(form) {
    const fd = new FormData(form);
    const id = this.editingId || uid('inventory');
    const existing = this.state.inventory.find((i) => i.id === id);
    const item = {
      id,
      name: fd.get('name')?.toString().trim() || '',
      type: fd.get('type')?.toString().trim() || '',
      company: fd.get('company')?.toString().trim() || '',
      quantity: fd.get('quantity')?.toString().trim() === '' ? '' : intValue(fd.get('quantity')),
      minQuantity: '',
      buyPrice: numberValue(fd.get('buyPrice')),
      sellPrice: numberValue(fd.get('sellPrice')),
      location: fd.get('location')?.toString().trim() || '',
      notes: fd.get('notes')?.toString() || '',
      barcode: fd.get('barcode')?.toString().trim() || '',
      pinned: existing?.pinned || false,
      updatedAt: nowString(),
    };
    this.upsert('inventory', item);
    this.recordsTab = 'inventory'; this.editingId = null; this.toast(this.t('saved')); this.navigate('records', { replace: true });
  }


  registerHomeTap() {
    const t = Date.now();
    this.homeTapTimes = (this.homeTapTimes || []).filter((x) => t - x < 1100);
    this.homeTapTimes.push(t);
    if (this.homeTapTimes.length >= 3) {
      this.homeTapTimes = [];
      this.toast('تحديث الصفحة');
      setTimeout(() => window.location.reload(), 120);
      return true;
    }
    return false;
  }

  enforceSingleDiscount(el) {
    const form = el.closest('#completeSaleForm');
    if (!form) return;
    if (el.name === 'percentDiscount' && String(el.value || '').trim() !== '') {
      const amount = form.elements.amountDiscount;
      if (amount) amount.value = '';
    }
    if (el.name === 'amountDiscount' && String(el.value || '').trim() !== '') {
      const percent = form.elements.percentDiscount;
      if (percent) percent.value = '';
    }
  }

  scheduleAutoAddProduct(input) {
    const raw = String(input.value || '').trim();
    clearTimeout(this.barcodeAutoTimer);
    if (!raw) return;
    const exact = this.findProductForSaleInput(raw, true);
    if (exact) return this.addCartFromInput(input, exact);
    this.barcodeAutoTimer = setTimeout(() => {
      const current = String(input.value || '').trim();
      if (!current || current !== raw) return;
      const product = this.findProductForSaleInput(current, false);
      if (product) this.addCartFromInput(input, product);
    }, raw.length <= 2 ? 180 : 360);
  }

  addCartFromInput(input, product) {
    if (!product) return;
    input.value = '';
    this.addCartProduct(product.id, 1);
    setTimeout(() => {
      const nextInput = this.root.querySelector(input.id === 'cashierBarcode' ? '#cashierBarcode' : '#barcodeQuick');
      if (nextInput) { nextInput.value = ''; nextInput.focus({ preventScroll: true }); }
    }, 50);
  }

  findProductForSaleInput(raw, exactOnly = false) {
    const normalized = String(raw || '').trim().toLowerCase();
    if (!normalized) return null;
    const exact = this.state.inventory.find((item) => String(item.barcode || '').trim().toLowerCase() === normalized)
      || this.state.inventory.find((item) => String(item.name || '').trim().toLowerCase() === normalized);
    if (exact || exactOnly) return exact || null;
    if (normalized.length < 3) return null;
    const matches = this.state.inventory.filter((item) => String(item.barcode || '').trim().toLowerCase().startsWith(normalized)
      || String(item.name || '').trim().toLowerCase().startsWith(normalized)
      || String(item.barcode || '').trim().toLowerCase().includes(normalized)
      || String(item.name || '').trim().toLowerCase().includes(normalized));
    return matches.length === 1 ? matches[0] : null;
  }

  openSearchResult(collectionName, id) {
    if (collectionName === 'customers') { this.recordsTab = 'customers'; this.search = ''; return this.navigate('records'); }
    if (collectionName === 'inventory') { this.recordsTab = 'inventory'; this.search = ''; return this.navigate('records'); }
    if (collectionName === 'invoices' || collectionName === 'saleInvoices') return this.navigate('invoices');
    if (collectionName === 'expenses') return this.navigate('expenses');
    if (collectionName === 'stockMovements') return this.navigate('stock_movements');
    if (collectionName === 'dailyClosings' || collectionName === 'cashClosings') return this.navigate('close_center');
    if (collectionName === 'returns') return this.navigate('pos');
    if (collectionName === 'debts') { this.selectedManager = 'debts'; return this.navigate('manager_content'); }
    if (collectionName === 'maintenance') { this.selectedManager = 'maintenance'; return this.navigate('manager_content'); }
    if (collectionName === 'notes') return this.navigate('notes_screen');
    if (['suppliers', 'purchases'].includes(collectionName)) { this.selectedManager = collectionName; return this.navigate('manager_content'); }
    if (collectionName === 'trash') return this.navigate('trash');
    this.toast(this.collectionLabel(collectionName));
  }

  printCurrentInvoice() {
    if (this.lastInvoice) return this.printInvoice(this.lastInvoice);
    if (!this.cart.length) return this.toast(this.t('empty_cart'));
    const form = this.root.querySelector('#completeSaleForm');
    const fd = form ? new FormData(form) : new FormData();
    const subtotal = this.cartSubtotal();
    const amountRaw = fd.get('amountDiscount')?.toString().trim() || '';
    const percentRaw = fd.get('percentDiscount')?.toString().trim() || '';
    const amount = amountRaw ? numberValue(amountRaw) : 0;
    const percent = amountRaw ? 0 : numberValue(percentRaw);
    const discount = amount || (percent ? subtotal * percent / 100 : 0);
    const total = Math.max(0, subtotal - discount);
    const paid = fd.get('paid') ? numberValue(fd.get('paid')) : total;
    const invoice = { id: 'preview', number: 'PREVIEW', dateTime: nowString(), customerName: fd.get('customerName')?.toString() || '', items: this.cart.map((x) => ({ ...x })), subtotal, discount, paid, note: fd.get('note')?.toString() || '' };
    this.printInvoice(invoice);
  }

  printInvoice(invoice) {
    const html = this.invoiceHtml(invoice);
    const win = window.open('', '_blank', 'width=420,height=720');
    if (!win) {
      this.download(`${invoice.number || 'invoice'}.html`, html, 'text/html');
      return this.toast('تم إنشاء ملف الفاتورة كصفحة HTML لأن المتصفح منع نافذة الطباعة');
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 250);
  }

  invoiceHtml(invoice) {
    const esc = (v) => String(v ?? '').replace(/[&<>'"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));
    const subtotal = Number(invoice.subtotal || 0);
    const discount = Number(invoice.discount || 0);
    const paid = Number(invoice.paid || 0);
    const total = Math.max(0, subtotal - discount);
    const remaining = Math.max(0, total - paid);
    const rows = (invoice.items || []).map((item, idx) => {
      const qty = Number(item.quantity || 0);
      const line = qty * Number(item.unitPrice || 0);
      return `<tr><td>${idx + 1}</td><td><b>${esc(item.name || item.barcode || '')}</b><small>${esc(item.barcode || '')}</small></td><td>${qty}</td><td>${money(item.unitPrice)}</td><td>${money(line)}</td></tr>`;
    }).join('');
    return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(invoice.number)}</title><style>
      *{box-sizing:border-box}body{font-family:Arial,Tahoma,sans-serif;margin:0;background:#f3f6fb;color:#111}.receipt{width:380px;max-width:100%;margin:14px auto;background:#fff;border:1px solid #d8e0ea;border-radius:18px;padding:18px;box-shadow:0 8px 24px rgba(15,23,42,.12)}
      h1{margin:0 0 4px;text-align:center;color:#1976d2;font-size:25px}.meta{font-size:14px;color:#52606e;line-height:1.8;border-top:1px dashed #ccd6e1;border-bottom:1px dashed #ccd6e1;margin:12px 0;padding:10px 0}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border-bottom:1px solid #e5edf5;padding:8px 4px;text-align:start}th{color:#1976d2}td small{display:block;color:#6b7280;margin-top:3px}.totals{margin-top:12px;display:grid;gap:7px}.totals div{display:flex;justify-content:space-between;padding:8px 10px;background:#f7fafc;border-radius:10px}.totals .final{background:#e8f2ff;color:#1976d2;font-weight:800;font-size:18px}.thanks{text-align:center;margin-top:14px;color:#52606e;font-size:13px}@media print{body{background:#fff}.receipt{box-shadow:none;border:0;margin:0;width:100%}}
    </style></head><body><section class="receipt"><h1>All Optics</h1><div class="meta"><div><b>رقم الفاتورة:</b> ${esc(invoice.number)}</div><div><b>التاريخ:</b> ${esc(invoice.dateTime)}</div><div><b>الزبون:</b> ${esc(invoice.customerName || 'بدون زبون')}</div></div><table><thead><tr><th>#</th><th>المنتج</th><th>الكمية</th><th>السعر</th><th>المجموع</th></tr></thead><tbody>${rows}</tbody></table><div class="totals"><div><span>السعر قبل الخصم</span><b>${money(subtotal)}</b></div><div><span>الخصم</span><b>${money(discount)}</b></div><div class="final"><span>الإجمالي</span><b>${money(total)}</b></div><div><span>المدفوع</span><b>${money(paid)}</b></div><div><span>المتبقي</span><b>${money(remaining)}</b></div></div><p class="thanks">شكراً لتعاملكم معنا</p></section></body></html>`;
  }

  addCartItem(form) {
    const fd = new FormData(form);
    const product = this.state.inventory.find((p) => p.id === fd.get('inventoryId'));
    if (!product) return;
    const quantity = intValue(fd.get('quantity') || 1) || 1;
    const unitPrice = numberValue(fd.get('unitPrice')) || Number(product.sellPrice || 0);
    this.addCartProduct(product.id, quantity, unitPrice);
  }

  addCartByBarcode(raw, quantity = 1, clear = false) {
    const value = String(raw || '').trim();
    if (!value) return this.toast('اكتب الباركود أولًا');
    const normalized = value.toLowerCase();
    const product = this.state.inventory.find((item) => String(item.barcode || '').trim().toLowerCase() === normalized)
      || this.state.inventory.find((item) => String(item.name || '').trim().toLowerCase() === normalized)
      || this.state.inventory.find((item) => String(item.barcode || '').toLowerCase().includes(normalized) || String(item.name || '').toLowerCase().includes(normalized));
    if (!product) return this.toast('لم يتم العثور على المنتج');
    this.addCartProduct(product.id, quantity);
    if (clear) {
      const input = this.root.querySelector('#cashierBarcode, #barcodeQuick');
      if (input) input.value = '';
    }
  }

  addCartProduct(productId, quantity = 1, unitPrice = null) {
    const product = this.state.inventory.find((item) => item.id === productId);
    if (!product) return this.toast('لم يتم العثور على المنتج');
    const qty = intValue(quantity) || 1;
    const price = unitPrice !== null ? Number(unitPrice || 0) : Number(product.sellPrice || 0);
    const existing = this.cart.find((item) => item.inventoryId === product.id && Number(item.unitPrice) === price);
    if (existing) existing.quantity = intValue(existing.quantity) + qty;
    else this.cart.push({ inventoryId: product.id, name: product.name, quantity: qty, unitPrice: price, discount: 0, barcode: product.barcode || '' });
    this.toast(qty < 0 ? 'تمت إضافة مرتجع للسلة' : 'تمت إضافة المنتج للسلة');
    this.render();
  }

  changeCartQuantity(index, delta) {
    const item = this.cart[index];
    if (!item) return;
    item.quantity = intValue(item.quantity) + delta;
    if (item.quantity === 0) this.cart.splice(index, 1);
    this.render();
  }

  setCartLineSale(index) {
    const item = this.cart[index];
    if (!item) return;
    const q = intValue(item.quantity);
    if (q < -1) item.quantity = q + 1;
    else if (q === -1) item.quantity = 1;
    else item.quantity = Math.max(1, q + 1);
    this.toast(this.t('sale_mode'));
    this.render();
  }

  setCartLineReturn(index) {
    const item = this.cart[index];
    if (!item) return;
    const q = intValue(item.quantity);
    if (q > 1) item.quantity = q - 1;
    else if (q === 1) item.quantity = -1;
    else item.quantity = q - 1;
    this.toast(this.t('return_mode'));
    this.render();
  }

  cartSubtotal() {
    return this.cart.reduce((sum, item) => sum + (Number(item.quantity || 0) * Number(item.unitPrice || 0)) - Number(item.discount || 0), 0);
  }

  renderCartLines(mode = 'mobile') {
    return this.cart.map((item, index) => `<div class="cart-item-card ${Number(item.quantity) < 0 ? 'return-line' : ''}">
      <h2>${this.escape(item.name || item.barcode || this.t('product'))} 🛒</h2>
      <p>${this.t('quantity')}: ${Number(item.quantity || 0)} • ${Number(item.quantity) < 0 ? this.t('return_mode') : this.t('sale_mode')} • ${this.t('price')}: ${money(item.unitPrice)} • ${this.t('total')}: ${money(Number(item.quantity || 0) * Number(item.unitPrice || 0))}</p>
      <div class="actions three"><button data-cart-plus="${index}">+</button><button data-cart-minus="${index}">-</button><button class="danger" data-remove-cart="${index}">${this.t('delete')} 🗑️</button></div>
    </div>`).join('');
  }

  renderCartTable() {
    return `<table class="cashier-table"><thead><tr><th>${this.t('product')}</th><th>${this.t('sale_return')}</th><th>${this.t('price')}</th><th>${this.t('total')}</th><th></th></tr></thead><tbody>${this.cart.map((item, index) => `<tr class="${Number(item.quantity) < 0 ? 'return-row' : ''}"><td><b>${this.escape(item.name)}</b><small>${this.escape(item.barcode || '')}</small></td><td><div class="qty-control"><button type="button" title="${this.t('return_mode')}" data-cart-minus="${index}">−</button><span>${item.quantity}</span><button type="button" title="${this.t('sale_mode')}" data-cart-plus="${index}">+</button></div></td><td>${money(item.unitPrice)}</td><td><b>${money(Number(item.quantity || 0) * Number(item.unitPrice || 0))}</b></td><td><button class="mini-btn danger" data-remove-cart="${index}">×</button></td></tr>`).join('')}</tbody></table>`;
  }

  updatePosTotals() {
    const form = this.root.querySelector('#completeSaleForm');
    if (!form) return;
    const subtotal = this.cartSubtotal();
    const amountRaw = form.elements.amountDiscount?.value?.toString().trim() || '';
    const percentRaw = form.elements.percentDiscount?.value?.toString().trim() || '';
    const amount = amountRaw ? numberValue(amountRaw) : 0;
    const percent = amountRaw ? 0 : numberValue(percentRaw);
    const discount = Math.max(0, amount || (percent ? subtotal * percent / 100 : 0));
    const total = Math.max(0, subtotal - discount);
    const paidRaw = form.elements.paid?.value;
    const paid = paidRaw ? numberValue(paidRaw) : 0;
    const remaining = Math.max(0, total - paid);
    const set = (selector, value) => { const node = this.root.querySelector(selector); if (node) node.textContent = money(value); };
    set('[data-pos-subtotal]', subtotal);
    set('[data-pos-discount]', discount);
    set('[data-pos-total]', total);
    set('[data-pos-paid]', paid);
    set('[data-pos-remaining]', remaining);
  }

  resolveSaleCustomer(fd) {
    const name = fd.get('customerName')?.toString().trim() || '';
    if (!name) return null;
    let customer = this.state.customers.find((c) => String(c.name || '').trim().toLowerCase() === name.toLowerCase());
    const phone = fd.get('customerPhone')?.toString().trim() || '';
    const birthday = fd.get('customerBirthday')?.toString() || '';
    const category = fd.get('customerCategory')?.toString() || this.t('normal');
    if (customer) {
      if (phone) customer.phone = phone;
      if (birthday) customer.birthday = birthday;
      if (category) customer.category = category;
      customer.updatedAt = nowString();
      this.smartPush('customers', customer);
      return customer;
    }
    customer = { id: uid('customer'), name, phone, birthday, category, address: '', notes: 'أضيف من شاشة البيع', exams: [], pinned: false, updatedAt: nowString() };
    this.state.customers.push(customer);
    this.smartPush('customers', customer);
    return customer;
  }

  completeSale(form) {
    if (!this.cart.length) return this.toast(this.t('empty_cart'));
    const fd = new FormData(form);
    const customer = this.resolveSaleCustomer(fd);
    const subtotal = this.cart.reduce((s, item) => s + item.quantity * item.unitPrice - (item.discount || 0), 0);
    const amountRaw = fd.get('amountDiscount')?.toString().trim() || '';
    const percentRaw = fd.get('percentDiscount')?.toString().trim() || '';
    const amount = amountRaw ? numberValue(amountRaw) : 0;
    const percent = amountRaw ? 0 : numberValue(percentRaw);
    const discount = amount || (percent ? subtotal * percent / 100 : 0);
    const total = Math.max(0, subtotal - discount);
    const paid = fd.get('paid') ? numberValue(fd.get('paid')) : total;
    const number = `INV-${String(this.state.invoices.length + 1).padStart(5, '0')}`;
    const invoice = { id: uid('invoice'), number, dateTime: nowString(), customerId: customer?.id || '', customerName: customer?.name || '', items: this.cart.map((x) => ({ ...x })), subtotal, discount, paid, paymentType: paid >= total ? 'cash' : 'credit', returned: this.cart.some((x) => Number(x.quantity) < 0), note: fd.get('note')?.toString() || '', updatedAt: nowString() };
    const returnLines = this.cart.filter((x) => Number(x.quantity) < 0);
    for (const returned of returnLines) {
      const record = { id: uid('return'), invoiceNumber: number, productId: returned.inventoryId, productName: returned.name, quantity: Math.abs(Number(returned.quantity || 0)), amount: Math.abs(Number(returned.quantity || 0) * Number(returned.unitPrice || 0)), dateTime: nowString(), updatedAt: nowString() };
      this.state.returns.push(record);
      this.smartPush('returns', record);
    }
    for (const item of this.cart) {
      const product = this.state.inventory.find((p) => p.id === item.inventoryId);
      if (!product) continue;
      const before = product.quantity === '' || product.quantity == null ? '' : intValue(product.quantity);
      product.quantity = before === '' ? '' : before - intValue(item.quantity);
      const movement = { id: uid('movement'), productId: product.id, productName: product.name, movementType: item.quantity >= 0 ? 'sale' : 'return', quantityBefore: before === '' ? '∞' : before, quantityChange: -intValue(item.quantity), quantityAfter: product.quantity === '' ? '∞' : product.quantity, reason: number, dateTime: nowString(), updatedAt: nowString() };
      this.state.stockMovements.push(movement);
      this.smartPush('stockMovements', movement);
      this.smartPush('inventory', product);
    }
    this.state.invoices.push(invoice);
    this.cart = [];
    this.lastInvoice = null;
    this.persist(true, 'invoices', invoice);
    if (this.settings.autoPrintAfterSale) setTimeout(() => window.print(), 300);
    this.toast(`${this.t('sale_success')}: ${number}`);
    this.render();
  }

  saveNote(form) {
    const fd = new FormData(form);
    const item = { id: uid('note'), title: fd.get('title')?.toString() || '', body: fd.get('body')?.toString() || '', colorKey: 'default', pinned: false, updatedAt: Date.now() };
    this.upsert('notes', item); this.toast(this.t('saved')); this.render();
  }

  saveDebt(form) {
    const fd = new FormData(form);
    const item = { id: uid('debt'), customerName: fd.get('customerName')?.toString() || '', phone: fd.get('phone')?.toString() || '', amount: numberValue(fd.get('amount')), date: fd.get('date')?.toString() || today(), note: fd.get('note')?.toString() || '', updatedAt: nowString() };
    this.upsert('debts', item); this.toast(this.t('saved')); this.selectedManager = 'debts'; this.navigate('manager_content', { replace: true });
  }

  saveMaintenance(form) {
    const fd = new FormData(form);
    const item = { id: uid('maintenance'), customerName: fd.get('customerName')?.toString() || '', phone: fd.get('phone')?.toString() || '', problem: fd.get('problem')?.toString() || '', date: fd.get('date')?.toString() || today(), updatedAt: nowString() };
    this.upsert('maintenance', item); this.toast(this.t('saved')); this.selectedManager = 'maintenance'; this.navigate('manager_content', { replace: true });
  }

  saveExpense(form) {
    const fd = new FormData(form);
    const item = { id: uid('expense'), type: fd.get('type')?.toString() || '', amount: numberValue(fd.get('amount')), date: fd.get('date')?.toString() || today(), note: fd.get('note')?.toString() || '', updatedAt: nowString() };
    this.upsert('expenses', item); this.toast(this.t('saved')); this.render();
  }

  saveClosing(kind) {
    const view = kind === 'custom-close' ? 'custom' : kind === 'since-last-close' ? 'since' : 'daily';
    const data = this.closingData(view);
    const item = { id: uid('close'), date: today(), kind: view, cashTotal: data.sales - data.credit, creditTotal: data.credit, expensesTotal: data.expenses, returnsTotal: data.returns, netTotal: data.net, note: kind, updatedAt: nowString() };
    this.upsert('dailyClosings', item); this.toast(this.t('saved')); this.render();
  }

  upsert(collectionName, item) {
    const list = this.state[collectionName] || [];
    const index = list.findIndex((x) => x.id === item.id);
    if (index >= 0) list[index] = item; else list.push(item);
    this.state[collectionName] = list;
    this.persist(true, collectionName, item);
  }

  smartPush(collectionName, item) {
    this.persist(true, collectionName, item);
  }

  queueSync(collectionName, id) {
    if (!collectionName || !id) return;
    const key = `${collectionName}:${id}`;
    const pending = Array.isArray(this.state.pendingSync) ? [...this.state.pendingSync] : [];
    const pendingDeletes = Array.isArray(this.state.pendingDeletes) ? this.state.pendingDeletes : [];
    if (pendingDeletes.some((x) => x.key === key)) return;
    if (!pending.some((x) => x.key === key)) pending.push({ key, collectionName, id, queuedAt: nowString() });
    this.state.pendingSync = pending.slice(-1000);
    saveState(this.state);
  }

  queueDelete(collectionName, id) {
    if (!collectionName || !id) return;
    const key = `${collectionName}:${id}`;
    const pendingDeletes = Array.isArray(this.state.pendingDeletes) ? [...this.state.pendingDeletes] : [];
    if (!pendingDeletes.some((x) => x.key === key)) pendingDeletes.push({ key, collectionName, id, queuedAt: nowString() });
    this.state.pendingDeletes = pendingDeletes.slice(-1000);
    this.state.pendingSync = (this.state.pendingSync || []).filter((x) => x.key !== key);
    saveState(this.state);
  }

  async flushPendingDeletes() {
    if (!this.syncStatus.connected || !Array.isArray(this.state.pendingDeletes) || !this.state.pendingDeletes.length) return;
    const failed = [];
    for (const entry of this.state.pendingDeletes) {
      try { await this.smartSync.deleteOne(entry.collectionName, entry.id); }
      catch { failed.push(entry); }
    }
    this.state.pendingDeletes = failed;
    saveState(this.state);
    if (!failed.length) this.toast('تمت مزامنة الحذف المعلق');
  }

  async flushPendingSync() {
    if (!this.syncStatus.connected || !Array.isArray(this.state.pendingSync) || !this.state.pendingSync.length) return;
    const failed = [];
    const deletedKeys = new Set((this.state.pendingDeletes || []).map((x) => x.key));
    for (const entry of this.state.pendingSync) {
      if (deletedKeys.has(entry.key)) continue;
      const item = (this.state[entry.collectionName] || []).find((x) => x.id === entry.id);
      if (!item) continue;
      try { await this.smartSync.pushOne(entry.collectionName, item); }
      catch { failed.push(entry); }
    }
    this.state.pendingSync = failed;
    saveState(this.state);
    if (!failed.length) this.toast('تمت مزامنة التغييرات المحلية المعلقة');
  }

  deleteItem(collectionName, id) {
    if (!confirm(this.t('confirm_delete'))) return;
    const list = this.state[collectionName] || [];
    const item = list.find((x) => x.id === id);
    this.state[collectionName] = list.filter((x) => x.id !== id);
    const trashEntry = item ? {
      id: uid('trash'),
      kind: collectionName,
      originalId: item.id || id,
      title: item.name || item.title || item.number || item.type || item.productName || item.customerName || collectionName,
      payload: JSON.stringify(item),
      deletedAt: nowString(),
      updatedAt: nowString(),
    } : null;
    if (trashEntry) this.state.trash.push(trashEntry);
    const deleteKey = `${collectionName}:${id}`;
    this.state.pendingSync = (this.state.pendingSync || []).filter((x) => x.key !== deleteKey);
    this.persist(false);
    if (trashEntry) this.persist(true, 'trash', trashEntry);
    if (this.syncStatus.connected) {
      this.smartSync.deleteOne(collectionName, id).catch((err) => {
        this.queueDelete(collectionName, id);
        this.toast(err.message);
      });
    } else {
      this.queueDelete(collectionName, id);
    }
    this.toast(this.t('saved')); this.render();
  }

  trashPayload(item) {
    if (!item?.payload) return null;
    if (typeof item.payload === 'object') return { ...item.payload };
    try {
      const parsed = JSON.parse(item.payload);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  trashOriginalCollection(kind) {
    return ({
      customers: 'customers',
      customer: 'customers',
      inventory: 'inventory',
      product: 'inventory',
      debts: 'debts',
      debt: 'debts',
      maintenance: 'maintenance',
      suppliers: 'suppliers',
      supplier: 'suppliers',
      invoices: 'invoices',
      saleInvoices: 'invoices',
      returns: 'returns',
      stockMovements: 'stockMovements',
      purchases: 'purchases',
      expenses: 'expenses',
      dailyClosings: 'dailyClosings',
      notes: 'notes',
    })[kind] || kind;
  }

  removeDeletedMarkers(item) {
    const clean = { ...(item || {}) };
    delete clean.deletedAt;
    delete clean.deletedAtMillis;
    delete clean._syncedFromFirebase;
    return clean;
  }

  restoreTrashItem(id) {
    const trashItem = (this.state.trash || []).find((x) => x.id === id);
    if (!trashItem) return this.toast(this.t('no_results'));
    const collectionName = this.trashOriginalCollection(trashItem.kind);
    if (!collections.includes(collectionName) || collectionName === 'trash') return this.toast('نوع السجل الأصلي غير معروف');
    const payload = this.trashPayload(trashItem);
    if (!payload) return this.toast('بيانات العنصر المحذوف غير موجودة');
    const restored = this.removeDeletedMarkers(payload);
    restored.id = restored.id || trashItem.originalId || id;
    restored.updatedAt = nowString();
    restored.updatedAtMillis = Date.now();
    const list = Array.isArray(this.state[collectionName]) ? [...this.state[collectionName]] : [];
    const index = list.findIndex((x) => x.id === restored.id);
    if (index >= 0) list[index] = restored; else list.push(restored);
    this.state[collectionName] = list;
    this.state.trash = (this.state.trash || []).filter((x) => x.id !== id);
    const restoredKey = `${collectionName}:${restored.id}`;
    this.state.pendingDeletes = (this.state.pendingDeletes || []).filter((x) => x.key !== restoredKey);
    this.persist(false);
    this.persist(true, collectionName, restored);
    if (this.syncStatus.connected) this.smartSync.deleteOne('trash', id).catch((err) => { this.queueDelete('trash', id); this.toast(err.message); });
    else this.queueDelete('trash', id);
    this.toast(this.t('restored'));
    this.render();
  }

  deleteTrashPermanently(id) {
    if (!confirm(this.t('confirm_permanent_delete'))) return;
    this.state.trash = (this.state.trash || []).filter((x) => x.id !== id);
    this.persist(false);
    if (this.syncStatus.connected) this.smartSync.deleteOne('trash', id).catch((err) => { this.queueDelete('trash', id); this.toast(err.message); });
    else this.queueDelete('trash', id);
    this.toast(this.t('deleted_permanently'));
    this.render();
  }

  togglePin(collectionName, id) {
    const item = (this.state[collectionName] || []).find((x) => x.id === id);
    if (!item) return;
    item.pinned = !item.pinned;
    this.persist(true, collectionName, item);
    this.render();
  }

  openQuick(key) {
    const map = { inventory_form: 'inventory_form', customer_form: 'customer_form', debt_form: 'debt_form', maintenance_form: 'maintenance_form', notes_screen: 'notes_screen', calculator: 'calculator', invoices: 'invoices', general_management: 'general_management' };
    if (key === 'debt_form') this.selectedManager = 'debts';
    if (key === 'maintenance_form') this.selectedManager = 'maintenance';
    if (['customer_form', 'inventory_form'].includes(key)) this.editingId = null;
    this.navigate(map[key] || 'home');
  }

  openManagerAdd(kind) {
    if (kind === 'customers') { this.editingId = null; return this.navigate('customer_form'); }
    if (kind === 'inventory') { this.editingId = null; return this.navigate('inventory_form'); }
    if (kind === 'invoices' || kind === 'returns') return this.navigate('pos');
    if (kind === 'debts') { this.editingId = null; return this.navigate('debt_form'); }
    if (kind === 'maintenance') { this.editingId = null; return this.navigate('maintenance_form'); }
    if (kind === 'expenses') return this.navigate('expenses');
    if (kind === 'notes') return this.navigate('notes_screen');
    if (kind === 'dailyClosings') return this.navigate('close_center');
    if (['suppliers', 'purchases', 'stockMovements', 'trash'].includes(kind)) return this.navigate('manager_content');
    this.toast('هذه الإضافة المختصرة موجودة كإدارة عرض وتصدير في هذه النسخة.');
  }

  applyCustomColor() {
    const r = Math.max(0, Math.min(255, intValue(this.root.querySelector('#rgbR')?.value || 0)));
    const g = Math.max(0, Math.min(255, intValue(this.root.querySelector('#rgbG')?.value || 0)));
    const b = Math.max(0, Math.min(255, intValue(this.root.querySelector('#rgbB')?.value || 0)));
    this.settings.primaryColor = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    this.persist(false);
    this.syncAppSettings();
    this.toast(this.t('saved'));
    this.render();
  }

  hexToRgb(hex) {
    const h = String(hex || '#1976d2').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  async securityResetPassword() {
    const email = this.root.querySelector('#securityEmail')?.value?.trim() || this.settings.firebaseEmail || '';
    if (!email) return this.toast('اكتب البريد أولًا');
    this.settings.firebaseEmail = email;
    try { await this.smartSync.sendPasswordReset(email); this.toast('تم إرسال إعادة التعيين إلى البريد'); }
    catch (err) { this.toast(err.message || 'تعذر إرسال البريد'); }
    this.persist(false);
  }

  async securityChangePassword() {
    const current = this.root.querySelector('#currentPassword')?.value || '';
    const next = this.root.querySelector('#newPassword')?.value || '';
    const confirm = this.root.querySelector('#confirmPassword')?.value || '';
    if (!current || !next) return this.toast('اكتب الرمز الحالي والجديد');
    if (next !== confirm) return this.toast('تأكيد الرمز غير مطابق');
    if (next.length < 6) return this.toast('الرمز الجديد يجب ألا يقل عن 6 خانات');
    try { await this.smartSync.changePassword(current, next); this.toast('تم تغيير الرمز'); }
    catch (err) { this.toast(err.message || 'تعذر تغيير الرمز'); }
  }

  async firebaseLogin() {
    try {
      this.readFirebaseConfigFromForm();
      const email = this.root.querySelector('#firebaseEmail')?.value?.trim() || '';
      const password = this.root.querySelector('#firebasePassword')?.value || '';
      this.settings.firebaseEmail = email;
      await this.smartSync.login(email, password);
      this.settings.managerMode = true;
      this.settings.activeSyncCollections = [...collections];
      this.smartSync.startAllCollections(collections);
      this.persist(false);
      await this.flushPendingDeletes();
      await this.flushPendingSync();
      await this.smartSync.pushAppSettings(this.settings).catch((err) => this.toast(err.message));
      this.render();
    } catch (err) { this.toast(err.message); }
  }

  async firebaseLogout() {
    await this.smartSync.logout();
    this.settings.managerMode = false;
    this.persist(false);
    this.render();
  }


  toggleFirebaseSecrets() {
    this.root.querySelectorAll('.firebase-secret-input').forEach((input) => {
      input.type = input.type === 'password' ? 'text' : 'password';
    });
  }

  readFirebaseConfigFromForm() {
    const current = { ...(this.settings.firebaseConfig || {}) };
    ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'].forEach((key) => {
      const el = this.root.querySelector(`#firebase_${key}`);
      if (el) current[key] = el.value.trim();
    });
    this.settings.firebaseConfig = current;
    return current;
  }

  firebaseSaveConfig() {
    this.readFirebaseConfigFromForm();
    this.settings.firebaseEmail = this.root.querySelector('#firebaseEmail')?.value?.trim() || this.settings.firebaseEmail || '';
    this.persist(false);
    const status = getFirebaseConfigStatus();
    this.toast(status.ok ? 'تم حفظ إعدادات Firebase' : `إعدادات ناقصة: ${status.missing.join(', ')}`);
    this.render();
  }

  firebaseSaveEmail() {
    this.readFirebaseConfigFromForm();
    this.settings.firebaseEmail = this.root.querySelector('#firebaseEmail')?.value?.trim() || '';
    this.persist(false);
    this.toast(this.t('saved'));
    this.render();
  }

  async firebaseTest() {
    try {
      this.readFirebaseConfigFromForm();
      this.persist(false);
      const ready = await this.smartSync.init();
      this.toast(ready ? 'الاتصال جاهز' : this.t('firebase_disabled'));
      this.render();
    } catch (err) { this.toast(err.message); }
  }

  async firebaseResetPassword() {
    try {
      this.readFirebaseConfigFromForm();
      const email = this.root.querySelector('#firebaseEmail')?.value?.trim() || this.settings.firebaseEmail || '';
      if (!email) return this.toast('اكتب البريد أولًا');
      await this.smartSync.sendPasswordReset(email);
      this.settings.firebaseEmail = email;
      this.persist(false);
      this.toast('تم إرسال إعادة التعيين إلى البريد');
    } catch (err) { this.toast(err.message); }
  }

  async firebaseUploadLocal() {
    try {
      if (!this.syncStatus.connected) return this.toast('فعّل وضع المدير أولًا');
      await this.flushPendingDeletes();
      await this.flushPendingSync();
      this.toast('تمت مزامنة التغييرات المحلية المعلقة فقط');
    } catch (err) { this.toast(err.message); }
  }

  async importBackupFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const imported = importBackupText(text);
      this.state = imported.state;
      if (imported.settings) this.settings = imported.settings;
      this.persist(false); this.toast(this.t('saved')); this.render();
    } catch (err) { this.toast(err.message); }
  }

  handleCalcKey(key) {
    const input = this.root.querySelector('#calcInput');
    if (!input) return;
    if (key === 'C') input.value = '';
    else if (key === '⌫') input.value = input.value.slice(0, -1);
    else if (key === '=') return this.calculate();
    else if (key === 'π') input.value += 'π';
    else if (key === 'e') input.value += 'e';
    else if (['sin','cos','tan','log','ln','√'].includes(key)) input.value += `${key}(`;
    else if (key === 'x²') input.value += '^2';
    else input.value += key;
    input.focus({ preventScroll: true });
  }

  calculate() {
    const input = this.root.querySelector('#calcInput');
    const result = this.root.querySelector('#calcResult');
    const history = this.root.querySelector('#calcHistory');
    if (!input || !result) return;
    try {
      const original = input.value.trim();
      if (!original) return;
      let expr = original
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/,/g, '.')
        .replace(/π/g, 'Math.PI')
        .replace(/\be\b/g, 'Math.E')
        .replace(/√\(/g, 'Math.sqrt(')
        .replace(/sin\(/g, 'Math.sin(')
        .replace(/cos\(/g, 'Math.cos(')
        .replace(/tan\(/g, 'Math.tan(')
        .replace(/log\(/g, 'Math.log10(')
        .replace(/ln\(/g, 'Math.log(')
        .replace(/(\d+(?:\.\d+)?|\))\s*%/g, '($1/100)')
        .replace(/\^/g, '**');
      if (!expr || /[+\-*/.]$/.test(expr.trim())) throw new Error('bad expression');
      if (/[^0-9+\-*/().\sMathPIElogsqrtincsta**]/.test(expr.replace(/Math\.(PI|E|sin|cos|tan|log10|log|sqrt)/g, ''))) throw new Error('bad chars');
      const value = Function('Math', `"use strict"; return (${expr})`)(Math);
      if (!Number.isFinite(Number(value))) throw new Error('bad result');
      const formatted = money(Number(value.toFixed(10)));
      result.textContent = formatted;
      this.calcHistory.unshift({ id: uid('calc'), expression: original, result: formatted, at: nowString() });
      this.calcHistory = this.calcHistory.slice(0, 30);
      this.state.calculatorHistory = this.calcHistory;
      this.persist(false);
      if (history) history.innerHTML = this.renderCalcHistory();
      input.focus({ preventScroll: true });
    } catch {
      result.textContent = 'خطأ';
    }
  }

  renderCalcHistory() {
    return (this.calcHistory || []).length
      ? this.calcHistory.slice(0, 12).map((item) => `<div class="calc-history-line"><span>${this.escape(item.expression)}</span><b>${this.escape(item.result)}</b></div>`).join('')
      : '<div class="hint">تظهر العمليات هنا وتحفظ محليًا.</div>';
  }

  openReportManager(kind) {
    const map = { customers: 'customers', inventory: 'inventory', maintenance: 'maintenance', debts: 'debts', invoices: 'invoices', sales: 'invoices', expenses: 'expenses', returns: 'returns', stock_movements: 'stockMovements', profit: 'invoices', profit_raw: 'invoices' };
    this.selectedManager = map[kind] || 'customers';
    this.navigate('manager_home');
  }

  askResetReport(kind) {
    this.showConfirm('تأكيد التصفير', `سيتم تصفير بيانات قسم: ${this.reportTitleByKind(kind)} فقط. هل تريد المتابعة؟`, 'reset-report', kind);
  }

  resetReport(kind) {
    const map = { customers: 'customers', inventory: 'inventory', maintenance: 'maintenance', debts: 'debts', invoices: 'invoices', sales: 'invoices', expenses: 'expenses', returns: 'returns', stock_movements: 'stockMovements' };
    const collectionName = map[kind];
    if (!collectionName) return this.toast('هذا التقرير لا يملك تصفير مباشر');
    this.state[collectionName] = [];
    if (kind === 'sales') this.state.invoices = [];
    this.persist(false);
    this.toast('تم التصفير');
    this.render();
  }

  reportTitleByKind(kind) {
    const map = { customers: this.t('customer_reports'), inventory: this.t('inventory_reports'), maintenance: this.t('maintenance_reports'), debts: this.t('debt_reports'), invoices: this.t('invoice_reports'), sales: this.t('sales_reports'), expenses: this.t('expense_reports'), returns: this.t('return_reports'), stock_movements: this.t('stock_movement_management') };
    return map[kind] || kind;
  }

  reportCard(kind, title) {
    const body = this.reportText(kind);
    return this.card(`<h2>${this.reportIcon(kind)} ${title}</h2><div class="actions two"><button data-reset-report="${kind}">🧹 ${this.t('reset')}</button><button data-report-manager="${kind}">⚙️ ${this.t('management')}</button></div><p>${this.escape(body.split('\n').slice(0, 4).join('\n'))}</p>${this.exportButtons(title, body)}`);
  }

  exportButtons(title, body) {
    const safeTitle = this.escapeAttr(title);
    const safeBody = this.escapeAttr(body);
    return `<div class="actions three"><button data-export="pdf" data-title="${safeTitle}" data-body="${safeBody}">📄 ${this.t('pdf')}</button><button data-export="xls" data-title="${safeTitle}" data-body="${safeBody}">📊 ${this.t('excel')}</button><button data-export="doc" data-title="${safeTitle}" data-body="${safeBody}">📝 ${this.t('word')}</button></div>`;
  }

  exportReport(format, title, body) {
    const cleanTitle = title || 'All Optics Report';
    const text = body || '';
    if (format === 'pdf') return this.downloadPdf(cleanTitle, text);
    if (format === 'xls') return this.download(`${cleanTitle}.xls`, `<html><meta charset="utf-8"><body><table><tr><td>${this.escape(text).replace(/\n/g, '</td></tr><tr><td>')}</td></tr></table></body></html>`, 'application/vnd.ms-excel;charset=utf-8');
    if (format === 'doc') return this.download(`${cleanTitle}.doc`, `<html dir="${this.settings.direction}"><meta charset="utf-8"><body><h1>${this.escape(cleanTitle)}</h1><pre>${this.escape(text)}</pre></body></html>`, 'application/msword;charset=utf-8');
  }

  downloadPdf(title, text) {
    const plain = `${title}\n\n${text}`.split('\n').map((line) => line.replace(/[\r\n]/g, ' ').slice(0, 92));
    const objects = [];
    const esc = (v) => String(v).replace(/[\\()]/g, '\\$&').replace(/[^\x20-\x7E]/g, '?');
    const lines = plain.map((line, i) => `BT /F1 12 Tf 50 ${790 - i * 18} Td (${esc(line)}) Tj ET`).join('\n');
    objects.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj');
    objects.push('2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj');
    objects.push('3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj');
    objects.push('4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj');
    objects.push(`5 0 obj << /Length ${lines.length} >> stream\n${lines}\nendstream endobj`);
    let pdf = '%PDF-1.4\n';
    const xref = [0];
    objects.forEach((obj) => { xref.push(pdf.length); pdf += obj + '\n'; });
    const start = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    xref.slice(1).forEach((pos) => { pdf += `${String(pos).padStart(10, '0')} 00000 n \n`; });
    pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
    this.download(`${title}.pdf`, pdf, 'application/pdf');
  }

  reportText(kind) {
    const from = this.dateFilter.from;
    const to = this.dateFilter.to;
    const customers = this.state.customers;
    const inventory = this.state.inventory;
    const invoices = this.state.invoices.filter((i) => dateInRange(i.dateTime, from, to));
    const expenses = this.state.expenses.filter((i) => dateInRange(i.date, from, to));
    const returns = this.state.returns.filter((i) => dateInRange(i.dateTime, from, to));
    const salesTotal = invoices.reduce((s, i) => s + invoiceTotal(i), 0);
    const cost = invoices.reduce((sum, inv) => sum + (inv.items || []).reduce((s, item) => {
      const p = inventory.find((x) => x.id === item.inventoryId);
      return s + Number(item.quantity || 0) * Number(p?.buyPrice || 0);
    }, 0), 0);
    const lines = {
      customers: `${this.t('customer_reports')}\n${this.t('total')}: ${customers.length}\nVIP: ${customers.filter((c) => c.category === 'VIP').length}\n${this.t('exams')}: ${customers.reduce((s, c) => s + (c.exams?.length || 0), 0)}`,
      inventory: `${this.t('inventory_reports')}\n${this.t('total')}: ${inventory.length}\n${this.t('value')}: ${money(inventory.reduce((s, i) => s + this.quantityForValue(i) * Number(i.sellPrice || 0), 0))}`,
      maintenance: `${this.t('maintenance_reports')}\n${this.t('total')}: ${this.state.maintenance.length}`,
      debts: `${this.t('debt_reports')}\n${this.t('total')}: ${this.state.debts.length}\n${this.t('value')}: ${money(this.state.debts.reduce((s, d) => s + Number(d.amount || 0), 0))}`,
      invoices: `${this.t('invoice_reports')}\n${this.t('total')}: ${invoices.length}\n${this.t('total')}: ${money(salesTotal)}`,
      sales: `${this.t('sales_reports')}\n${this.t('total')}: ${money(salesTotal)}\n${this.t('invoices')}: ${invoices.length}`,
      profit_raw: `${this.t('profit_raw_report')}\n${this.t('total')}: ${money(salesTotal)}\n${this.t('buy_price')}: ${money(cost)}\n${this.t('value')}: ${money(salesTotal - cost)}`,
      profit: `${this.t('profit_normal_report')}\n${this.t('total')}: ${money(salesTotal)}\n${this.t('expenses')}: ${money(expenses.reduce((s, e) => s + Number(e.amount || 0), 0))}\n${this.t('value')}: ${money(salesTotal - expenses.reduce((s, e) => s + Number(e.amount || 0), 0))}`,
      expenses: `${this.t('expense_reports')}\n${this.t('total')}: ${expenses.length}\n${this.t('value')}: ${money(expenses.reduce((s, e) => s + Number(e.amount || 0), 0))}`,
      returns: `${this.t('return_reports')}\n${this.t('total')}: ${returns.length}`,
      stock_movements: `${this.t('stock_movement_management')}\n${this.t('total')}: ${this.state.stockMovements.length}`,
      suppliers: `${this.t('supplier_management')}\n${this.t('total')}: ${this.state.suppliers.length}`,
      purchases: `${this.t('purchases')}\n${this.t('total')}: ${this.state.purchases.length}\n${this.t('value')}: ${money(this.state.purchases.reduce((s, p) => s + Number(p.amount || p.total || p.totalAmount || 0), 0))}`,
      dailyClosings: `${this.t('closing')}\n${this.t('total')}: ${this.state.dailyClosings.length}`,
      notes: `${this.t('app_notes')}\n${this.t('total')}: ${this.state.notes.length}`,
      trash: `${this.t('trash')}\n${this.t('total')}: ${this.state.trash.length}`,
    };
    return lines[kind] || Object.values(lines).join('\n\n');
  }

  invoiceCard(inv) {
    return this.card(`<h2>${this.escape(inv.number)}</h2><p>${this.t('customers')}: ${this.escape(inv.customerName || this.t('without_customer'))}</p><p>${inv.dateTime}</p><p>${this.t('total')}: ${money(invoiceTotal(inv))}</p><p>${this.t('remaining')}: ${money(invoiceRemaining(inv))}</p>`);
  }

  genericCard(name, item) {
    const title = item.name || item.title || item.number || item.productName || item.customerName || this.collectionLabel(name);
    const body = Object.entries(item).filter(([k]) => !['id', 'payload'].includes(k)).slice(0, 7).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join('\n');
    const trashActions = name === 'trash' ? `<div class="actions two"><button class="primary" data-restore-trash="${this.escapeAttr(item.id)}">↩️ ${this.t('restore')}</button><button class="danger" data-delete-trash-permanent="${this.escapeAttr(item.id)}">🗑️ ${this.t('delete_permanently')}</button></div>` : '';
    const deleteActions = name !== 'trash' && collections.includes(name) ? `<div class="actions"><button class="danger" data-delete-collection="${this.escapeAttr(name)}" data-delete-item="${this.escapeAttr(item.id)}">🗑️ ${this.t('delete')}</button></div>` : '';
    return this.card(`<h2>${this.collectionLabel(name)} - ${this.escape(title)}</h2><pre>${this.escape(body)}</pre>${trashActions}${deleteActions}`);
  }

  managerCard(kind) {
    return this.colorCard(this.managerTitle(kind), this.managerDesc(kind) + `\n${this.t('total')}: ${this.managerCount(kind)}`, managerIcons[kind] || '⚙️', managerColors[kind] || '#1976d2', `data-manager-kind="${kind}"`);
  }

  managerCollection(kind) {
    const map = { customers: 'customers', inventory: 'inventory', debts: 'debts', maintenance: 'maintenance', suppliers: 'suppliers', invoices: 'invoices', returns: 'returns', stockMovements: 'stockMovements', purchases: 'purchases', expenses: 'expenses', dailyClosings: 'dailyClosings', notes: 'notes', trash: 'trash' };
    return map[kind] || kind;
  }

  reportKindFromManager(kind) { return kind === 'stockMovements' ? 'stock_movements' : kind; }

  managerTitle(kind) {
    const map = { customers: 'customer_management', inventory: 'inventory_management', debts: 'debt_management', maintenance: 'maintenance_management', suppliers: 'supplier_management', invoices: 'invoice_management', returns: 'return_management', stockMovements: 'stock_movement_management', expenses: 'expense_management', trash: 'trash' };
    const fallback = { purchases: this.t('purchases'), dailyClosings: this.t('closing'), notes: this.t('app_notes') };
    return map[kind] ? this.t(map[kind]) : (fallback[kind] || this.collectionLabel(kind));
  }
  managerDesc(kind) {
    const map = { customers: 'customer_management_desc', inventory: 'inventory_management_desc', debts: 'debt_management_desc', maintenance: 'maintenance_management_desc', invoices: 'invoice_management_desc', expenses: 'expense_management_desc', returns: 'return_management_desc', stockMovements: 'stock_movements_desc', trash: 'trash_desc' };
    const fallback = { suppliers: 'عرض وحذف الموردين المتزامنين', purchases: 'عرض وحذف المشتريات المتزامنة', dailyClosings: 'عرض وحذف الإغلاقات المحفوظة', notes: 'عرض وحذف الملاحظات' };
    return map[kind] ? this.t(map[kind]) : (fallback[kind] || this.t('general_management_desc'));
  }
  managerAddTitle(kind) {
    const map = { customers: 'add_customer', inventory: 'add_inventory', debts: 'add_debt', maintenance: 'add_maintenance', invoices: 'new_sale', expenses: 'add_expense', returns: 'sale', stockMovements: 'view_content', suppliers: 'view_content', purchases: 'view_content', dailyClosings: 'view_content', notes: 'app_notes', trash: 'view_content' };
    return this.t(map[kind] || 'view_content');
  }
  managerCount(kind) { return (this.state[this.managerCollection(kind)] || []).length; }

  filteredCustomers(q = this.search) {
    const s = (q || '').toLowerCase();
    return this.state.customers.filter((c) => !s || JSON.stringify(c).toLowerCase().includes(s)).slice().sort((a, b) => Number(b.pinned) - Number(a.pinned)).reverse();
  }
  filteredInventory(q = this.search) {
    const s = (q || '').toLowerCase();
    return this.state.inventory.filter((i) => !s || JSON.stringify(i).toLowerCase().includes(s)).slice().sort((a, b) => Number(b.pinned) - Number(a.pinned)).reverse();
  }

  displayQuantity(item) { return item.quantity === '' || item.quantity == null ? '∞' : item.quantity; }
  quantityForValue(item) { return item.quantity === '' || item.quantity == null ? 0 : Number(item.quantity || 0); }

  totalExpenses() { return this.state.expenses.reduce((s, e) => s + Number(e.amount || 0), 0); }
  totalSales() { return this.state.invoices.reduce((s, i) => s + invoiceTotal(i), 0); }
  totalRemaining() { return this.state.invoices.reduce((s, i) => s + invoiceRemaining(i), 0); }
  totalReturns() { return this.state.returns.reduce((s, r) => s + Number(r.quantity || 0), 0); }

  examOneLine(e) { return `${e.date || ''} OD ${e.odSph || ''}/${e.odCyl || ''}×${e.odAxis || ''} | OS ${e.osSph || ''}/${e.osCyl || ''}×${e.osAxis || ''}`; }
  quickCard(key) {
    const deleteMark = this.quickEditMode ? '<em class="delete-badge">×</em>' : '';
    return `<button class="action-card" data-quick="${key}"><span>${this.quickIcon(key)}</span><b>${this.quickTitle(key)}</b>${deleteMark}</button>`;
  }
  quickTitle(key) { return ({ inventory_form: this.t('add_inventory'), customer_form: this.t('add_customer'), debt_form: this.t('add_debt'), maintenance_form: this.t('add_maintenance'), notes_screen: this.t('app_notes'), calculator: this.t('calculator'), invoices: this.t('invoices'), general_management: this.t('general_management') })[key] || key; }
  quickIcon(key) { return ({ inventory_form: '▣', customer_form: '👤', debt_form: '💰', maintenance_form: '🛠️', notes_screen: '📝', calculator: '🧮', invoices: '📑', general_management: '⚙️' })[key] || '▣'; }
  collectionLabel(name) { return ({ customers: this.t('customers'), inventory: this.t('inventory'), debts: this.t('debts'), maintenance: this.t('maintenance'), suppliers: 'الموردين', invoices: this.t('invoices'), returns: this.t('returns'), stockMovements: this.t('stock_movements'), purchases: this.t('purchases'), expenses: this.t('expenses'), dailyClosings: this.t('closing'), trash: this.t('trash'), notes: this.t('app_notes') })[name] || name; }
  reportIcon(kind) { return ({ customers: '👥', inventory: '📦', maintenance: '🛠️', debts: '💰', invoices: '📑', sales: '🧾', profit_raw: '📈', profit: '📊', expenses: '💸', returns: '↩️', stock_movements: '🔁' })[kind] || '▤'; }

  card(inner) { return `<section class="card">${inner}</section>`; }
  stat(label, value) { return `<div class="stat"><b>${value}</b><span>${label}</span></div>`; }
  actionCard(title, icon, attrs) { return `<button class="action-card" ${attrs || ''}><span>${icon}</span><b>${title}</b></button>`; }
  colorCard(title, desc, icon, color, attrs) { return `<button class="color-card" style="--card-color:${color}" ${attrs || ''}><span class="icon">${icon}</span><b>${title}</b><small>${desc}</small></button>`; }
  empty(text) { return `<div class="empty">${text}</div>`; }
  download(filename, content, type = 'text/plain') { const blob = new Blob([content], { type }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename.replace(/[\\/:*?"<>|]/g, '-'); a.click(); URL.revokeObjectURL(url); }
  escape(v) { return String(v ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m])); }
  escapeAttr(v) { return this.escape(v).replace(/'/g, '&#39;'); }
}
