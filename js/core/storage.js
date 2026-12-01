/* Coffee Lab — versioned personal-state persistence, migrations, backup & restore.
   The storage adapter is injected (localStorage in the browser, a Map in tests). */
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const Util = isNode ? require('./util.js') : root.CL.Util;
  const TP = isNode ? require('./taste-profile.js') : root.CL.TasteProfile;

  const STORAGE_KEY = 'coffeeLab.personal.v1';
  const SCHEMA_VERSION = 1;
  const BACKUP_TYPE = 'coffee-lab-backup';

  function defaultState(knowledge) {
    return {
      schemaVersion: SCHEMA_VERSION,
      profile: TP.createDefaultProfile(knowledge),
      favorites: [],
      tried: [],
      notes: {},
      blends: [],
      customProducts: [],
      catalog: null,          // imported/updated catalog (null = use bundled catalog)
      previousCatalog: null,  // last catalog before an update (for rollback)
      updateHistory: [],
      shoppingList: [],
      settings: { manifestUrl: '', searchCity: 'اصفهان' },
      recent: [],
      quizDraft: null,
    };
  }

  /**
   * Migrate any stored object to the current schema. Unknown fields are kept (never silently dropped).
   * Returns { state, notes[] }.
   */
  function migrate(raw, knowledge) {
    const notes = [];
    const base = defaultState(knowledge);
    if (!Util.isPlainObject(raw)) return { state: base, notes: ['دادهٔ ذخیره‌شده‌ای نبود؛ حالت پیش‌فرض ساخته شد'] };
    const s = Object.assign({}, raw);
    let v = Number(s.schemaVersion) || 0;
    if (v === 0) {
      // v0 (pre-release / hand-written): favorites might be an object map, blends may lack ids.
      if (Util.isPlainObject(s.favorites)) s.favorites = Object.keys(s.favorites).filter((k) => s.favorites[k]);
      if (Array.isArray(s.blends)) s.blends = s.blends.map((b) => Object.assign({ id: Util.uid('blend'), form: 'roasted', components: [] }, b));
      notes.push('دادهٔ قدیمی به نسخهٔ ۱ مهاجرت داده شد');
      v = 1;
    }
    if (v > SCHEMA_VERSION) notes.push('این داده با نسخهٔ جدیدتری از برنامه ذخیره شده است؛ فیلدهای ناشناخته حفظ می‌شوند');
    const out = Object.assign({}, base, s);
    out.schemaVersion = Math.max(SCHEMA_VERSION, Number(s.schemaVersion) || SCHEMA_VERSION);
    out.profile = TP.normalizeProfile(s.profile, knowledge);
    out.favorites = Array.isArray(s.favorites) ? s.favorites.filter((x) => typeof x === 'string') : [];
    out.tried = Array.isArray(s.tried) ? s.tried.filter((x) => typeof x === 'string') : [];
    out.notes = Util.isPlainObject(s.notes) ? s.notes : {};
    out.blends = Array.isArray(s.blends) ? s.blends.filter(Util.isPlainObject) : [];
    out.customProducts = Array.isArray(s.customProducts) ? s.customProducts.filter(Util.isPlainObject) : [];
    out.updateHistory = Array.isArray(s.updateHistory) ? s.updateHistory.slice(-50) : [];
    out.settings = Object.assign({}, base.settings, Util.isPlainObject(s.settings) ? s.settings : {});
    out.recent = Array.isArray(s.recent) ? s.recent.slice(0, 20) : [];
    out.shoppingList = Array.isArray(s.shoppingList) ? s.shoppingList.filter((x) => typeof x === 'string').slice(0, 200) : [];
    return { state: out, notes };
  }

  /** Load from adapter. Corrupt data is copied aside (never discarded) and a fresh state is returned. */
  function load(adapter, knowledge) {
    let text = null;
    try { text = adapter.getItem(STORAGE_KEY); } catch (e) {
      return { state: defaultState(knowledge), error: 'دسترسی به حافظهٔ مرورگر ممکن نیست: ' + e.message, available: false };
    }
    if (!text) return { state: defaultState(knowledge), firstRun: true, available: true };
    let parsed;
    try { parsed = JSON.parse(text); } catch (e) {
      const corruptKey = STORAGE_KEY + '.corrupt.' + Date.now();
      try { adapter.setItem(corruptKey, text); } catch (e2) { /* ignore */ }
      return { state: defaultState(knowledge), error: 'دادهٔ ذخیره‌شده خراب بود. یک نسخهٔ خام با کلید ' + corruptKey + ' نگه داشته شد و برنامه با حالت پیش‌فرض باز شد.', corruptKey, available: true };
    }
    const m = migrate(parsed, knowledge);
    return { state: m.state, notes: m.notes, available: true };
  }

  function save(adapter, state) {
    try {
      adapter.setItem(STORAGE_KEY, JSON.stringify(state));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e && e.name === 'QuotaExceededError') ? 'فضای ذخیره‌سازی مرورگر پر است؛ یک پشتیبان بگیرید و کاتالوگ واردشدهٔ قدیمی را حذف کنید.' : 'ذخیره ناموفق: ' + (e && e.message) };
    }
  }

  function exportBackup(state, meta) {
    return { type: BACKUP_TYPE, schemaVersion: SCHEMA_VERSION, exportedAt: Util.nowISO(), app: 'Coffee Lab — Personal Edition', meta: meta || {}, state: Util.deepClone(state) };
  }

  /** Validate and migrate a backup object. Does NOT apply it — the caller decides. */
  function restoreBackup(obj, knowledge) {
    if (!Util.isPlainObject(obj)) return { ok: false, errors: ['فایل پشتیبان باید شیء JSON باشد'] };
    if (obj.type !== BACKUP_TYPE) return { ok: false, errors: ['این فایل پشتیبان Coffee Lab نیست (type نادرست)'] };
    if (!Util.isPlainObject(obj.state)) return { ok: false, errors: ['بخش state در پشتیبان وجود ندارد'] };
    const m = migrate(obj.state, knowledge);
    return { ok: true, state: m.state, notes: m.notes, exportedAt: obj.exportedAt || null };
  }

  /** In-memory adapter for tests or when localStorage is blocked. */
  function memoryAdapter() {
    const map = new Map();
    return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => { map.set(k, String(v)); }, removeItem: (k) => { map.delete(k); }, _map: map };
  }

  const API = { STORAGE_KEY, SCHEMA_VERSION, BACKUP_TYPE, defaultState, migrate, load, save, exportBackup, restoreBackup, memoryAdapter };
  if (isNode) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.Storage = API; }
})(typeof window !== 'undefined' ? window : globalThis);
