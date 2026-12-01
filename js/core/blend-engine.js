/* Coffee Lab — blend engine: validation, normalisation, weighted interval prediction, coverage,
   confidence, qualitative value and gram conversion. Pure functions. */
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const Util = isNode ? require('./util.js') : root.CL.Util;

  const VALUE_RANK = { economical: 1, 'mid-range': 2, expensive: 3, 'very-expensive': 4 };
  const RANK_VALUE = ['unknown', 'economical', 'mid-range', 'expensive', 'very-expensive'];
  const EPS = 1e-6;

  function createBlend(form) {
    const now = Util.nowISO();
    return { id: Util.uid('blend'), name: '', form: form === 'green' ? 'green' : 'roasted', components: [], notes: '', method: 'espresso-semi', createdAt: now, updatedAt: now, snapshot: null };
  }

  function total(components) { return components.reduce((s, c) => s + (Number(c.percent) || 0), 0); }

  /** Validate a blend against a product lookup. Returns { ok, errors[], warnings[] }. */
  function validate(blend, productsById) {
    const errors = []; const warnings = [];
    if (!blend.name || !String(blend.name).trim()) errors.push('برای ذخیره، نام ترکیب را وارد کنید');
    if (blend.components.length < 2) errors.push('یک ترکیب حداقل به دو جزء نیاز دارد');
    const ids = new Set();
    blend.components.forEach((c) => {
      if (ids.has(c.refId)) errors.push(`جزء تکراری: ${c.nameSnapshot || c.refId}`);
      ids.add(c.refId);
      const p = productsById[c.refId];
      if (!p) warnings.push(`رکورد «${c.nameSnapshot || c.refId}» دیگر در کاتالوگ نیست؛ نام ذخیره‌شده حفظ شده است`);
      else if (!(p.forms || []).includes(blend.form)) errors.push(`«${c.nameSnapshot}» با فرم این ترکیب (${blend.form === 'green' ? 'سبز' : 'برشته'}) هم‌خوان نیست`);
      const n = Number(c.percent);
      if (!Number.isFinite(n) || n < 0) errors.push(`درصد «${c.nameSnapshot}» نامعتبر است`);
      if (n === 0) errors.push(`درصد «${c.nameSnapshot}» صفر است؛ آن را حذف کنید یا سهمی بدهید`);
    });
    const t = total(blend.components);
    if (Math.abs(t - 100) > 0.05) errors.push(`مجموع درصدها ${Util.faNum(t, 1)}٪ است؛ باید ۱۰۰٪ باشد (دکمهٔ «نرمال‌سازی» را بزنید)`);
    return { ok: errors.length === 0, errors, warnings, total: t };
  }

  /** Can this product be added? Enforces same-form and no duplicates. */
  function canAdd(blend, product) {
    if (!(product.forms || []).includes(blend.form)) return { ok: false, reason: blend.form === 'green' ? 'این ترکیب دانهٔ سبز است؛ فقط اجزای سبز مجازند' : 'این ترکیب دانهٔ برشته است؛ فقط اجزای برشته مجازند' };
    if (blend.components.some((c) => c.refId === product.id)) return { ok: false, reason: 'این جزء قبلاً اضافه شده است' };
    return { ok: true };
  }

  function addComponent(blend, product, percent) {
    const check = canAdd(blend, product);
    if (!check.ok) throw new Error(check.reason);
    const b = Util.deepClone(blend);
    const name = product.name.fa || product.name.en || product.id;
    const remaining = Math.max(0, 100 - total(b.components));
    b.components.push({ refId: product.id, nameSnapshot: name, percent: percent !== undefined ? Number(percent) : (b.components.length ? remaining : 100) });
    b.updatedAt = Util.nowISO();
    return b;
  }

  function removeComponent(blend, index) {
    const b = Util.deepClone(blend); b.components.splice(index, 1); b.updatedAt = Util.nowISO(); return b;
  }

  function moveComponent(blend, index, delta) {
    const b = Util.deepClone(blend);
    const j = index + delta;
    if (j < 0 || j >= b.components.length) return b;
    const [c] = b.components.splice(index, 1);
    b.components.splice(j, 0, c);
    b.updatedAt = Util.nowISO();
    return b;
  }

  function setPercent(blend, index, percent) {
    const b = Util.deepClone(blend);
    const n = Number(percent);
    b.components[index].percent = Number.isFinite(n) ? Util.clamp(n, 0, 100) : 0;
    b.updatedAt = Util.nowISO();
    return b;
  }

  /** Scale percentages so they sum to exactly 100 (one decimal place, largest-remainder rounding). */
  function normalize(blend) {
    const b = Util.deepClone(blend);
    const t = total(b.components);
    if (!b.components.length) return b;
    if (t <= EPS) { // all zero → equal split
      b.components.forEach((c) => { c.percent = 100 / b.components.length; });
    } else b.components.forEach((c) => { c.percent = (Number(c.percent) || 0) * 100 / t; });
    // round to 0.1 while keeping sum 100
    const tenths = b.components.map((c) => c.percent * 10);
    const floors = tenths.map(Math.floor);
    let rest = 1000 - floors.reduce((a, x) => a + x, 0);
    const order = tenths.map((x, i) => ({ i, r: x - floors[i] })).sort((a, c) => c.r - a.r || a.i - c.i);
    for (let k = 0; k < order.length && rest > 0; k += 1, rest -= 1) floors[order[k].i] += 1;
    b.components.forEach((c, i) => { c.percent = floors[i] / 10; });
    b.updatedAt = Util.nowISO();
    return b;
  }

  /**
   * Weighted interval prediction.
   * For each attribute: low/high = Σ(p_i * low_i) / Σ(p_i) over components WITH known data;
   * coverage = Σ(p_i known) / Σ(p_i). Missing data is never treated as zero.
   */
  function predict(blend, productsById, attributeIds) {
    const t = total(blend.components);
    const attrs = {};
    const ids = attributeIds || Array.from(new Set(blend.components.flatMap((c) => Object.keys((productsById[c.refId] && productsById[c.refId].sensory) || {}))));
    ids.forEach((aid) => {
      let wKnown = 0; let lo = 0; let hi = 0; let confW = 0; let estW = 0;
      blend.components.forEach((c) => {
        const p = productsById[c.refId];
        const v = p && p.sensory && p.sensory[aid];
        const w = Number(c.percent) || 0;
        if (!v || w <= 0) return;
        wKnown += w; lo += w * v.range[0]; hi += w * v.range[1];
        confW += w * (v.confidence || 0);
        if (v.evidenceType === 'model-estimate') estW += w;
      });
      if (wKnown <= EPS || t <= EPS) { attrs[aid] = { range: null, coverage: 0, confidence: 0, estimatedShare: 0 }; return; }
      const coverage = wKnown / t;
      attrs[aid] = {
        range: [Math.round(lo / wKnown * 10) / 10, Math.round(hi / wKnown * 10) / 10],
        coverage: Math.round(coverage * 100),
        confidence: Math.round(100 * coverage * (confW / wKnown)),
        estimatedShare: Math.round(100 * estW / wKnown),
        partial: coverage < 0.999,
      };
    });

    // flavor families weighted presence (share of blend weight whose source mentions the family)
    const families = {};
    blend.components.forEach((c) => {
      const p = productsById[c.refId];
      if (!p || !t) return;
      (p.flavorFamilies || []).forEach((f) => { families[f] = (families[f] || 0) + (Number(c.percent) || 0) * 100 / t; });
    });
    Object.keys(families).forEach((f) => { families[f] = Math.round(families[f]); });

    // species share (weighted when component species are known)
    const species = {}; let spKnown = 0;
    blend.components.forEach((c) => {
      const p = productsById[c.refId];
      const w = Number(c.percent) || 0;
      if (!p || !t) return;
      const share = p.speciesShare && Object.keys(p.speciesShare).length ? p.speciesShare
        : ((p.species || []).length === 1 ? { [p.species[0]]: 100 } : null);
      if (!share) return;
      spKnown += w;
      Object.keys(share).forEach((s) => { species[s] = (species[s] || 0) + w * share[s] / 100; });
    });
    Object.keys(species).forEach((s) => { species[s] = Math.round(species[s] * 100 / t); });

    const known = Object.values(attrs).filter((a) => a.range);
    const overallCoverage = known.length ? Math.round(known.reduce((s, a) => s + a.coverage, 0) / ids.length) : 0;
    const overallConfidence = ids.length ? Math.round(Object.values(attrs).reduce((s, a) => s + a.confidence, 0) / ids.length) : 0;
    return { attributes: attrs, families, species, speciesCoverage: t ? Math.round(spKnown * 100 / t) : 0, overallCoverage, overallConfidence, value: valueIndicator(blend, productsById) };
  }

  /** Overall qualitative value label from component shares; "unknown" unless ≥70% of weight has a label. */
  function valueIndicator(blend, productsById, minCoverage) {
    const need = minCoverage === undefined ? 0.7 : minCoverage;
    const t = total(blend.components);
    let w = 0; let s = 0;
    blend.components.forEach((c) => {
      const p = productsById[c.refId];
      const lvl = p && p.valueLabel && p.valueLabel.level;
      if (!lvl || !VALUE_RANK[lvl]) return;
      w += Number(c.percent) || 0; s += (Number(c.percent) || 0) * VALUE_RANK[lvl];
    });
    if (!t || w / t < need) return { level: 'unknown', coverage: t ? Math.round(w * 100 / t) : 0 };
    return { level: RANK_VALUE[Math.round(s / w)], coverage: Math.round(w * 100 / t) };
  }

  /** Convert percentages to integer grams that sum exactly to batchGrams (largest remainder). */
  function toGrams(components, batchGrams) {
    const g = Math.max(0, Math.round(Number(batchGrams) || 0));
    const t = total(components);
    if (!t || !g) return components.map(() => 0);
    const exact = components.map((c) => (Number(c.percent) || 0) * g / t);
    const floors = exact.map(Math.floor);
    let rest = g - floors.reduce((a, x) => a + x, 0);
    const order = exact.map((x, i) => ({ i, r: x - floors[i] })).sort((a, b) => b.r - a.r || a.i - b.i);
    for (let k = 0; rest > 0; k = (k + 1) % order.length, rest -= 1) floors[order[k].i] += 1;
    return floors;
  }

  function duplicate(blend) {
    const b = Util.deepClone(blend);
    const now = Util.nowISO();
    b.id = Util.uid('blend'); b.name = (blend.name || 'ترکیب') + ' (کپی)'; b.createdAt = now; b.updatedAt = now;
    return b;
  }

  /** Mark components whose referenced records no longer exist (name snapshot is preserved). */
  function resolveReferences(blend, productsById) {
    return blend.components.map((c) => ({ ...c, missing: !productsById[c.refId] }));
  }

  const API = { createBlend, total, validate, canAdd, addComponent, removeComponent, moveComponent, setPercent, normalize, predict, valueIndicator, toGrams, duplicate, resolveReferences };
  if (isNode) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.Blend = API; }
})(typeof window !== 'undefined' ? window : globalThis);
