/* Coffee Lab — taste profile model with provenance (default / quiz / manual). Pure functions. */
(function (root) {
  'use strict';
  const Util = (typeof module !== 'undefined' && module.exports) ? require('./util.js') : root.CL.Util;

  const STATES = ['neutral', 'prefer', 'must', 'avoid'];
  const SELECTION_GROUPS = ['species', 'roast', 'process', 'origin', 'availability', 'categoryGroup'];
  const CAFFEINE_AIMS = ['any', 'low', 'medium', 'high', 'max'];
  const DEFAULT_TARGET = 5;
  const DEFAULT_TOL = 2;

  function createDefaultProfile(knowledge) {
    const families = {};
    knowledge.flavorFamilies.forEach((f) => { families[f.id] = { state: 'neutral', source: 'default' }; });
    const sensory = {};
    knowledge.sensoryAttributes.forEach((a) => {
      sensory[a.id] = { state: 'neutral', target: DEFAULT_TARGET, tol: DEFAULT_TOL, source: 'default' };
    });
    const selections = {};
    SELECTION_GROUPS.forEach((g) => { selections[g] = { values: [], strict: false, source: 'default' }; });
    return {
      form: 'roasted',
      method: knowledge.defaults && knowledge.defaults.method ? knowledge.defaults.method : 'espresso-semi',
      methodStrict: false,
      selections,
      families,
      sensory,
      occasions: [],
      serving: [],
      caffeineAim: 'any',
      useValue: false,
      valuePref: [],
      includeLeads: false,
      sources: { method: 'default', occasions: 'default', serving: 'default', caffeineAim: 'default' },
      notes: '',
      meta: { createdAt: Util.nowISO(), updatedAt: Util.nowISO(), quizRuns: [] },
    };
  }

  /** Ensure a stored profile has every dimension of the current knowledge base (forward compatible). */
  function normalizeProfile(profile, knowledge) {
    const base = createDefaultProfile(knowledge);
    if (!Util.isPlainObject(profile)) return base;
    const p = Object.assign({}, base, profile);
    p.families = Object.assign({}, base.families, Util.isPlainObject(profile.families) ? profile.families : {});
    p.sensory = Object.assign({}, base.sensory, Util.isPlainObject(profile.sensory) ? profile.sensory : {});
    p.selections = Object.assign({}, base.selections, Util.isPlainObject(profile.selections) ? profile.selections : {});
    SELECTION_GROUPS.forEach((g) => {
      const s = p.selections[g];
      p.selections[g] = { values: Array.isArray(s && s.values) ? s.values.slice() : [], strict: !!(s && s.strict), source: (s && s.source) || 'default' };
    });
    Object.keys(p.families).forEach((k) => {
      const f = p.families[k];
      if (!f || !STATES.includes(f.state)) p.families[k] = { state: 'neutral', source: 'default' };
    });
    Object.keys(p.sensory).forEach((k) => {
      const s = p.sensory[k] || {};
      p.sensory[k] = {
        state: STATES.includes(s.state) ? s.state : 'neutral',
        target: Number.isFinite(Number(s.target)) ? Util.clamp(Number(s.target), 0, 10) : DEFAULT_TARGET,
        tol: Number.isFinite(Number(s.tol)) ? Util.clamp(Number(s.tol), 0, 5) : DEFAULT_TOL,
        source: s.source || 'default',
      };
    });
    if (!['roasted', 'green'].includes(p.form)) p.form = 'roasted';
    if (!CAFFEINE_AIMS.includes(p.caffeineAim)) p.caffeineAim = 'any';
    p.occasions = Array.isArray(p.occasions) ? p.occasions.slice() : [];
    p.serving = Array.isArray(p.serving) ? p.serving.slice() : [];
    p.valuePref = Array.isArray(p.valuePref) ? p.valuePref.slice() : [];
    p.sources = Object.assign({}, base.sources, Util.isPlainObject(profile.sources) ? profile.sources : {});
    p.meta = Object.assign({}, base.meta, Util.isPlainObject(profile.meta) ? profile.meta : {});
    return p;
  }

  function touch(p) { p.meta = Object.assign({}, p.meta, { updatedAt: Util.nowISO() }); return p; }

  function setFamily(profile, id, state, source) {
    if (!STATES.includes(state)) throw new Error('invalid state ' + state);
    const p = Util.deepClone(profile);
    p.families[id] = { state, source: source || 'manual' };
    return touch(p);
  }

  function setSensory(profile, id, patch, source) {
    const p = Util.deepClone(profile);
    const cur = p.sensory[id] || { state: 'neutral', target: DEFAULT_TARGET, tol: DEFAULT_TOL };
    const next = Object.assign({}, cur, patch, { source: source || 'manual' });
    if (!STATES.includes(next.state)) throw new Error('invalid state ' + next.state);
    next.target = Util.clamp(Number(next.target), 0, 10);
    next.tol = Util.clamp(Number(next.tol), 0, 5);
    p.sensory[id] = next;
    return touch(p);
  }

  function toggleSelection(profile, group, value) {
    const p = Util.deepClone(profile);
    const sel = p.selections[group];
    const i = sel.values.indexOf(value);
    if (i >= 0) sel.values.splice(i, 1); else sel.values.push(value);
    sel.source = 'manual';
    return touch(p);
  }

  function setSelectionStrict(profile, group, strict) {
    const p = Util.deepClone(profile);
    p.selections[group].strict = !!strict;
    p.selections[group].source = 'manual';
    return touch(p);
  }

  function clearSelection(profile, group) {
    const p = Util.deepClone(profile);
    p.selections[group] = { values: [], strict: p.selections[group].strict, source: 'manual' };
    return touch(p);
  }

  function setField(profile, field, value, source) {
    const p = Util.deepClone(profile);
    p[field] = Util.deepClone(value);
    p.sources = Object.assign({}, p.sources, { [field]: source || 'manual' });
    return touch(p);
  }

  function toggleListField(profile, field, value) {
    const list = (profile[field] || []).slice();
    const i = list.indexOf(value);
    if (i >= 0) list.splice(i, 1); else list.push(value);
    return setField(profile, field, list, 'manual');
  }

  /** Reset only filter selections (not taste preferences). */
  function resetFilters(profile) {
    const p = Util.deepClone(profile);
    SELECTION_GROUPS.forEach((g) => { p.selections[g] = { values: [], strict: false, source: 'manual' }; });
    p.methodStrict = false;
    return touch(p);
  }

  /** Summary of non-neutral preferences for the dashboard. */
  function summarize(profile) {
    const by = (obj, state) => Object.keys(obj).filter((k) => obj[k].state === state);
    return {
      preferFamilies: by(profile.families, 'prefer'),
      mustFamilies: by(profile.families, 'must'),
      avoidFamilies: by(profile.families, 'avoid'),
      preferSensory: by(profile.sensory, 'prefer'),
      mustSensory: by(profile.sensory, 'must'),
      avoidSensory: by(profile.sensory, 'avoid'),
      activeCount: Object.values(profile.families).filter((f) => f.state !== 'neutral').length
        + Object.values(profile.sensory).filter((s) => s.state !== 'neutral').length,
      manualCount: Object.values(profile.families).filter((f) => f.source === 'manual').length
        + Object.values(profile.sensory).filter((s) => s.source === 'manual').length,
    };
  }

  const API = {
    STATES, SELECTION_GROUPS, CAFFEINE_AIMS, createDefaultProfile, normalizeProfile, setFamily, setSensory,
    toggleSelection, setSelectionStrict, clearSelection, setField, toggleListField, resetFilters, summarize,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.TasteProfile = API; }
})(typeof window !== 'undefined' ? window : globalThis);
