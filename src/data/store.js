const STORAGE_KEY = 'all_optics_web_51_state';
const SETTINGS_KEY = 'all_optics_web_51_settings';

export const collections = [
  'customers',
  'inventory',
  'debts',
  'maintenance',
  'suppliers',
  'invoices',
  'returns',
  'stockMovements',
  'purchases',
  'expenses',
  'dailyClosings',
  'trash',
  'notes',
];

export function uid(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return `${prefix}_${crypto.randomUUID()}`;
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function today() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function nowString() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function emptyState() {
  return {
    version: 52,
    customers: [],
    inventory: [],
    debts: [],
    maintenance: [],
    suppliers: [],
    invoices: [],
    returns: [],
    stockMovements: [],
    purchases: [],
    expenses: [],
    dailyClosings: [],
    trash: [],
    notes: [],
    quickShortcuts: ['inventory_form', 'customer_form', 'debt_form', 'maintenance_form', 'notes_screen', 'calculator', 'invoices', 'general_management'],
    lastSyncAt: '',
    calculatorHistory: [],
    pendingSync: [],
    pendingDeletes: [],
  };
}

export function defaultSettings() {
  return {
    language: 'ar',
    direction: 'rtl',
    theme: 'light',
    primaryColor: '#1976d2',
    bigText: false,
    autoPrintAfterSale: false,
    managerMode: false,
    firebaseEmail: '',
    firebaseConfig: {
      apiKey: '',
      authDomain: '',
      projectId: '',
      storageBucket: '',
      messagingSenderId: '',
      appId: '',
    },
    activeSyncCollections: [],
    layoutMode: 'mobile',
    compactView: false,
    calculatorMode: 'basic',
    desktopNavCollapsed: false,
    zoomLevel: 1,
  };
}

export function loadState() {
  try {
    const keys = [STORAGE_KEY, 'all_optics_web_50_state', 'all_optics_web_49_state', 'all_optics_web_48_state', 'all_optics_web_47_state', 'all_optics_web_46_state'];
    for (const key of keys) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw || 'null');
      if (parsed) return normalizeState(parsed);
    }
    return emptyState();
  } catch {
    return emptyState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
}

export function loadSettings() {
  try {
    const keys = [SETTINGS_KEY, 'all_optics_web_50_settings', 'all_optics_web_49_settings', 'all_optics_web_48_settings', 'all_optics_web_47_settings', 'all_optics_web_46_settings'];
    for (const key of keys) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw || 'null');
      if (parsed) return { ...defaultSettings(), ...parsed, firebaseConfig: { ...defaultSettings().firebaseConfig, ...(parsed.firebaseConfig || {}) } };
    }
    return defaultSettings();
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...defaultSettings(), ...settings }));
}

export function normalizeState(state) {
  const base = emptyState();
  const merged = { ...base, ...(state || {}) };
  collections.forEach((name) => {
    if (!Array.isArray(merged[name])) merged[name] = [];
  });
  if (!Array.isArray(merged.quickShortcuts)) merged.quickShortcuts = base.quickShortcuts;
  if (!Array.isArray(merged.calculatorHistory)) merged.calculatorHistory = [];
  if (!Array.isArray(merged.pendingSync)) merged.pendingSync = [];
  if (!Array.isArray(merged.pendingDeletes)) merged.pendingDeletes = [];
  return merged;
}

export function money(value) {
  const n = Number(value || 0);
  if (Number.isNaN(n)) return '0';
  return n.toLocaleString('ar-IQ', { maximumFractionDigits: 2 });
}

export function numberValue(value) {
  const n = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export function intValue(value) {
  const n = parseInt(String(value ?? '').replace(',', '.'), 10);
  return Number.isFinite(n) ? n : 0;
}

export function dateInRange(dateText, fromDate, toDate) {
  const d = String(dateText || '').slice(0, 10);
  if (!d) return true;
  if (fromDate && d < fromDate) return false;
  if (toDate && d > toDate) return false;
  return true;
}

export function invoiceTotal(invoice) {
  const subtotal = invoice.items?.reduce((sum, item) => sum + (Number(item.quantity || 0) * Number(item.unitPrice || 0)) - Number(item.discount || 0), 0) || Number(invoice.subtotal || 0);
  return Math.max(0, subtotal - Number(invoice.discount || 0));
}

export function invoiceRemaining(invoice) {
  return Math.max(0, invoiceTotal(invoice) - Number(invoice.paid || 0));
}

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function exportBackup(state, settings) {
  return JSON.stringify({ app: 'All Optics Web', version: 51, exportedAt: nowString(), state: normalizeState(state), settings: { ...defaultSettings(), ...settings } }, null, 2);
}

export function importBackupText(text) {
  const parsed = JSON.parse(text);
  if (parsed.state) return { state: normalizeState(parsed.state), settings: { ...defaultSettings(), ...(parsed.settings || {}) } };
  return { state: normalizeState(parsed), settings: null };
}
