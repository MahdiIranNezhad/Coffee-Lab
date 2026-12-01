/* Coffee Lab — blend suggestions (pure, deterministic).
   Builds 2- and 3-component blends from single-origin roasted records, predicts each with the blend engine
   (weighted intervals) and scores it against a goal (the user's taste profile or a preset in knowledge.blendGoals).
   Unknown attributes are never treated as a match; model estimates count less than sourced data. */
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const Util = isNode ? require('./util.js') : root.CL.Util;
  const B = isNode ? require('./blend-engine.js') : root.CL.Blend;
  const Compat = isNode ? require('./compatibility-engine.js') : root.CL.Compat;

  const PAIR_RATIOS = [[50, 50], [60, 40], [70, 30], [80, 20]];
  const TRIPLE_RATIOS = [[50, 30, 20], [40, 30, 30], [34, 33, 33]];
  const W = { attributes: 0.55, families: 0.25, species: 0.1, access: 0.1 };
  const UNKNOWN_ATTR_SCORE = 0.25; // unknown is not a match: low but non-zero so partial data does not dominate
  const ACCESS = { 'easy-access': 1, limited: 0.75, 'online-listed': 0.6, 'not-verified': 0.3, 'reference-only': 0 };

  /** Turn the user's taste profile into a goal. Returns null when the profile has no usable preference. */
  function goalFromProfile(profile, knowledge) {
    const sensory = {};
    const avoid = {};
    Object.keys(profile.sensory || {}).forEach((a) => {
      const s = profile.sensory[a];
      if (s.state === 'prefer' || s.state === 'must') sensory[a] = { target: s.target, tol: Math.max(1, s.tol), weight: s.state === 'must' ? 1.5 : 1 };
      else if (s.state === 'avoid') avoid[a] = Compat.band(s.target, s.tol);
    });
    const families = Object.keys(profile.families || {}).filter((f) => ['prefer', 'must'].includes(profile.families[f].state));
    const avoidFamilies = Object.keys(profile.families || {}).filter((f) => profile.families[f].state === 'avoid');
    const robusta = { low: [0, 0], medium: [0, 20], high: [20, 60], max: [50, 100] }[profile.caffeineAim] || null;
    if (!Object.keys(sensory).length && !families.length && !Object.keys(avoid).length && !robusta) return null;
    const lbl = (knowledge.blendGoalProfileLabel) || 'مطابق پروفایل طعم من';
    return { id: 'profile', fa: lbl, sensory, avoid, families, avoidFamilies, robusta, fromProfile: true };
  }

  function goalById(id, profile, knowledge) {
    if (id === 'profile') return goalFromProfile(profile, knowledge);
    const g = (knowledge.blendGoals || []).find((x) => x.id === id);
    if (!g) return null;
    return Object.assign({ avoid: {}, avoidFamilies: [], families: [], robusta: null }, g);
  }

  /** Records allowed as blend components. */
  function candidates(products, goal, profile, opts) {
    const o = opts || {};
    return products.filter((p) => {
      if (p.retired || p.isReferenceOnly || p.recordType === 'brand-lead' || p.recordType === 'blend') return false;
      if (!(p.forms || []).includes('roasted')) return false;
      if (o.accessibleOnly && !['easy-access', 'limited'].includes(p.availability && p.availability.status)) return false;
      if (goal.fromProfile && profile && Compat.evaluateHard(p, Object.assign({}, profile, { form: 'roasted' })).status === 'conflict') return false;
      const attrs = Object.keys(goal.sensory || {});
      if (attrs.length && !attrs.some((a) => p.sensory && p.sensory[a])) return false;
      return true;
    });
  }

  function robustaPct(p) {
    if (p.speciesShare && typeof p.speciesShare.robusta === 'number') return p.speciesShare.robusta;
    if ((p.species || []).length === 1) return p.species[0] === 'robusta' ? 100 : 0;
    return null;
  }

  /** Score a blend object against a goal. Returns { score 0–100, confidence 0–100, details }. */
  function scoreBlend(blend, byId, goal) {
    const attrIds = Array.from(new Set(Object.keys(goal.sensory || {}).concat(Object.keys(goal.avoid || {}))));
    const pr = B.predict(blend, byId, attrIds);
    const total = B.total(blend.components) || 100;
    const details = { attributes: {}, families: {}, robusta: null, avoidHits: [] };

    // sensory targets
    let aSum = 0; let aW = 0;
    Object.keys(goal.sensory || {}).forEach((a) => {
      const t = goal.sensory[a]; const w = t.weight || 1;
      const p = pr.attributes[a];
      let s;
      if (!p || !p.range) s = UNKNOWN_ATTR_SCORE;
      else {
        const mid = (p.range[0] + p.range[1]) / 2;
        const d = Math.max(0, Math.abs(mid - t.target) - (t.tol || 1));
        const fit = Math.max(0, 1 - d / 3);
        const width = p.range[1] - p.range[0];
        const certainty = (0.55 + 0.45 * (p.coverage / 100)) * (1 - 0.35 * (p.estimatedShare / 100)) * (1 - Math.min(0.3, Math.max(0, width - 2) / 15));
        s = fit * certainty;
        details.attributes[a] = { range: p.range, target: t.target, tol: t.tol || 1, fit, coverage: p.coverage, estimatedShare: p.estimatedShare };
      }
      if (!details.attributes[a]) details.attributes[a] = { range: null, target: t.target, tol: t.tol || 1, fit: null, coverage: 0 };
      aSum += w * s; aW += w;
    });
    // avoid bands: a predicted midpoint inside the band is penalised
    let avoidPenalty = 0;
    Object.keys(goal.avoid || {}).forEach((a) => {
      const p = pr.attributes[a];
      if (!p || !p.range) return;
      const mid = (p.range[0] + p.range[1]) / 2;
      const band = goal.avoid[a];
      if (mid >= band[0] && mid <= band[1]) { avoidPenalty += 0.15; details.avoidHits.push(a); }
    });
    const attrScore = aW ? aSum / aW : null;

    // flavor families: share of blend weight whose source mentions each wanted family
    let famScore = null;
    if ((goal.families || []).length) {
      const parts = goal.families.map((f) => { const sh = pr.families[f] || 0; details.families[f] = sh; return Math.min(1, sh / 40); });
      famScore = parts.reduce((x, y) => x + y, 0) / parts.length;
    }
    (goal.avoidFamilies || []).forEach((f) => { if ((pr.families[f] || 0) >= 20) { avoidPenalty += 0.1; details.avoidHits.push('family:' + f); } });

    // robusta share
    let spScore = null;
    let rKnown = 0; let rSum = 0;
    blend.components.forEach((c) => { const p = byId[c.refId]; const r = p ? robustaPct(p) : null; if (r !== null) { rKnown += c.percent; rSum += c.percent * r / 100; } });
    const robusta = rKnown ? Math.round(rSum * 100 / rKnown) : null;
    details.robusta = robusta;
    if (goal.robusta) {
      if (robusta === null) spScore = UNKNOWN_ATTR_SCORE;
      else { const [lo, hi] = goal.robusta; const d = robusta < lo ? lo - robusta : robusta > hi ? robusta - hi : 0; spScore = Math.max(0, 1 - d / 30); }
    }

    // accessibility (weighted by share)
    let acc = 0;
    blend.components.forEach((c) => { const p = byId[c.refId]; acc += (c.percent / total) * (p ? (ACCESS[p.availability && p.availability.status] || 0) : 0); });

    const parts = [[attrScore, W.attributes], [famScore, W.families], [spScore, W.species], [acc, W.access]].filter(([v]) => v !== null);
    const wSum = parts.reduce((x, [, w]) => x + w, 0);
    let score = wSum ? parts.reduce((x, [v, w]) => x + v * w, 0) / wSum : 0;
    score = Math.max(0, score - avoidPenalty);
    const confAttrs = attrIds.map((a) => (pr.attributes[a] ? pr.attributes[a].confidence : 0));
    const confidence = confAttrs.length ? Math.round(confAttrs.reduce((x, y) => x + y, 0) / confAttrs.length) : pr.overallConfidence;
    return { score: Math.round(score * 100), confidence, prediction: pr, details };
  }

  /** Describe what each component contributes (largest value among components for a goal attribute / family). */
  function roles(blend, byId, goal) {
    const out = {};
    blend.components.forEach((c) => { out[c.refId] = { attributes: [], families: [] }; });
    Object.keys(goal.sensory || {}).forEach((a) => {
      const vals = blend.components.map((c) => { const v = byId[c.refId] && byId[c.refId].sensory && byId[c.refId].sensory[a]; return { id: c.refId, m: v ? (v.range[0] + v.range[1]) / 2 : null }; }).filter((x) => x.m !== null);
      if (vals.length < 2) return;
      vals.sort((x, y) => y.m - x.m);
      if (vals[0].m - vals[vals.length - 1].m >= 1.5) out[vals[0].id].attributes.push(a);
    });
    (goal.families || []).forEach((f) => blend.components.forEach((c) => { const p = byId[c.refId]; if (p && (p.flavorFamilies || []).includes(f)) out[c.refId].families.push(f); }));
    return out;
  }

  function makeBlend(ids, ratios) {
    return { form: 'roasted', components: ids.map((id, i) => ({ refId: id, percent: ratios[i] })) };
  }

  function permutations(arr) {
    if (arr.length <= 1) return [arr];
    const out = [];
    arr.forEach((x, i) => permutations(arr.slice(0, i).concat(arr.slice(i + 1))).forEach((p) => out.push([x].concat(p))));
    return out;
  }
  function uniqueRatios(r) {
    const seen = new Set(); const out = [];
    permutations(r).forEach((p) => { const k = p.join('/'); if (!seen.has(k)) { seen.add(k); out.push(p); } });
    return out;
  }

  /**
   * Suggest blends.
   * opts: { goalId, size: 2 | 3 | 'both', includeId, accessibleOnly, limit, poolSize }
   * Returns { ok, reason?, goal, suggestions: [{ components, score, confidence, prediction, details, roles }] }
   */
  function suggest(products, profile, knowledge, opts) {
    const o = Object.assign({ goalId: 'profile', size: 'both', includeId: null, accessibleOnly: true, limit: 5, poolSize: 14 }, opts || {});
    const goal = goalById(o.goalId, profile, knowledge);
    if (!goal) return { ok: false, reason: o.goalId === 'profile' ? 'empty-profile' : 'unknown-goal', suggestions: [] };
    const byId = {}; products.forEach((p) => { byId[p.id] = p; });
    const cand = candidates(products, goal, profile, o);
    if (o.includeId && !cand.some((p) => p.id === o.includeId)) {
      const inc = byId[o.includeId];
      if (inc && (inc.forms || []).includes('roasted') && !inc.isReferenceOnly) cand.push(inc);
      else return { ok: false, reason: 'include-invalid', goal, suggestions: [] };
    }
    if (cand.length < 2) return { ok: false, reason: 'too-few', goal, suggestions: [] };

    // Pool: best single records for the goal + extremes for each target attribute (complements) + the included record.
    const single = cand.map((p) => ({ id: p.id, s: scoreBlend(makeBlend([p.id], [100]), byId, goal).score })).sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : 1));
    const pool = new Set(single.slice(0, Math.max(6, Math.ceil(o.poolSize / 2))).map((x) => x.id));
    Object.keys(goal.sensory || {}).forEach((a) => {
      const withA = cand.filter((p) => p.sensory && p.sensory[a]).map((p) => ({ id: p.id, m: (p.sensory[a].range[0] + p.sensory[a].range[1]) / 2, est: p.sensory[a].evidenceType === 'model-estimate' }))
        .sort((x, y) => (x.est - y.est) || (y.m - x.m) || (x.id < y.id ? -1 : 1));
      withA.slice(0, 2).forEach((x) => pool.add(x.id));
      withA.slice().sort((x, y) => (x.est - y.est) || (x.m - y.m) || (x.id < y.id ? -1 : 1)).slice(0, 2).forEach((x) => pool.add(x.id));
    });
    if (o.includeId) pool.add(o.includeId);
    // Insertion order = priority (best singles first, then complements); cap keeps the search fast.
    const ids = Array.from(pool).slice(0, o.poolSize + 6);
    if (o.includeId && !ids.includes(o.includeId)) ids.push(o.includeId);

    const results = [];
    const consider = (combo, ratios) => {
      if (o.includeId && !combo.includes(o.includeId)) return;
      const blend = makeBlend(combo, ratios);
      const r = scoreBlend(blend, byId, goal);
      results.push({ components: blend.components, score: r.score, confidence: r.confidence, prediction: r.prediction, details: r.details, key: combo.slice().sort().join('+') });
    };
    const sizes = o.size === 'both' ? [2, 3] : [Number(o.size)];
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        if (sizes.includes(2)) PAIR_RATIOS.forEach((r) => { consider([ids[i], ids[j]], r); if (r[0] !== r[1]) consider([ids[j], ids[i]], r); });
        if (sizes.includes(3)) {
          for (let k = j + 1; k < ids.length; k += 1) {
            TRIPLE_RATIOS.forEach((r) => uniqueRatios(r).forEach((pr) => consider([ids[i], ids[j], ids[k]], pr)));
          }
        }
      }
    }
    results.sort((a, b) => b.score - a.score || b.confidence - a.confidence || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

    // Diversity: one ratio per component set; each record at most twice in the final list.
    const out = []; const seenSets = new Set(); const uses = {};
    for (const r of results) {
      if (out.length >= o.limit) break;
      if (seenSets.has(r.key)) continue;
      if (r.components.some((c) => (uses[c.refId] || 0) >= 2 && c.refId !== o.includeId)) continue;
      seenSets.add(r.key);
      r.components.forEach((c) => { uses[c.refId] = (uses[c.refId] || 0) + 1; });
      r.roles = roles(r, byId, goal);
      out.push(r);
    }
    return { ok: true, goal, suggestions: out, evaluated: results.length, poolSize: ids.length };
  }

  const API = { suggest, scoreBlend, goalFromProfile, goalById, candidates, PAIR_RATIOS, TRIPLE_RATIOS };
  if (isNode) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.BlendSuggest = API; }
  void Util;
})(typeof window !== 'undefined' ? window : globalThis);
