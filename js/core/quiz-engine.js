/* Coffee Lab — quiz engine. Questions are data (knowledge.quiz). Answers produce "effects" which are
   merged into the profile with provenance "quiz". Manual choices are never overwritten silently. */
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const Util = isNode ? require('./util.js') : root.CL.Util;
  const TP = isNode ? require('./taste-profile.js') : root.CL.TasteProfile;

  function questionsFor(knowledge, mode) {
    const all = knowledge.quiz.questions;
    if (mode === 'quick') return knowledge.quiz.quickOrder.map((id) => all.find((q) => q.id === id)).filter(Boolean);
    return knowledge.quiz.advancedOrder.map((id) => all.find((q) => q.id === id)).filter(Boolean);
  }

  /** answers: { [questionId]: optionId | 'skip' }. Returns aggregated effects. Later questions win ties;
      sensory targets from several answers are averaged. */
  function inferEffects(questions, answers) {
    const families = {}; const sensory = {}; const lists = { serving: new Set(), occasions: new Set() };
    const scalars = {}; const selections = {};
    const sensoryAcc = {};
    questions.forEach((q) => {
      const a = answers[q.id];
      if (!a || a === 'skip') return;
      const opt = q.options.find((o) => o.id === a);
      if (!opt) return;
      (opt.effects || []).forEach((e) => {
        if (e.type === 'family') families[e.id] = e.state;
        else if (e.type === 'sensory') {
          sensoryAcc[e.id] = sensoryAcc[e.id] || { states: [], targets: [], tols: [] };
          sensoryAcc[e.id].states.push(e.state);
          if (e.target !== undefined) sensoryAcc[e.id].targets.push(e.target);
          if (e.tol !== undefined) sensoryAcc[e.id].tols.push(e.tol);
        } else if (e.type === 'serving' || e.type === 'occasions') lists[e.type].add(e.value);
        else if (e.type === 'caffeineAim' || e.type === 'method' || e.type === 'form') scalars[e.type] = e.value;
        else if (e.type === 'selection') selections[e.group] = { values: e.values.slice(), strict: !!e.strict };
      });
    });
    Object.keys(sensoryAcc).forEach((id) => {
      const acc = sensoryAcc[id];
      const rank = { must: 3, avoid: 2, prefer: 1, neutral: 0 };
      const state = acc.states.slice().sort((a, b) => rank[b] - rank[a])[0];
      const avg = (xs, d) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : d);
      sensory[id] = { state, target: Math.round(avg(acc.targets, 5) * 2) / 2, tol: Math.round(avg(acc.tols, 2) * 2) / 2 };
    });
    return {
      families, sensory, selections,
      serving: Array.from(lists.serving), occasions: Array.from(lists.occasions),
      caffeineAim: scalars.caffeineAim, method: scalars.method, form: scalars.form,
    };
  }

  /** Merge inferred effects into a profile. Fields with source "manual" are kept unless overrideManual is true.
      Returns { profile, applied: [...], skippedManual: [...] }. */
  function applyEffects(profile, effects, opts) {
    const overrideManual = !!(opts && opts.overrideManual);
    const p = Util.deepClone(profile);
    const applied = []; const skippedManual = [];
    const canWrite = (source) => overrideManual || source !== 'manual';

    Object.keys(effects.families).forEach((id) => {
      const cur = p.families[id];
      if (!cur) return;
      if (!canWrite(cur.source)) { if (cur.state !== effects.families[id]) skippedManual.push({ kind: 'family', id, quiz: effects.families[id], manual: cur.state }); return; }
      p.families[id] = { state: effects.families[id], source: 'quiz' };
      applied.push({ kind: 'family', id });
    });
    Object.keys(effects.sensory).forEach((id) => {
      const cur = p.sensory[id];
      if (!cur) return;
      const e = effects.sensory[id];
      if (!canWrite(cur.source)) { skippedManual.push({ kind: 'sensory', id, quiz: e.state, manual: cur.state }); return; }
      p.sensory[id] = { state: e.state, target: e.target, tol: e.tol, source: 'quiz' };
      applied.push({ kind: 'sensory', id });
    });
    Object.keys(effects.selections).forEach((g) => {
      const cur = p.selections[g];
      if (!cur) return;
      if (!canWrite(cur.source)) { skippedManual.push({ kind: 'selection', id: g }); return; }
      p.selections[g] = { values: effects.selections[g].values, strict: effects.selections[g].strict, source: 'quiz' };
      applied.push({ kind: 'selection', id: g });
    });
    ['serving', 'occasions'].forEach((field) => {
      if (!effects[field].length) return;
      if (!canWrite(p.sources[field])) { skippedManual.push({ kind: field, id: field }); return; }
      p[field] = effects[field].slice();
      p.sources[field] = 'quiz';
      applied.push({ kind: field, id: field });
    });
    ['caffeineAim', 'method', 'form'].forEach((field) => {
      if (effects[field] === undefined) return;
      if (!canWrite(p.sources[field])) { skippedManual.push({ kind: field, id: field }); return; }
      p[field] = effects[field];
      p.sources[field] = 'quiz';
      applied.push({ kind: field, id: field });
    });
    p.meta = Object.assign({}, p.meta, { updatedAt: Util.nowISO() });
    return { profile: p, applied, skippedManual };
  }

  /** Completeness/confidence of a quiz run: how many questions were answered and how many constrain the profile. */
  function completeness(questions, answers) {
    const total = questions.length;
    let answered = 0; let constraining = 0;
    questions.forEach((q) => {
      const a = answers[q.id];
      if (!a || a === 'skip') return;
      answered += 1;
      const opt = q.options.find((o) => o.id === a);
      if (opt && (opt.effects || []).some((e) => e.state !== 'neutral')) constraining += 1;
    });
    const answeredRatio = total ? answered / total : 0;
    const constrainRatio = total ? constraining / total : 0;
    return { total, answered, constraining, answeredRatio, score: Math.round(100 * (0.6 * answeredRatio + 0.4 * constrainRatio)) };
  }

  function finishRun(profile, mode, questions, answers, opts) {
    const effects = inferEffects(questions, answers);
    const res = applyEffects(profile, effects, opts);
    const comp = completeness(questions, answers);
    res.profile.meta.quizRuns = (res.profile.meta.quizRuns || []).concat([{ mode, at: Util.nowISO(), answered: comp.answered, total: comp.total, score: comp.score }]).slice(-10);
    res.completeness = comp;
    res.effects = effects;
    return res;
  }

  const API = { questionsFor, inferEffects, applyEffects, completeness, finishRun };
  if (isNode) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.Quiz = API; }
  void TP;
})(typeof window !== 'undefined' ? window : globalThis);
