/* Coffee Lab — compatibility engine (hard constraints, unknown semantics, dependent filter options).
   Critical rule: missing data is UNKNOWN, never a conflict and never zero. */
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const Util = isNode ? require('./util.js') : root.CL.Util;

  const DEFAULTS = {
    /** Fraction of a product's range that must fall inside an "avoid" band to count as a conflict. */
    avoidConflictThreshold: 0.5,
    /** Evidence types strong enough to create a HARD conflict. Model estimates only create warnings. */
    hardEvidence: ['vendor-claimed', 'manufacturer-claimed', 'independent-source', 'user-entered', 'general-reference'],
  };

  // ---------- intervals ----------
  function band(target, tol) {
    return [Util.clamp(target - tol, 0, 10), Util.clamp(target + tol, 0, 10)];
  }
  /** Overlap length of two closed intervals (0 when they only touch), or a negative gap when disjoint. */
  function overlap(a, b) {
    const lo = Math.max(a[0], b[0]); const hi = Math.min(a[1], b[1]);
    return hi - lo;
  }
  function intersects(a, b) { return overlap(a, b) >= 0; }
  /** Fraction of interval a that lies inside interval b (a point interval counts as 1 or 0). */
  function fractionInside(a, b) {
    const w = a[1] - a[0];
    if (w === 0) return (a[0] >= b[0] && a[0] <= b[1]) ? 1 : 0;
    return Math.max(0, overlap(a, b)) / w;
  }

  /**
   * Evaluate one sensory attribute.
   * Returns { status, score, reason } where status ∈ match | partial | mismatch | conflict | soft-conflict | unknown | neutral.
   * score ∈ [0,1] for soft ranking, or null when not evaluable.
   */
  function evaluateSensory(value, pref, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    if (!pref || pref.state === 'neutral') return { status: 'neutral', score: null };
    if (!value || !Array.isArray(value.range)) return { status: 'unknown', score: null, reason: 'داده‌ای برای این ویژگی وجود ندارد' };
    const user = band(pref.target, pref.tol);
    const prod = value.range;
    const strong = o.hardEvidence.includes(value.evidenceType);

    if (pref.state === 'avoid') {
      const frac = fractionInside(prod, user);
      if (frac >= o.avoidConflictThreshold) {
        return { status: strong ? 'conflict' : 'soft-conflict', score: 0, overlapFraction: frac,
          reason: strong ? 'بازهٔ ثبت‌شده در محدودهٔ اجتنابی شماست' : 'تخمین مدل در محدودهٔ اجتنابی شماست (قطعی نیست)' };
      }
      if (frac > 0) return { status: 'partial', score: 1 - frac, overlapFraction: frac, reason: 'بخشی از بازه به محدودهٔ اجتنابی نزدیک است' };
      return { status: 'match', score: 1, overlapFraction: 0, reason: 'خارج از محدودهٔ اجتنابی' };
    }

    // prefer / must
    const ov = overlap(prod, user);
    if (ov >= 0) {
      const minW = Math.max(0.5, Math.min(prod[1] - prod[0], user[1] - user[0]));
      const closeness = Util.clamp(ov / minW, 0, 1);
      const score = 0.6 + 0.4 * closeness;
      return { status: closeness >= 0.5 ? 'match' : 'partial', score, reason: closeness >= 0.5 ? 'بازه با هدف شما هم‌پوشانی دارد' : 'هم‌پوشانی جزئی با هدف شما' };
    }
    const gap = -ov;
    if (pref.state === 'must') {
      return { status: strong ? 'conflict' : 'soft-conflict', score: 0, gap,
        reason: strong ? 'بازهٔ ثبت‌شده خارج از محدودهٔ الزامی شماست' : 'تخمین مدل خارج از محدودهٔ الزامی است (قطعی نیست)' };
    }
    return { status: 'mismatch', score: Math.max(0, 0.5 * (1 - gap / 5)), gap, reason: 'بازه بیرون از محدودهٔ ترجیحی شماست' };
  }

  /**
   * Evaluate a flavor family. Absence only counts as a true negative when completeness === "complete".
   */
  function evaluateFamily(product, familyId, state) {
    if (!state || state === 'neutral') return { status: 'neutral', score: null };
    const fams = product.flavorFamilies || [];
    const completeness = product.flavorFamiliesCompleteness || (fams.length ? 'partial' : 'unknown');
    const present = fams.includes(familyId);
    if (state === 'avoid') {
      if (present) return { status: 'conflict', score: 0, reason: 'این خانوادهٔ طعمی در یادداشت‌های منبع ذکر شده است' };
      if (completeness === 'complete') return { status: 'match', score: 1, reason: 'منبع پروفایل کامل داده و این طعم در آن نیست' };
      return { status: 'unknown', score: null, reason: 'ذکر نشده؛ اما نبودِ آن تأیید نشده است' };
    }
    // prefer / must
    if (present) return { status: 'match', score: 1, reason: 'در یادداشت‌های طعمی منبع آمده است' };
    if (completeness === 'complete') {
      return { status: state === 'must' ? 'conflict' : 'mismatch', score: 0, reason: 'منبع پروفایل کامل داده و این طعم در آن نیست' };
    }
    if (completeness === 'partial') {
      return { status: state === 'must' ? 'unknown' : 'not-reported', score: state === 'must' ? null : 0.3, reason: 'در یادداشت‌های منبع گزارش نشده (به معنی نبودن نیست)' };
    }
    return { status: 'unknown', score: null, reason: 'یادداشت طعمی برای این دسته ثبت نشده است' };
  }

  // ---------- attribute accessors for selection groups ----------
  function countriesOf(product) {
    const list = [];
    if (product.origin && product.origin.country) list.push(product.origin.country);
    (product.originComponents || []).forEach((o) => { if (o.country) list.push(o.country); });
    return Util.unique(list);
  }

  function valuesFor(product, group) {
    switch (group) {
      case 'species': return product.species || [];
      case 'roast': return product.roast ? (product.roast.level ? [product.roast.level] : (product.roast.typicalLevels || [])) : [];
      case 'process': return product.process && product.process.id ? [product.process.id] : [];
      case 'origin': return countriesOf(product);
      case 'availability': return product.availability && product.availability.status ? [product.availability.status] : [];
      case 'categoryGroup': return product.categoryGroup ? [product.categoryGroup] : [];
      default: return [];
    }
  }

  /** Whether a selection group applies in the current form. Roast does not apply to green beans. */
  function groupApplies(group, profile) {
    return !(group === 'roast' && profile.form === 'green');
  }

  /** Records eligible for evaluation at all (form handled separately as a hard constraint). */
  function isEligible(product, profile) {
    if (product.retired) return false;
    if (product.recordType === 'brand-lead' && !profile.includeLeads) return false;
    return true;
  }

  /**
   * Evaluate hard constraints for one product.
   * opts.override: { group, values } — evaluate as if that group had these strict values (used for option states).
   * opts.skipGroup: group name to ignore.
   */
  function evaluateHard(product, profile, opts) {
    const o = opts || {};
    const conflicts = []; const unresolved = []; const matches = []; const warnings = [];

    // Bean form is always a hard constraint.
    if (!(product.forms || []).includes(profile.form)) {
      conflicts.push({ dim: 'form', id: profile.form, reason: profile.form === 'green' ? 'این دسته به‌صورت دانهٔ سبز ثبت نشده است' : 'این رکورد دانهٔ برشته نیست' });
    } else matches.push({ dim: 'form', id: profile.form });

    Object.keys(profile.selections).forEach((group) => {
      if (o.skipGroup === group) return;
      if (!groupApplies(group, profile)) return;
      let sel = profile.selections[group];
      if (o.override && o.override.group === group) sel = { values: o.override.values, strict: true };
      if (!sel.strict || !sel.values.length) return;
      const vals = valuesFor(product, group);
      if (!vals.length) { unresolved.push({ dim: group, reason: 'این مشخصه برای رکورد ثبت نشده است' }); return; }
      if (vals.some((v) => sel.values.includes(v))) matches.push({ dim: group, ids: vals.filter((v) => sel.values.includes(v)) });
      else conflicts.push({ dim: group, ids: vals, reason: 'با فیلتر سخت‌گیرانهٔ انتخابی شما متفاوت است' });
    });

    if (profile.methodStrict && profile.form === 'roasted' && o.skipGroup !== 'method') {
      const rm = product.recommendedMethods || [];
      if (!rm.length) unresolved.push({ dim: 'method', reason: 'روش دم‌آوری پیشنهادی منبع ثبت نشده است' });
      else if (rm.includes(profile.method)) matches.push({ dim: 'method', id: profile.method });
      else conflicts.push({ dim: 'method', id: profile.method, reason: 'منبع این روش دم‌آوری را پیشنهاد نکرده است' });
    }

    if (o.skipGroup !== 'families') {
      Object.keys(profile.families).forEach((fid) => {
        const st = profile.families[fid].state;
        if (st !== 'must' && st !== 'avoid') return;
        const r = evaluateFamily(product, fid, st);
        if (r.status === 'conflict') conflicts.push({ dim: 'family', id: fid, state: st, reason: r.reason });
        else if (r.status === 'unknown') unresolved.push({ dim: 'family', id: fid, state: st, reason: r.reason });
        else matches.push({ dim: 'family', id: fid, state: st });
      });
    }

    if (o.skipGroup !== 'sensory') {
      Object.keys(profile.sensory).forEach((aid) => {
        const pref = profile.sensory[aid];
        if (pref.state !== 'must' && pref.state !== 'avoid') return;
        const r = evaluateSensory(product.sensory && product.sensory[aid], pref, o.engine);
        if (r.status === 'conflict') conflicts.push({ dim: 'sensory', id: aid, state: pref.state, reason: r.reason });
        else if (r.status === 'unknown') unresolved.push({ dim: 'sensory', id: aid, state: pref.state, reason: r.reason });
        else if (r.status === 'soft-conflict') { unresolved.push({ dim: 'sensory', id: aid, state: pref.state, reason: r.reason, estimated: true }); warnings.push({ dim: 'sensory', id: aid, reason: r.reason }); }
        else matches.push({ dim: 'sensory', id: aid, state: pref.state });
      });
    }

    const status = conflicts.length ? 'conflict' : (unresolved.length ? 'unresolved' : 'compatible');
    return { status, conflicts, unresolved, matches, warnings };
  }

  /**
   * Dependent option states for one selection group.
   * For each option, evaluate products with that group's current value replaced by [option] (strict),
   * keeping every other constraint. Disabled only when zero compatible AND zero unresolved candidates.
   */
  function optionStates(products, profile, group, optionIds, opts) {
    const eligible = products.filter((p) => isEligible(p, profile));
    const selected = new Set(profile.selections[group] ? profile.selections[group].values : []);
    const applies = groupApplies(group, profile);
    const out = {};
    optionIds.forEach((opt) => {
      let compatible = 0; let unknown = 0; let present = 0;
      const blockerCount = {};
      eligible.forEach((p) => {
        const has = valuesFor(p, group).includes(opt);
        if (has) present += 1;
        const r = evaluateHard(p, profile, Object.assign({}, opts, { override: { group, values: [opt] } }));
        if (r.status === 'compatible') compatible += 1;
        else if (r.status === 'unresolved') unknown += 1;
        else if (has) {
          r.conflicts.forEach((c) => { if (c.dim !== group) { const k = c.dim + (c.id ? ':' + c.id : ''); blockerCount[k] = (blockerCount[k] || 0) + 1; } });
        }
      });
      let state; let reason = null;
      if (!applies) { state = 'not-applicable'; reason = 'برای دانهٔ سبز، سطح برشت معنا ندارد و نادیده گرفته می‌شود'; }
      else if (compatible > 0) state = 'available';
      else if (unknown > 0) { state = 'unknown-only'; reason = 'فقط رکوردهایی با دادهٔ ناقص باقی می‌ماند'; }
      else {
        state = 'disabled';
        if (!present) reason = 'در کاتالوگ فعلی رکوردی با این گزینه وجود ندارد (یا با فرم دانهٔ فعلی ناسازگار است)';
        else {
          const top = Object.keys(blockerCount).sort((a, b) => blockerCount[b] - blockerCount[a]).slice(0, 2);
          reason = { code: 'blocked', blockers: top };
        }
      }
      out[opt] = { state: selected.has(opt) ? (state === 'disabled' ? 'selected-conflict' : 'selected') : state, baseState: state, compatible, unknown, present, reason };
    });
    return out;
  }

  /** List active hard constraints and how many additional candidates would survive if each were removed. */
  function blockers(products, profile, opts) {
    const eligible = products.filter((p) => isEligible(p, profile));
    const base = eligible.filter((p) => evaluateHard(p, profile, opts).status !== 'conflict').length;
    const items = [];
    Object.keys(profile.selections).forEach((g) => {
      const s = profile.selections[g];
      if (!s.strict || !s.values.length || !groupApplies(g, profile)) return;
      const n = eligible.filter((p) => evaluateHard(p, profile, Object.assign({}, opts, { skipGroup: g })).status !== 'conflict').length;
      items.push({ kind: 'selection', id: g, gain: n - base });
    });
    if (profile.methodStrict && profile.form === 'roasted') {
      const n = eligible.filter((p) => evaluateHard(p, profile, Object.assign({}, opts, { skipGroup: 'method' })).status !== 'conflict').length;
      items.push({ kind: 'method', id: profile.method, gain: n - base });
    }
    const withPref = (kind, id, mut) => {
      const clone = Util.deepClone(profile);
      mut(clone);
      const n = eligible.filter((p) => evaluateHard(p, clone, opts).status !== 'conflict').length;
      items.push({ kind, id, gain: n - base });
    };
    Object.keys(profile.families).forEach((fid) => {
      const st = profile.families[fid].state;
      if (st === 'must' || st === 'avoid') withPref('family', fid, (c) => { c.families[fid].state = 'neutral'; });
    });
    Object.keys(profile.sensory).forEach((aid) => {
      const st = profile.sensory[aid].state;
      if (st === 'must' || st === 'avoid') withPref('sensory', aid, (c) => { c.sensory[aid].state = 'neutral'; });
    });
    if (profile.form === 'green') {
      const clone = Util.deepClone(profile); clone.form = 'roasted';
      const n = eligible.filter((p) => evaluateHard(p, clone, opts).status !== 'conflict').length;
      items.push({ kind: 'form', id: 'green', gain: n - base });
    }
    return { remaining: base, total: eligible.length, items: items.sort((a, b) => b.gain - a.gain) };
  }

  const API = {
    DEFAULTS, band, overlap, intersects, fractionInside, evaluateSensory, evaluateFamily, valuesFor, countriesOf,
    groupApplies, isEligible, evaluateHard, optionStates, blockers,
  };
  if (isNode) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.Compat = API; }
})(typeof window !== 'undefined' ? window : globalThis);
