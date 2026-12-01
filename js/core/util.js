/* Coffee Lab — shared utilities (pure, no DOM). Works as a browser global (CL.Util) and as a CommonJS module. */
(function (root) {
  'use strict';

  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

  function toFaDigits(value) {
    return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
  }

  /** Format a number with Persian digits; decimals optional. */
  function faNum(n, decimals) {
    if (n === null || n === undefined || Number.isNaN(n)) return '—';
    const d = decimals === undefined ? (Number.isInteger(n) ? 0 : 1) : decimals;
    const fixed = Number(n).toFixed(d).replace(/\.0+$/, '');
    return toFaDigits(fixed).replace('.', '٫');
  }

  function faPercent(n, decimals) { return faNum(n, decimals) + '٪'; }

  function faDate(iso) {
    if (!iso) return 'نامشخص';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return toFaDigits(iso);
      return d.toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) { return toFaDigits(iso); }
  }

  function deepClone(obj) { return obj === undefined ? undefined : JSON.parse(JSON.stringify(obj)); }

  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function nowISO() { return new Date().toISOString(); }

  let uidCounter = 0;
  function uid(prefix) {
    uidCounter += 1;
    const rand = Math.random().toString(36).slice(2, 8);
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + rand + uidCounter.toString(36);
  }

  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
  }

  /** Only http/https URLs are allowed for external links. Returns null for anything else. */
  function safeUrl(url) {
    if (typeof url !== 'string' || url.length > 2048) return null;
    try {
      const u = new URL(url);
      return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
    } catch (e) { return null; }
  }

  function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

  /** Normalise Persian/Arabic letter variants and digits for search. */
  function normalizeSearch(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[ۀة]/g, 'ه')
      .replace(/[‌‏‎]/g, ' ')
      .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function unique(arr) { return Array.from(new Set(arr)); }

  /** Simple stable hash (FNV-1a) for change detection; NOT a security checksum. */
  function fnv1a(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  }

  /** Stable JSON stringify (sorted keys) used for diffing. */
  function stableStringify(value) {
    if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
    if (isPlainObject(value)) {
      return '{' + Object.keys(value).sort().map((k) => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
    }
    return JSON.stringify(value === undefined ? null : value);
  }

  /** Compare dotted versions like "2026.11.27-1". Returns -1, 0, 1. */
  function compareVersions(a, b) {
    const pa = String(a || '0').split(/[.\-]/).map((x) => parseInt(x, 10) || 0);
    const pb = String(b || '0').split(/[.\-]/).map((x) => parseInt(x, 10) || 0);
    const n = Math.max(pa.length, pb.length);
    for (let i = 0; i < n; i += 1) {
      const x = pa[i] || 0; const y = pb[i] || 0;
      if (x !== y) return x < y ? -1 : 1;
    }
    return 0;
  }

  const API = {
    escapeHtml, clamp, toFaDigits, faNum, faPercent, faDate, deepClone, todayISO, nowISO, uid, slugify,
    safeUrl, isPlainObject, normalizeSearch, unique, fnv1a, stableStringify, compareVersions,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.Util = API; }
})(typeof window !== 'undefined' ? window : globalThis);
