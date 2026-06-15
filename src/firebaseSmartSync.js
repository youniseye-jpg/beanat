const FIREBASE_APP_URL = 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
const FIREBASE_AUTH_URL = 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
const FIREBASE_FIRESTORE_URL = 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';

export const collectionMap = {
  customers: 'customers',
  inventory: 'inventory',
  debts: 'debts',
  maintenance: 'maintenance',
  suppliers: 'suppliers',
  invoices: 'saleInvoices',
  returns: 'returns',
  stockMovements: 'stockMovements',
  purchases: 'purchases',
  expenses: 'expenses',
  dailyClosings: 'dailyClosings',
  trash: 'trash',
  notes: 'notes',
};

const requiredConfigFields = ['apiKey', 'authDomain', 'projectId', 'appId'];
const runtimeSettingsKeys = ['all_optics_web_51_settings', 'all_optics_web_50_settings', 'all_optics_web_49_settings', 'all_optics_web_48_settings', 'all_optics_web_47_settings', 'all_optics_web_46_settings'];
const DEVICE_KEY = 'all_optics_web_device_id';

function deviceId() {
  if (typeof localStorage === 'undefined') return 'web-device';
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = `web_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

function runtimeConfig() {
  if (typeof localStorage === 'undefined') return {};
  for (const key of runtimeSettingsKeys) {
    try {
      const settings = JSON.parse(localStorage.getItem(key) || 'null');
      if (settings?.firebaseConfig && typeof settings.firebaseConfig === 'object') return settings.firebaseConfig;
    } catch {}
  }
  return {};
}

function envConfig() {
  const runtime = runtimeConfig();
  return {
    apiKey: runtime.apiKey || import.meta.env.VITE_FIREBASE_API_KEY || import.meta.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
    authDomain: runtime.authDomain || import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || import.meta.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
    projectId: runtime.projectId || import.meta.env.VITE_FIREBASE_PROJECT_ID || import.meta.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
    storageBucket: runtime.storageBucket || import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || import.meta.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: runtime.messagingSenderId || import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || import.meta.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: runtime.appId || import.meta.env.VITE_FIREBASE_APP_ID || import.meta.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
  };
}

export function getFirebaseConfigStatus() {
  const cfg = envConfig();
  const missing = requiredConfigFields.filter((field) => !String(cfg[field] || '').trim());
  return { ok: missing.length === 0, missing, config: cfg };
}

export function hasFirebaseConfig() {
  return getFirebaseConfigStatus().ok;
}

function toPlainValue(value) {
  if (!value) return value;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (value.seconds && typeof value.seconds === 'number') return value.seconds * 1000;
  if (Array.isArray(value)) return value.map(toPlainValue);
  if (typeof value === 'object') {
    const out = {};
    Object.entries(value).forEach(([key, val]) => { out[key] = toPlainValue(val); });
    return out;
  }
  return value;
}

function normalizeDoc(docSnap) {
  const raw = docSnap.data() || {};
  const data = toPlainValue(raw);
  return { id: data.id || docSnap.id, ...data };
}

function hexToAndroidColor(hex) {
  const clean = String(hex || '#1976d2').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((x) => x + x).join('') : clean.padStart(6, '0').slice(0, 6);
  const unsigned = parseInt(`ff${full}`, 16) >>> 0;
  return unsigned > 0x7fffffff ? unsigned - 0x100000000 : unsigned;
}

function androidColorToHex(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  const unsigned = n >>> 0;
  return `#${(unsigned & 0x00ffffff).toString(16).padStart(6, '0')}`;
}

function webLangToAndroid(lang) {
  return ({ ar: 'العربية', en: 'English', tr: 'Türkçe', tk: 'Türkmençe', ku: 'کوردی', zh: '中文', ru: 'Русский', hi: 'हिन्दी', fa: 'فارسی', de: 'Deutsch' })[lang] || lang || 'العربية';
}

function androidLangToWeb(lang) {
  return ({ 'العربية': 'ar', English: 'en', 'Türkçe': 'tr', 'Türkmençe': 'tk', 'کوردی': 'ku', '中文': 'zh', 'Русский': 'ru', 'हिन्दी': 'hi', 'فارسی': 'fa', Deutsch: 'de' })[lang] || lang || 'ar';
}

export class FirebaseSmartSync {
  constructor({ getState, setState, getSettings, setSettings, onStatus, onDelta }) {
    this.getState = getState;
    this.setState = setState;
    this.getSettings = getSettings || (() => ({}));
    this.setSettings = setSettings || (() => {});
    this.onStatus = onStatus || (() => {});
    this.onDelta = onDelta || (() => {});
    this.app = null;
    this.auth = null;
    this.db = null;
    this.user = null;
    this.firestore = null;
    this.unsubscribers = new Map();
    this.ready = false;
    this.deviceId = deviceId();
  }

