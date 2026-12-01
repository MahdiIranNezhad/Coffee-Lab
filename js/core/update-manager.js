/* Coffee Lab — catalog import / update: diff, preview, merge (non-destructive), manifest checks.
   Personal data (profile, notes, favorites, blends, custom records) lives elsewhere and is never touched here. */
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const Util = isNode ? require('./util.js') : root.CL.Util;
  const Validation = isNode ? require('./validation.js') : root.CL.Validation;

  const IGNORED_DIFF_FIELDS = ['updatedAt', 'createdAt', 'retired'];

  function changedFields(a, b) {
    const keys = Util.unique(Object.keys(a).concat(Object.keys(b))).filter((k) => !IGNORED_DIFF_FIELDS.includes(k));
    return keys.filter((k) => Util.stableStringify(a[k]) !== Util.stableStringify(b[k]));
  }

  /** Compare two product lists by stable id. */
  function diff(currentProducts, incomingProducts) {
    const cur = new Map(currentProducts.map((p) => [p.id, p]));
    const inc = new Map(incomingProducts.map((p) => [p.id, p]));
    const added = []; const changed = []; const missing = []; let unchanged = 0;
    inc.forEach((p, id) => {
      if (!cur.has(id)) added.push(id);
      else {
        const f = changedFields(cur.get(id), p);
        if (f.length) changed.push({ id, fields: f }); else unchanged += 1;
      }
    });
    cur.forEach((p, id) => { if (!inc.has(id) && !p.retired) missing.push(id); });
    return { added, changed, missing, unchanged };
  }

  /**
   * Prepare an update: parse + validate + diff. Nothing is applied.
   * Returns { ok, errors, warnings, catalog, diff, versionCheck }.
   */
  function prepare(text, currentCatalog, enums) {
    const parsed = Validation.parseJson(text);
    if (!parsed.ok) return { ok: false, errors: [parsed.error], warnings: [] };
    const v = Validation.validateCatalog(parsed.value, enums);
    if (!v.ok) return { ok: false, errors: v.errors, warnings: v.warnings };
    if (!v.value.products.length) return { ok: false, errors: ['هیچ رکورد معتبری در فایل نبود'].concat(v.errors), warnings: v.warnings };
    const d = diff(currentCatalog.products, v.value.products);
    const cmp = Util.compareVersions(v.value.catalogVersion, currentCatalog.catalogVersion);
    return {
      ok: true, errors: v.errors, warnings: v.warnings, rejected: v.rejected, catalog: v.value, diff: d,
      versionCheck: { incoming: v.value.catalogVersion, current: currentCatalog.catalogVersion, newer: cmp > 0, same: cmp === 0, rollback: cmp < 0 },
      checksum: Util.fnv1a(text),
    };
  }

  /**
   * Merge an incoming catalog into the current one.
   * - Records with the same id are replaced by the incoming version.
   * - Records missing from the incoming catalog are kept and marked retired (unless removeMissing === true).
   */
  function merge(currentCatalog, incomingCatalog, opts) {
    const o = Object.assign({ removeMissing: false }, opts || {});
    const inc = new Map(incomingCatalog.products.map((p) => [p.id, p]));
    const products = incomingCatalog.products.map((p) => Util.deepClone(p));
    currentCatalog.products.forEach((p) => {
      if (inc.has(p.id)) return;
      if (o.removeMissing) return;
      const kept = Util.deepClone(p);
      kept.retired = true;
      kept.availability = Object.assign({}, kept.availability, { note: 'در به‌روزرسانی ' + incomingCatalog.catalogVersion + ' حضور نداشت؛ بازنشسته علامت خورد (حذف نشد).' });
      products.push(kept);
    });
    return {
      catalogVersion: incomingCatalog.catalogVersion,
      asOf: incomingCatalog.asOf,
      source: incomingCatalog.source || null,
      products,
      importedAt: Util.nowISO(),
    };
  }

  /** Validate a remote manifest object. */
  function validateManifest(obj) {
    if (!Util.isPlainObject(obj)) return { ok: false, error: 'مانیفست باید شیء JSON باشد' };
    const catalogUrl = Util.safeUrl(obj.catalogUrl);
    if (!catalogUrl) return { ok: false, error: 'catalogUrl در مانیفست معتبر نیست (فقط http/https)' };
    return {
      ok: true,
      value: {
        catalogVersion: String(obj.catalogVersion || '0').slice(0, 60),
        publishedAt: String(obj.publishedAt || '').slice(0, 30),
        source: String(obj.source || '').slice(0, 300),
        summary: String(obj.summary || '').slice(0, 2000),
        catalogUrl,
        checksum: obj.checksum ? String(obj.checksum).slice(0, 128) : null,
      },
    };
  }

  /** Fetch text with timeout and friendly error classification (CORS/network/HTTP). */
  async function fetchText(url, fetchImpl, timeoutMs) {
    const safe = Util.safeUrl(url);
    if (!safe) return { ok: false, error: 'نشانی نامعتبر است؛ فقط http و https مجاز است', kind: 'invalid-url' };
    const f = fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
    if (!f) return { ok: false, error: 'این مرورگر از fetch پشتیبانی نمی‌کند', kind: 'unsupported' };
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 15000) : null;
    try {
      const res = await f(safe, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-store', credentials: 'omit' });
      if (!res.ok) return { ok: false, error: 'سرور خطای ' + res.status + ' برگرداند', kind: 'http' };
      return { ok: true, text: await res.text() };
    } catch (e) {
      if (e && e.name === 'AbortError') return { ok: false, error: 'زمان اتصال تمام شد', kind: 'timeout' };
      return { ok: false, kind: 'network', error: 'اتصال ناموفق بود. ممکن است اینترنت قطع باشد یا سرور اجازهٔ دسترسی از فایل محلی (CORS) را نداده باشد. می‌توانید فایل را دستی دانلود و از «وارد کردن فایل» استفاده کنید.' };
    } finally { if (timer) clearTimeout(timer); }
  }

  /** SHA-256 hex of text when Web Crypto is available (integrity check only, NOT authenticity). */
  async function sha256Hex(text) {
    const c = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto : null;
    if (!c) return null;
    try {
      const buf = await c.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) { return null; }
  }

  const API = { diff, prepare, merge, validateManifest, fetchText, sha256Hex, changedFields };
  if (isNode) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.Update = API; }
})(typeof window !== 'undefined' ? window : globalThis);
