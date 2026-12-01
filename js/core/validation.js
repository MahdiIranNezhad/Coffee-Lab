/* Coffee Lab — validation of untrusted catalog / seller / backup data.
   Validation never throws on bad input; it returns { ok, errors, warnings, value } with a sanitised copy. */
(function (root) {
  'use strict';
  const Util = (typeof module !== 'undefined' && module.exports) ? require('./util.js') : root.CL.Util;

  const LIMITS = { shortText: 300, longText: 4000, listItems: 200, products: 5000, sellers: 2000, idLength: 120 };
  const ID_RE = /^[a-z0-9][a-z0-9\-_.]*$/;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

  function str(v, max) {
    if (v === null || v === undefined) return null;
    if (typeof v !== 'string' && typeof v !== 'number') return null;
    const s = String(v).trim();
    if (!s) return null;
    return s.slice(0, max || LIMITS.shortText);
  }

  function strList(v, max) {
    if (!Array.isArray(v)) return [];
    return v.map((x) => str(x, max)).filter(Boolean).slice(0, LIMITS.listItems);
  }

  function num01(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? Util.clamp(n, 0, 1) : fallback;
  }

  /** Keep only values that are members of the enum; collect unknown ones as warnings. */
  function enumList(values, allowed, ctx, warnings, field) {
    const out = [];
    (Array.isArray(values) ? values : []).forEach((v) => {
      if (allowed.includes(v)) out.push(v);
      else if (v !== null && v !== undefined) warnings.push(`${ctx}: مقدار ناشناخته «${String(v).slice(0, 40)}» در ${field} نادیده گرفته شد`);
    });
    return Util.unique(out);
  }

  function enumOne(value, allowed, fallback, ctx, warnings, field) {
    if (value === null || value === undefined) return fallback;
    if (allowed.includes(value)) return value;
    warnings.push(`${ctx}: مقدار ناشناخته «${String(value).slice(0, 40)}» در ${field}`);
    return fallback;
  }

  /** Validate a sensory interval. Returns sanitised object or null (unknown). */
  function validateSensoryValue(raw, ctx, errors, warnings, attr, enums) {
    if (!Util.isPlainObject(raw) || !Array.isArray(raw.range) || raw.range.length !== 2) {
      warnings.push(`${ctx}: بازه حسی ${attr} نامعتبر است و «نامشخص» در نظر گرفته شد`);
      return null;
    }
    let [lo, hi] = raw.range.map(Number);
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
      warnings.push(`${ctx}: بازه ${attr} عدد نیست؛ نامشخص شد`);
      return null;
    }
    if (lo < 0 || hi > 10 || lo < -0 || hi < 0 || lo > 10) {
      warnings.push(`${ctx}: بازه ${attr} خارج از ۰ تا ۱۰ بود و محدود شد`);
      lo = Util.clamp(lo, 0, 10); hi = Util.clamp(hi, 0, 10);
    }
    if (lo > hi) {
      warnings.push(`${ctx}: در ${attr} حد پایین بزرگ‌تر از حد بالا بود؛ جابه‌جا شد`);
      [lo, hi] = [hi, lo];
    }
    return {
      range: [lo, hi],
      evidenceType: enumOne(raw.evidenceType, enums.evidenceType, 'unknown', ctx, warnings, `sensory.${attr}.evidenceType`),
      confidence: num01(raw.confidence, 0.3),
      note: str(raw.note, LIMITS.longText),
    };
  }

  function validateSource(raw, ctx, warnings, enums) {
    if (!Util.isPlainObject(raw)) return null;
    const url = raw.sourceUrl ? Util.safeUrl(raw.sourceUrl) : null;
    if (raw.sourceUrl && !url) warnings.push(`${ctx}: نشانی منبع نامعتبر یا غیر http(s) حذف شد`);
    return {
      sourceName: str(raw.sourceName) || 'منبع بی‌نام',
      sourceUrl: url,
      sourceType: enumOne(raw.sourceType, enums.sourceType, null, ctx, warnings, 'sourceType'),
      accessedAt: DATE_RE.test(String(raw.accessedAt || '')) ? String(raw.accessedAt).slice(0, 10) : null,
      supports: strList(raw.supports, 60),
      sourceNote: str(raw.sourceNote, LIMITS.longText),
    };
  }

  function validRestDays(v) {
    if (!Array.isArray(v) || v.length !== 2) return null;
    const a = Number(v[0]); const b = Number(v[1]);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b > 90) return null;
    return a <= b ? [a, b] : [b, a];
  }

  function validateOrigin(raw) {
    const o = Util.isPlainObject(raw) ? raw : {};
    const keys = ['country', 'region', 'district', 'farm', 'producer', 'washingStation', 'lot', 'altitudeMeters'];
    const out = {};
    keys.forEach((k) => { out[k] = str(o[k]); });
    return out;
  }

  /** Validate one coffee record. */
  function validateProduct(raw, enums, index) {
    const errors = []; const warnings = [];
    const ctx = `رکورد ${index !== undefined ? index + 1 : ''}${raw && raw.id ? ' (' + String(raw.id).slice(0, 60) + ')' : ''}`;
    if (!Util.isPlainObject(raw)) return { ok: false, errors: [`${ctx}: رکورد باید یک شیء JSON باشد`], warnings, value: null };

    const id = str(raw.id, LIMITS.idLength);
    if (!id || !ID_RE.test(id)) errors.push(`${ctx}: شناسه (id) پایدار و معتبر ندارد`);
    const name = Util.isPlainObject(raw.name) ? { fa: str(raw.name.fa), en: str(raw.name.en) } : { fa: str(raw.name), en: null };
    if (!name.fa && !name.en) errors.push(`${ctx}: نام ندارد`);

    const forms = enumList(raw.forms, enums.form, ctx, warnings, 'forms');
    if (!forms.length) errors.push(`${ctx}: فرم دانه (برشته/سبز) مشخص نیست`);

    const avRaw = Util.isPlainObject(raw.availability) ? raw.availability : {};
    const availability = {
      status: enumOne(avRaw.status, enums.availabilityStatus, null, ctx, warnings, 'availability.status'),
      accessModes: enumList(avRaw.accessModes, enums.accessMode, ctx, warnings, 'accessModes'),
      region: strList(avRaw.region, 60),
      lastChecked: DATE_RE.test(String(avRaw.lastChecked || '')) ? String(avRaw.lastChecked).slice(0, 10) : null,
      note: str(avRaw.note, LIMITS.longText),
    };
    if (!availability.status) errors.push(`${ctx}: وضعیت دسترسی ندارد`);

    const sourceRecords = (Array.isArray(raw.sourceRecords) ? raw.sourceRecords : [])
      .map((s) => validateSource(s, ctx, warnings, enums)).filter(Boolean).slice(0, 50);
    const dataStatus = enumOne(raw.dataStatus, enums.dataStatus, null, ctx, warnings, 'dataStatus');
    if (!dataStatus) errors.push(`${ctx}: وضعیت داده (dataStatus) ندارد`);
    const isReferenceOnly = raw.isReferenceOnly === true || availability.status === 'reference-only';
    if (!sourceRecords.length && dataStatus !== 'user-entered' && !isReferenceOnly) {
      errors.push(`${ctx}: منبع ندارد و به‌عنوان user-entered یا reference-only هم علامت نخورده است`);
    }
    if (isReferenceOnly && availability.status === 'easy-access') {
      errors.push(`${ctx}: رکورد مرجع نمی‌تواند «دسترسی آسان» باشد`);
    }

    const sensory = {};
    if (Util.isPlainObject(raw.sensory)) {
      Object.keys(raw.sensory).forEach((attr) => {
        if (!enums.sensory.includes(attr)) { warnings.push(`${ctx}: ویژگی حسی ناشناخته «${attr.slice(0, 30)}»`); return; }
        const v = validateSensoryValue(raw.sensory[attr], ctx, errors, warnings, attr, enums);
        if (v) sensory[attr] = v;
      });
    }

    const roastRaw = Util.isPlainObject(raw.roast) ? raw.roast : {};
    const roast = {
      level: enumOne(roastRaw.level, enums.roastLevel, null, ctx, warnings, 'roast.level'),
      typicalLevels: enumList(roastRaw.typicalLevels, enums.roastLevel, ctx, warnings, 'roast.typicalLevels'),
      vendorLabel: str(roastRaw.vendorLabel),
    };
    const processRaw = Util.isPlainObject(raw.process) ? raw.process : {};
    const process = {
      id: enumOne(processRaw.id, enums.process, null, ctx, warnings, 'process.id'),
      detail: str(processRaw.detail, LIMITS.longText),
    };
    const caffeineRaw = Util.isPlainObject(raw.caffeine) ? raw.caffeine : {};
    const valueRaw = Util.isPlainObject(raw.valueLabel) ? raw.valueLabel : {};
    const classRaw = Util.isPlainObject(raw.classification) ? raw.classification : {};

    const speciesShare = {};
    if (Util.isPlainObject(raw.speciesShare)) {
      Object.keys(raw.speciesShare).forEach((k) => {
        const n = Number(raw.speciesShare[k]);
        if (enums.species.includes(k) && Number.isFinite(n) && n >= 0 && n <= 100) speciesShare[k] = n;
      });
    }

    const value = {
      id,
      name,
      brand: str(raw.brand),
      recordType: enumOne(raw.recordType, enums.recordType, 'single-origin', ctx, warnings, 'recordType'),
      categoryGroup: enumOne(raw.categoryGroup, enums.categoryGroup, null, ctx, warnings, 'categoryGroup'),
      species: enumList(raw.species, enums.species, ctx, warnings, 'species'),
      speciesShare,
      origin: validateOrigin(raw.origin),
      originComponents: (Array.isArray(raw.originComponents) ? raw.originComponents : []).map(validateOrigin).filter((o) => o.country).slice(0, 20),
      variety: strList(raw.variety, 80),
      process,
      roast,
      forms,
      flavorFamilies: enumList(raw.flavorFamilies, enums.flavorFamily, ctx, warnings, 'flavorFamilies'),
      flavorFamiliesCompleteness: enumOne(raw.flavorFamiliesCompleteness, enums.familyCompleteness,
        (Array.isArray(raw.flavorFamilies) && raw.flavorFamilies.length) ? 'partial' : 'unknown', ctx, warnings, 'flavorFamiliesCompleteness'),
      sensoryNotes: strList(raw.sensoryNotes, 120),
      sensory,
      recommendedMethods: enumList(raw.recommendedMethods, enums.method, ctx, warnings, 'recommendedMethods'),
      recommendedMethodsEvidence: enumOne(raw.recommendedMethodsEvidence, enums.evidenceType, 'unknown', ctx, warnings, 'recommendedMethodsEvidence'),
      servingFit: enumList(raw.servingFit, enums.serving, ctx, warnings, 'servingFit'),
      caffeine: {
        relative: enumOne(caffeineRaw.relative, enums.caffeineRelative, null, ctx, warnings, 'caffeine.relative'),
        evidenceType: enumOne(caffeineRaw.evidenceType, enums.evidenceType, 'unknown', ctx, warnings, 'caffeine.evidenceType'),
      },
      availability,
      valueLabel: {
        level: enumOne(valueRaw.level, enums.valueLevel, 'unknown', ctx, warnings, 'valueLabel.level'),
        asOf: DATE_RE.test(String(valueRaw.asOf || '')) ? String(valueRaw.asOf).slice(0, 10) : null,
        confidence: num01(valueRaw.confidence, 0),
        note: str(valueRaw.note, LIMITS.longText),
      },
      classification: {
        commercialType: enumOne(classRaw.commercialType, enums.commercialType, 'unknown', ctx, warnings, 'commercialType'),
        certifications: strList(classRaw.certifications, 80),
      },
      // Buying aids (used to find the bean at local shops; no seller identity is shown)
      aliases: strList(raw.aliases, 120).slice(0, 20),
      searchTerm: str(raw.searchTerm, 160),
      buyingTips: str(raw.buyingTips, LIMITS.longText),
      restDays: validRestDays(raw.restDays),
      sellerIds: strList(raw.sellerIds, LIMITS.idLength),
      sourceRecords,
      dataStatus,
      overallConfidence: num01(raw.overallConfidence, 0.3),
      isReferenceOnly,
      retired: raw.retired === true,
      createdAt: str(raw.createdAt, 30),
      updatedAt: str(raw.updatedAt, 30),
    };
    // Green beans have no meaningful current roast level.
    if (value.forms.length === 1 && value.forms[0] === 'green') { value.roast = { level: null, typicalLevels: [], vendorLabel: null }; }
    return { ok: errors.length === 0, errors, warnings, value: errors.length ? null : value };
  }

  function validateSeller(raw, enums, index) {
    const errors = []; const warnings = [];
    const ctx = `فروشنده ${index !== undefined ? index + 1 : ''}${raw && raw.id ? ' (' + String(raw.id).slice(0, 60) + ')' : ''}`;
    if (!Util.isPlainObject(raw)) return { ok: false, errors: [`${ctx}: باید شیء باشد`], warnings, value: null };
    const id = str(raw.id, LIMITS.idLength);
    if (!id || !ID_RE.test(id)) errors.push(`${ctx}: شناسه معتبر ندارد`);
    const name = Util.isPlainObject(raw.name) ? { fa: str(raw.name.fa), en: str(raw.name.en) } : { fa: str(raw.name), en: null };
    if (!name.fa && !name.en) errors.push(`${ctx}: نام ندارد`);
    const sourceRecords = (Array.isArray(raw.sourceRecords) ? raw.sourceRecords : [])
      .map((s) => validateSource(s, ctx, warnings, enums)).filter(Boolean);
    if (!sourceRecords.length) warnings.push(`${ctx}: منبع ندارد`);
    const value = {
      id, name,
      kind: strList(raw.kind, 40),
      city: str(raw.city), country: str(raw.country), neighborhood: str(raw.neighborhood), address: str(raw.address, 500),
      accessModes: enumList(raw.accessModes, enums.accessMode, ctx, warnings, 'accessModes'),
      deliversToIsfahan: raw.deliversToIsfahan === true ? true : (raw.deliversToIsfahan === false ? false : null),
      website: raw.website ? Util.safeUrl(raw.website) : null,
      catalogUrl: raw.catalogUrl ? Util.safeUrl(raw.catalogUrl) : null,
      instagram: str(raw.instagram, 200),
      sourceRecords,
      lastChecked: DATE_RE.test(String(raw.lastChecked || '')) ? String(raw.lastChecked).slice(0, 10) : null,
      note: str(raw.note, LIMITS.longText),
    };
    return { ok: errors.length === 0, errors, warnings, value: errors.length ? null : value };
  }

  /** Validate a whole catalog payload `{ catalogVersion, asOf, products: [] }`. Invalid records are dropped and reported. */
  function validateCatalog(payload, enums) {
    const errors = []; const warnings = [];
    if (!Util.isPlainObject(payload)) return { ok: false, errors: ['فایل کاتالوگ باید یک شیء JSON با فیلد products باشد'], warnings, value: null, rejected: 0 };
    if (!Array.isArray(payload.products)) return { ok: false, errors: ['فیلد products (آرایه) پیدا نشد'], warnings, value: null, rejected: 0 };
    if (payload.products.length > LIMITS.products) return { ok: false, errors: ['تعداد رکوردها بیش از حد مجاز است'], warnings, value: null, rejected: 0 };
    const seen = new Set(); const products = []; let rejected = 0;
    payload.products.forEach((raw, i) => {
      const r = validateProduct(raw, enums, i);
      warnings.push(...r.warnings);
      if (!r.ok) { errors.push(...r.errors); rejected += 1; return; }
      if (seen.has(r.value.id)) { errors.push(`شناسه تکراری: ${r.value.id}`); rejected += 1; return; }
      seen.add(r.value.id);
      products.push(r.value);
    });
    const value = {
      catalogVersion: str(payload.catalogVersion, 60) || '0',
      asOf: str(payload.asOf, 30),
      source: str(payload.source, 300),
      products,
    };
    // A catalog is usable if at least the structure is right. Record-level errors are reported but valid records kept.
    return { ok: true, errors, warnings, value, rejected, fatal: false };
  }

  function validateSellers(payload, enums) {
    const errors = []; const warnings = [];
    if (!Util.isPlainObject(payload) || !Array.isArray(payload.sellers)) return { ok: false, errors: ['فیلد sellers پیدا نشد'], warnings, value: null };
    const seen = new Set(); const sellers = [];
    payload.sellers.slice(0, LIMITS.sellers).forEach((raw, i) => {
      const r = validateSeller(raw, enums, i);
      warnings.push(...r.warnings);
      if (!r.ok) { errors.push(...r.errors); return; }
      if (seen.has(r.value.id)) { errors.push(`شناسه تکراری فروشنده: ${r.value.id}`); return; }
      seen.add(r.value.id); sellers.push(r.value);
    });
    return { ok: true, errors, warnings, value: { asOf: str(payload.asOf, 30), sellers } };
  }

  /** Parse JSON text safely. */
  function parseJson(text) {
    if (typeof text !== 'string') return { ok: false, error: 'ورودی متن نیست' };
    if (text.length > 20 * 1024 * 1024) return { ok: false, error: 'فایل بیش از ۲۰ مگابایت است' };
    try { return { ok: true, value: JSON.parse(text.replace(/^﻿/, '')) }; } catch (e) { return { ok: false, error: 'JSON نامعتبر: ' + e.message }; }
  }

  const API = { validateProduct, validateSeller, validateCatalog, validateSellers, validateSensoryValue, parseJson, LIMITS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.Validation = API; }
})(typeof window !== 'undefined' ? window : globalThis);