  async init() {
    const status = getFirebaseConfigStatus();
    if (!status.ok) {
      this.onStatus({ connected: false, message: `Firebase config missing: ${status.missing.join(', ')}` });
      return false;
    }
    const configKey = JSON.stringify(status.config);
    if (this.ready && this.configKey === configKey) return true;
    if (this.ready && this.configKey !== configKey) {
      await this.logout().catch(() => {});
      this.ready = false;
      this.app = null;
      this.auth = null;
      this.db = null;
    }
    const appMod = await import(/* @vite-ignore */ FIREBASE_APP_URL);
    const authMod = await import(/* @vite-ignore */ FIREBASE_AUTH_URL);
    const firestoreMod = await import(/* @vite-ignore */ FIREBASE_FIRESTORE_URL);
    this.firestore = firestoreMod;
    const existingApp = appMod.getApps().find((item) => item.name === 'all-optics-runtime');
    this.app = existingApp || appMod.initializeApp(status.config, 'all-optics-runtime');
    this.configKey = configKey;
    this.auth = authMod.getAuth(this.app);
    this.db = firestoreMod.getFirestore(this.app);
    firestoreMod.enableIndexedDbPersistence(this.db).catch(() => {});
    this.ready = true;
    this.onStatus({ connected: false, message: 'Firebase ready' });
    return true;
  }

  async login(email, password) {
    await this.init();
    const authMod = await import(/* @vite-ignore */ FIREBASE_AUTH_URL);
    const cred = await authMod.signInWithEmailAndPassword(this.auth, email, password);
    this.user = cred.user;
    const active = await this.verifyActiveAdmin();
    if (!active) throw new Error('هذا المستخدم ليس مديرًا فعالًا داخل admins/{uid}');
    this.onStatus({ connected: true, message: 'المزامنة التلقائية مفعلة', uid: this.user.uid });
    return this.user;
  }

  async sendPasswordReset(email) {
    await this.init();
    const authMod = await import(/* @vite-ignore */ FIREBASE_AUTH_URL);
    await authMod.sendPasswordResetEmail(this.auth, email);
    return true;
  }

  async changePassword(currentPassword, newPassword) {
    await this.init();
    const authMod = await import(/* @vite-ignore */ FIREBASE_AUTH_URL);
    const user = this.auth?.currentUser;
    if (!user?.email) throw new Error('فعّل وضع المدير أولًا');
    const credential = authMod.EmailAuthProvider.credential(user.email, currentPassword);
    await authMod.reauthenticateWithCredential(user, credential);
    await authMod.updatePassword(user, newPassword);
    return true;
  }

  async logout() {
    this.stopAll();
    if (this.auth) {
      const authMod = await import(/* @vite-ignore */ FIREBASE_AUTH_URL);
      await authMod.signOut(this.auth);
    }
    this.user = null;
    this.onStatus({ connected: false, message: 'Signed out' });
  }

  async verifyActiveAdmin() {
    if (!this.user || !this.firestore) return false;
    const { doc, getDoc } = this.firestore;
    const snap = await getDoc(doc(this.db, 'admins', this.user.uid));
    if (!snap.exists()) return false;
    const data = snap.data();
    return data.active === true && ['owner', 'admin', 'manager', 'staff', 'inventory', 'accountant'].includes(data.role);
  }

  startCollection(localName) {
    if (!this.ready || !this.user || this.unsubscribers.has(localName)) return;
    const remoteName = collectionMap[localName];
    if (!remoteName) return;
    const { collection, onSnapshot } = this.firestore;
    const unsub = onSnapshot(collection(this.db, remoteName), (snapshot) => {
      const state = this.getState();
      const current = Array.isArray(state[localName]) ? [...state[localName]] : [];
      snapshot.docChanges().forEach((change) => {
        const data = normalizeDoc(change.doc);
        const index = current.findIndex((item) => item.id === data.id);
        if (change.type === 'removed' || data.deletedAt) {
          if (index >= 0) current.splice(index, 1);
          this.onDelta({ collection: localName, type: 'removed', id: data.id });
          return;
        }
        if (index >= 0) current[index] = { ...current[index], ...data, _syncedFromFirebase: true };
        else current.unshift({ ...data, _syncedFromFirebase: true });
        this.onDelta({ collection: localName, type: change.type, id: data.id });
      });
      this.setState({ ...state, [localName]: current, lastSyncAt: new Date().toISOString() });
    }, (error) => {
      this.onStatus({ connected: false, message: error.message });
    });
    this.unsubscribers.set(localName, unsub);
  }

