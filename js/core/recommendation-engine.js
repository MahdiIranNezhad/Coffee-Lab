/* Coffee Lab — explainable recommendation ranking.
   Two separate outputs per record:
     compatibility (0–100): how well KNOWN properties fit the profile (unknown dimensions are excluded, not zero)
     confidence    (0–100): how complete and trustworthy the evidence behind that score is.
   Weights live in knowledge.engine.weights (data, not hidden constants). */
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const Util = isNode ? require('./util.js') : root.CL.Util;
  const Compat = isNode ? require('./compatibility-engine.js') : root.CL.Compat;

  const EVIDENCE_QUALITY = {
    'independent-source': 0.85, 'manufacturer-claimed': 0.7, 'vendor-claimed': 0.65, 'user-entered': 0.6,
    'general-reference': 0.4, 'model-estimate': 0.25, unknown: 0,
  };
  const CAFFEINE_LEVEL = { low: 1, medium: 2, high: 3, 'very-high': 4 };
  const AIM_LEVEL = { low: 1, medium: 2, high: 3, max: 4 };

  function mean(xs) { return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; }

  /** Score how well a product satisfies a serving/occasion rule. Returns { score|null, known, total, notes[] }. */
  function scoreRule(product, rule) {
    const parts = []; let total = 0;
    if (rule.roast) {
      total += 1;
      const vals = Compat.valuesFor(product, 'roast');
      if (vals.length) parts.push(vals.some((v) => rule.roast.includes(v)) ? 1 : 0.2);
    }
    if (rule.families) {
      total += 1;
      const fams = product.flavorFamilies || [];
      if (fams.some((f) => rule.families.includes(f))) parts.push(1);
      else if (product.flavorFamiliesCompleteness === 'complete') parts.push(0);
      else if (fams.length) parts.push(0.4);
    }
    if (rule.sensory) {
      Object.keys(rule.sensory).forEach((attr) => {
        total += 1;
        const v = product.sensory && product.sensory[attr];
        if (v) parts.push(Compat.intersects(v.range, rule.sensory[attr]) ? 1 : 0.2);
      });
    }
    if (rule.caffeine) {
      total += 1;
      const c = product.caffeine && product.caffeine.relative;
      if (c) parts.push(rule.caffeine.includes(c) ? 1 : 0.3);
    }
    return { score: mean(parts), known: parts.length, total };
  }

  function methodFit(product, profile, knowledge) {
    if (profile.form === 'green') return { score: null, note: 'green' };
    const rm = product.recommendedMethods || [];
    if (rm.length) {
      return rm.includes(profile.method)
        ? { score: 1, evidence: product.recommendedMethodsEvidence || 'vendor-claimed', note: 'recommended' }
        : { score: 0.45, evidence: product.recommendedMethodsEvidence || 'vendor-claimed', note: 'not-listed' };
    }
    const method = (knowledge.methods || []).find((m) => m.id === profile.method);
    const vals = Compat.valuesFor(product, 'roast');
    if (method && method.roastAffinity && vals.length) {
      return { score: vals.some((v) => method.roastAffinity.includes(v)) ? 0.8 : 0.4, evidence: 'general-reference', note: 'roast-affinity' };
    }
    return { score: null, note: 'unknown' };
  }

  /**
   * Score one product. Returns a full explanation object.
   */
  function scoreProduct(product, profile, knowledge, opts) {
    const engine = knowledge.engine;
    const W = Object.assign({}, engine.weights, (opts && opts.weights) || {});
    const hard = Compat.evaluateHard(product, profile, opts);
    const comps = {}; // name -> { score|null, weight, requested:boolean, evidence:[] }
    const why = []; const concerns = []; const missing = [];

    // 1. sensory (non-neutral attributes, all modes contribute to soft score)
    const sensScores = []; const sensEvidence = []; let sensRequested = 0;
    Object.keys(profile.sensory).forEach((aid) => {
      const pref = profile.sensory[aid];
      if (pref.state === 'neutral') return;
      sensRequested += 1;
      const val = product.sensory && product.sensory[aid];
      const r = Compat.evaluateSensory(val, pref, opts && opts.engine);
      if (r.score === null) { missing.push({ dim: 'sensory', id: aid }); return; }
      sensScores.push(r.score);
      sensEvidence.push(EVIDENCE_QUALITY[val.evidenceType] !== undefined ? EVIDENCE_QUALITY[val.evidenceType] * (0.5 + 0.5 * (val.confidence || 0)) : 0.2);
      const item = { dim: 'sensory', id: aid, state: pref.state, range: val.range, evidenceType: val.evidenceType, reason: r.reason };
      if (r.status === 'match') why.push(item); else concerns.push(item);
    });
    comps.sensory = { score: mean(sensScores), weight: W.sensory, requested: sensRequested > 0, known: sensScores.length, total: sensRequested, quality: mean(sensEvidence) };

    // 2. flavor families
    const famScores = []; let famRequested = 0;
    Object.keys(profile.families).forEach((fid) => {
      const st = profile.families[fid].state;
      if (st === 'neutral') return;
      famRequested += 1;
      const r = Compat.evaluateFamily(product, fid, st);
      if (r.score === null) { missing.push({ dim: 'family', id: fid }); return; }
      famScores.push(r.score);
      const item = { dim: 'family', id: fid, state: st, reason: r.reason };
      if (r.status === 'match') why.push(item); else concerns.push(item);
    });
    comps.flavor = { score: mean(famScores), weight: W.flavor, requested: famRequested > 0, known: famScores.length, total: famRequested,
      quality: (product.sourceRecords || []).some((s) => (s.supports || []).includes('sensoryNotes')) ? 0.65 : 0.4 };

    // 3. brewing method (always requested in roasted mode because a default method exists)
    const mf = methodFit(product, profile, knowledge);
    comps.method = { score: mf.score, weight: W.method, requested: profile.form === 'roasted', known: mf.score === null ? 0 : 1, total: 1, quality: EVIDENCE_QUALITY[mf.evidence] || 0 };
    if (mf.score === null && profile.form === 'roasted') missing.push({ dim: 'method', id: profile.method });
    else if (mf.note === 'recommended') why.push({ dim: 'method', id: profile.method, reason: 'منبع این روش را پیشنهاد کرده است' });
    else if (mf.note === 'roast-affinity') (mf.score >= 0.8 ? why : concerns).push({ dim: 'method', id: profile.method, estimated: true,
      reason: mf.score >= 0.8 ? 'سطح برشت معمول این دسته با این روش هم‌خوانی کلی دارد (قاعدهٔ عمومی)' : 'سطح برشت معمول این دسته برای این روش رایج نیست (قاعدهٔ عمومی)' });
    else if (mf.note === 'not-listed') concerns.push({ dim: 'method', id: profile.method, reason: 'منبع روش‌های دیگری را پیشنهاد کرده است' });

    // 4. species / origin / process / roast soft preferences (non-strict selections)
    const attrScores = []; let attrRequested = 0;
    ['species', 'origin', 'process', 'roast', 'categoryGroup'].forEach((g) => {
      const sel = profile.selections[g];
      if (!sel || !sel.values.length || !Compat.groupApplies(g, profile)) return;
      attrRequested += 1;
      const vals = Compat.valuesFor(product, g);
      if (!vals.length) { missing.push({ dim: g }); return; }
      const ok = vals.some((v) => sel.values.includes(v));
      attrScores.push(ok ? 1 : 0);
      (ok ? why : concerns).push({ dim: g, ids: vals, reason: ok ? 'با انتخاب شما هم‌خوان است' : 'با انتخاب شما متفاوت است' });
    });
    comps.attributes = { score: mean(attrScores), weight: W.attributes, requested: attrRequested > 0, known: attrScores.length, total: attrRequested, quality: 0.6 };

    // 5. serving & occasion (general-reference rules)
    const soScores = []; let soRequested = 0;
    profile.serving.forEach((sid) => {
      soRequested += 1;
      if ((product.servingFit || []).includes(sid)) { soScores.push(1); why.push({ dim: 'serving', id: sid, reason: 'منبع برای این سبک سرو مناسب دانسته است' }); return; }
      const rule = engine.servingRules[sid];
      if (!rule) return;
      const r = scoreRule(product, rule);
      if (r.score === null) { missing.push({ dim: 'serving', id: sid }); return; }
      soScores.push(r.score);
      (r.score >= 0.6 ? why : concerns).push({ dim: 'serving', id: sid, estimated: true, reason: r.score >= 0.6 ? 'بر اساس قواعد عمومی برای این سبک سرو مناسب به نظر می‌رسد' : 'بر اساس قواعد عمومی برای این سبک سرو انتخاب اول نیست' });
    });
    profile.occasions.forEach((oid) => {
      soRequested += 1;
      const rule = engine.occasionRules[oid];
      if (!rule) return;
      const r = scoreRule(product, rule);
      if (r.score === null) { missing.push({ dim: 'occasion', id: oid }); return; }
      soScores.push(r.score);
      (r.score >= 0.6 ? why : concerns).push({ dim: 'occasion', id: oid, estimated: true, reason: r.score >= 0.6 ? 'با ویژگی‌های معمول این موقعیت هم‌خوان است' : 'برای این موقعیت انتخاب معمولی نیست' });
    });
    comps.servingOccasion = { score: mean(soScores), weight: W.servingOccasion, requested: soRequested > 0, known: soScores.length, total: soRequested, quality: 0.35 };

    // 6. caffeine
    if (profile.caffeineAim && profile.caffeineAim !== 'any') {
      const c = product.caffeine && product.caffeine.relative;
      if (c) {
        const d = Math.abs(CAFFEINE_LEVEL[c] - AIM_LEVEL[profile.caffeineAim]);
        const s = [1, 0.6, 0.25, 0][d];
        comps.caffeine = { score: s, weight: W.caffeine, requested: true, known: 1, total: 1, quality: EVIDENCE_QUALITY[product.caffeine.evidenceType] || 0.3 };
        (s >= 0.6 ? why : concerns).push({ dim: 'caffeine', id: c, estimated: product.caffeine.evidenceType !== 'vendor-claimed', reason: s >= 0.6 ? 'کافئین نسبی نزدیک به هدف شماست' : 'کافئین نسبی با هدف شما فاصله دارد' });
      } else { comps.caffeine = { score: null, weight: W.caffeine, requested: true, known: 0, total: 1, quality: 0 }; missing.push({ dim: 'caffeine' }); }
    } else comps.caffeine = { score: null, weight: W.caffeine, requested: false, known: 0, total: 0, quality: 0 };

    // 7. accessibility (always a mild factor in roasted mode)
    const st = product.availability && product.availability.status;
    const accScore = engine.accessibilityScore[st];
    comps.accessibility = { score: accScore === undefined ? null : accScore, weight: W.accessibility, requested: true, known: accScore === undefined ? 0 : 1, total: 1, quality: 0.6 };

    // 8. value label — only when the user opts in
    if (profile.useValue && profile.valuePref.length) {
      const lvl = product.valueLabel && product.valueLabel.level;
      if (lvl && lvl !== 'unknown') {
        const ok = profile.valuePref.includes(lvl);
        comps.value = { score: ok ? 1 : 0.2, weight: W.value, requested: true, known: 1, total: 1, quality: product.valueLabel.confidence || 0.3 };
        (ok ? why : concerns).push({ dim: 'value', id: lvl, reason: ok ? 'جایگاه قیمتی تقریبی مطابق انتخاب شماست' : 'جایگاه قیمتی تقریبی با انتخاب شما فرق دارد' });
      } else { comps.value = { score: null, weight: W.value, requested: true, known: 0, total: 1, quality: 0 }; missing.push({ dim: 'value' }); }
    } else comps.value = { score: null, weight: W.value, requested: false, known: 0, total: 0, quality: 0 };

    // ---- aggregate: compatibility over KNOWN components only (weights renormalised)
    let wSum = 0; let sSum = 0; let reqW = 0; let knownW = 0; const qualities = [];
    Object.keys(comps).forEach((k) => {
      const c = comps[k];
      if (!c.requested) return;
      reqW += c.weight;
      const coverage = c.total ? c.known / c.total : 0;
      knownW += c.weight * coverage;
      if (c.score !== null && c.score !== undefined) {
        wSum += c.weight; sSum += c.weight * c.score;
        if (c.quality !== null && c.quality !== undefined) qualities.push(c.quality);
      }
    });
    const compatibility = wSum > 0 ? Math.round(100 * sSum / wSum) : null;
    const coverage = reqW > 0 ? knownW / reqW : 0;
    const quality = mean(qualities) || 0;
    const confidence = Math.round(100 * (0.4 * coverage + 0.3 * quality + 0.3 * (product.overallConfidence || 0)));

    hard.conflicts.forEach((c) => concerns.unshift(Object.assign({ hard: true }, c)));
    hard.unresolved.forEach((u) => { if (!missing.some((m) => m.dim === u.dim && m.id === u.id)) missing.push(Object.assign({ hard: true }, u)); });

    return {
      id: product.id, status: hard.status, hard, compatibility, confidence, coverage: Math.round(coverage * 100),
      components: comps, why, concerns, missing,
    };
  }

  /** Rank products. Conflicts are returned separately (never silently hidden). Deterministic ordering. */
  function rank(products, profile, knowledge, opts) {
    const eligible = products.filter((p) => Compat.isEligible(p, profile));
    const results = eligible.map((p) => scoreProduct(p, profile, knowledge, opts));
    const order = { compatible: 0, unresolved: 1, conflict: 2 };
    const cmp = (a, b) => {
      const ca = a.compatibility === null ? -1 : a.compatibility; const cb = b.compatibility === null ? -1 : b.compatibility;
      if (cb !== ca) return cb - ca;
      if (b.confidence !== a.confidence) return b.confidence - a.confidence;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    };
    const visible = results.filter((r) => r.status !== 'conflict').sort((a, b) => (order[a.status] - order[b.status]) || cmp(a, b));
    // Keep compatible first, but let a far better unresolved record interleave? No: status grouping is clearer to the user.
    const conflicts = results.filter((r) => r.status === 'conflict').sort(cmp);
    return { results: visible, conflicts, total: eligible.length, excludedLeads: products.filter((p) => p.recordType === 'brand-lead' && !profile.includeLeads).length };
  }

  const SORT_KEYS = ['relevance', 'confidence', 'name', 'origin', 'availability', 'roast', 'acidity', 'body', 'bitterness', 'sweetness', 'caffeine'];
  const AVAIL_RANK = { 'easy-access': 1, limited: 2, 'online-listed': 3, 'not-verified': 4, 'reference-only': 5 };
  const ROAST_RANK = { light: 1, 'medium-light': 2, medium: 3, 'medium-dark': 4, dark: 5 };
  const CAFF_RANK = { low: 1, medium: 2, high: 3, 'very-high': 4 };

  /** Sort value for one product; null = unknown (always placed last). */
  function sortValue(p, key, countryName) {
    switch (key) {
      case 'name': return (p.name.fa || p.name.en || '');
      case 'origin': {
        const c = (p.origin && p.origin.country) || ((p.originComponents || [])[0] || {}).country;
        return c ? (countryName ? countryName(c) : c) : null;
      }
      case 'availability': return AVAIL_RANK[p.availability && p.availability.status] || null;
      case 'roast': {
        const lv = p.roast ? (p.roast.level ? [p.roast.level] : (p.roast.typicalLevels || [])) : [];
        const r = lv.map((l) => ROAST_RANK[l]).filter(Boolean);
        return r.length ? Math.min.apply(null, r) + (Math.max.apply(null, r) - Math.min.apply(null, r)) / 10 : null;
      }
      case 'caffeine': {
        if (p.caffeine && p.caffeine.relative) return CAFF_RANK[p.caffeine.relative];
        const v = p.sensory && p.sensory.caffeine;
        return v ? 1 + ((v.range[0] + v.range[1]) / 2) * 0.3 : null;
      }
      default: {
        const v = p.sensory && p.sensory[key];
        return v ? (v.range[0] + v.range[1]) / 2 : null;
      }
    }
  }

  /**
   * Re-order ranked results. "relevance" keeps the engine order (status, compatibility, confidence).
   * dir: 'asc' | 'desc'. Unknown values always go last; ties fall back to engine order (stable, deterministic).
   */
  function sortResults(results, productsById, key, dir, countryName) {
    if (!key || key === 'relevance') return dir === 'asc' ? results.slice().reverse() : results.slice();
    const sign = dir === 'desc' ? -1 : 1;
    const idx = new Map(results.map((r, i) => [r.id, i]));
    const val = (r) => {
      if (key === 'confidence') return r.confidence;
      return sortValue(productsById[r.id], key, countryName);
    };
    return results.slice().sort((a, b) => {
      const va = val(a); const vb = val(b);
      if (va === null && vb === null) return idx.get(a.id) - idx.get(b.id);
      if (va === null) return 1;
      if (vb === null) return -1;
      const c = typeof va === 'string' ? va.localeCompare(vb, 'fa') : va - vb;
      return c !== 0 ? sign * c : idx.get(a.id) - idx.get(b.id);
    });
  }

  const API = { scoreProduct, rank, scoreRule, methodFit, sortResults, sortValue, SORT_KEYS, EVIDENCE_QUALITY };
  if (isNode) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.Recommend = API; }
  void Util;
})(typeof window !== 'undefined' ? window : globalThis);