  startAllCollections(localNames = []) {
    localNames.forEach((name) => this.startCollection(name));
    this.listenAppSettings();
  }

  stopCollection(localName) {
    const unsub = this.unsubscribers.get(localName);
    if (unsub) unsub();
    this.unsubscribers.delete(localName);
  }

  stopAll() {
    [...this.unsubscribers.values()].forEach((fn) => fn());
    this.unsubscribers.clear();
  }

  async pushOne(localName, item) {
    if (!this.ready || !this.user) return false;
    const remoteName = collectionMap[localName];
    if (!remoteName || !item?.id) return false;
    const { doc, setDoc, serverTimestamp } = this.firestore;
    const payload = {
      ...item,
      id: item.id,
      updatedAt: serverTimestamp(),
      updatedAtMillis: Date.now(),
      sourceDevice: this.deviceId,
      sourcePlatform: 'web',
      syncedBy: this.user.uid,
    };
    delete payload._syncedFromFirebase;
    await setDoc(doc(this.db, remoteName, item.id), payload, { merge: true });
    return true;
  }

  async uploadAll(localNames = []) {
    if (!this.ready || !this.user) return 0;
    let count = 0;
    for (const localName of localNames) {
      const state = this.getState();
      const items = Array.isArray(state[localName]) ? state[localName] : [];
      for (const item of items) {
        if (!item?.id) continue;
        await this.pushOne(localName, item);
        count += 1;
      }
    }
    return count;
  }

  async deleteOne(localName, id) {
    if (!this.ready || !this.user) return false;
    const remoteName = collectionMap[localName];
    if (!remoteName || !id) return false;
    const { doc, setDoc, serverTimestamp } = this.firestore;
    await setDoc(doc(this.db, remoteName, id), { deletedAt: serverTimestamp(), deletedAtMillis: Date.now(), sourceDevice: this.deviceId, sourcePlatform: 'web', syncedBy: this.user.uid }, { merge: true });
    return true;
  }

  listenAppSettings() {
    if (!this.ready || !this.user || this.unsubscribers.has('appSettings:main')) return;
    const { doc, onSnapshot } = this.firestore;
    const unsub = onSnapshot(doc(this.db, 'appSettings', 'main'), (snap) => {
      if (!snap.exists()) return;
      const data = toPlainValue(snap.data() || {});
      if (data.sourceDevice === this.deviceId) return;
      const settings = { ...this.getSettings() };
      let changed = false;
      const color = androidColorToHex(data.primaryColor);
      if (color) { settings.primaryColor = color; changed = true; }
      if (typeof data.darkMode === 'boolean') { settings.theme = data.darkMode ? 'dark' : 'light'; changed = true; }
      if (typeof data.bigText === 'boolean') { settings.bigText = data.bigText; changed = true; }
      if (typeof data.compactMode === 'boolean') { settings.compactView = data.compactMode; changed = true; }
      if (typeof data.language === 'string' && data.language.trim()) { settings.language = androidLangToWeb(data.language); changed = true; }
      if (changed) this.setSettings(settings, { fromFirebase: true });
      this.onDelta({ collection: 'appSettings', type: 'modified', id: 'main' });
    }, (error) => this.onStatus({ connected: false, message: error.message }));
    this.unsubscribers.set('appSettings:main', unsub);
  }

  async pushAppSettings(settings) {
    if (!this.ready || !this.user || !settings) return false;
    const { doc, setDoc, serverTimestamp } = this.firestore;
    const payload = {
      appName: 'All Optics',
      primaryColor: hexToAndroidColor(settings.primaryColor || '#1976d2'),
      customRed: parseInt(String(settings.primaryColor || '#1976d2').slice(1, 3), 16) || 25,
      customGreen: parseInt(String(settings.primaryColor || '#1976d2').slice(3, 5), 16) || 118,
      customBlue: parseInt(String(settings.primaryColor || '#1976d2').slice(5, 7), 16) || 210,
      darkMode: settings.theme === 'dark',
      bigText: Boolean(settings.bigText),
      compactMode: Boolean(settings.compactView),
      language: webLangToAndroid(settings.language),
      lastWebSync: Date.now(),
      updatedAt: serverTimestamp(),
      sourceDevice: this.deviceId,
      sourcePlatform: 'web',
      syncedBy: this.user.uid,
    };
    await setDoc(doc(this.db, 'appSettings', 'main'), payload, { merge: true });
    return true;
  }
}
