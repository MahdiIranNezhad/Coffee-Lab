'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/core/compatibility-engine.js');
const TP = require('../js/core/taste-profile.js');
const { knowledge, product, vendor, estimate } = require('./fixtures.cjs');

const base = () => TP.createDefaultProfile(knowledge);
const pref = (state, target, tol) => ({ state, target, tol });

test('1. exact interval overlap is a match', () => {
  const r = C.evaluateSensory(vendor(5, 7), pref('must', 6, 1));
  assert.equal(r.status, 'match');
  assert.equal(r.score, 1);
});

test('2. partial overlap and touching boundaries are compatible', () => {
  const partial = C.evaluateSensory(vendor(6, 9), pref('prefer', 4, 2)); // user [2,6], prod [6,9] touch at 6
  assert.ok(['match', 'partial'].includes(partial.status));
  assert.ok(partial.score >= 0.6);
  const p2 = C.evaluateSensory(vendor(5, 9), pref('must', 4, 2)); // overlap [5,6]
  assert.notEqual(p2.status, 'conflict');
  assert.equal(C.overlap([0, 3], [3, 5]), 0);
  assert.ok(C.intersects([0, 3], [3, 5]));
});

test('3. non-overlapping intervals: must = conflict, prefer = reduced score', () => {
  const must = C.evaluateSensory(vendor(8, 9), pref('must', 3, 1));
  assert.equal(must.status, 'conflict');
  const prefer = C.evaluateSensory(vendor(8, 9), pref('prefer', 3, 1));
  assert.equal(prefer.status, 'mismatch');
  assert.ok(prefer.score < 0.6 && prefer.score >= 0);
});

test('4. unknown sensory data is unknown — never a mismatch and never zero', () => {
  for (const state of ['prefer', 'must', 'avoid']) {
    const r = C.evaluateSensory(undefined, pref(state, 5, 2));
    assert.equal(r.status, 'unknown');
    assert.equal(r.score, null);
  }
});

test('5. neutral/prefer/must/avoid behaviour', () => {
  assert.equal(C.evaluateSensory(vendor(8, 9), pref('neutral', 2, 1)).status, 'neutral');
  // avoid strong acidity: band [7,10]
  assert.equal(C.evaluateSensory(vendor(8, 9), pref('avoid', 9, 2)).status, 'conflict');
  assert.equal(C.evaluateSensory(vendor(2, 4), pref('avoid', 9, 2)).status, 'match');
  const partial = C.evaluateSensory(vendor(5, 8), pref('avoid', 9, 2)); // 1/3 inside avoid band
  assert.equal(partial.status, 'partial');
  // model estimates never create a HARD conflict
  assert.equal(C.evaluateSensory(estimate(8, 9), pref('must', 3, 1)).status, 'soft-conflict');
  assert.equal(C.evaluateSensory(estimate(8, 9), pref('avoid', 9, 2)).status, 'soft-conflict');
});

test('6. flavor family present / absent-with-complete-profile / unknown', () => {
  const partial = product({ flavorFamilies: ['cocoa'], flavorFamiliesCompleteness: 'partial' });
  const complete = product({ flavorFamilies: ['cocoa'], flavorFamiliesCompleteness: 'complete' });
  const unknown = product({ flavorFamilies: [], flavorFamiliesCompleteness: 'unknown' });
  assert.equal(C.evaluateFamily(partial, 'cocoa', 'must').status, 'match');
  assert.equal(C.evaluateFamily(complete, 'citrus', 'must').status, 'conflict');
  assert.equal(C.evaluateFamily(partial, 'citrus', 'must').status, 'unknown');
  assert.equal(C.evaluateFamily(unknown, 'citrus', 'must').status, 'unknown');
  assert.equal(C.evaluateFamily(partial, 'cocoa', 'avoid').status, 'conflict');
  assert.equal(C.evaluateFamily(complete, 'citrus', 'avoid').status, 'match');
  assert.equal(C.evaluateFamily(partial, 'citrus', 'avoid').status, 'unknown');
});

test('7. product form mismatch is a hard conflict', () => {
  const p = base(); p.form = 'green';
  const r = C.evaluateHard(product(), p);
  assert.equal(r.status, 'conflict');
  assert.equal(r.conflicts[0].dim, 'form');
  const g = C.evaluateHard(product({ forms: ['green'], roast: { level: null, typicalLevels: [] } }), p);
  assert.equal(g.status, 'compatible');
});

test('8. green-bean mode ignores roast-level filter', () => {
  const p = base(); p.form = 'green';
  p.selections.roast = { values: ['dark'], strict: true, source: 'manual' };
  const g = product({ forms: ['green'], roast: { level: null, typicalLevels: [] } });
  assert.equal(C.evaluateHard(g, p).status, 'compatible');
  const states = C.optionStates([g], p, 'roast', ['light', 'dark']);
  assert.equal(states.light.baseState, 'not-applicable');
});

test('9. filter options disable and re-enable', () => {
  const items = [
    product({ id: 'a', origin: { country: 'Ethiopia' }, roast: { typicalLevels: ['light'] } }),
    product({ id: 'b', origin: { country: 'Brazil' }, roast: { typicalLevels: ['dark'] } }),
  ];
  let p = base();
  p.selections.roast = { values: ['dark'], strict: true, source: 'manual' };
  let s = C.optionStates(items, p, 'origin', ['Ethiopia', 'Brazil', 'Kenya']);
  assert.equal(s.Ethiopia.state, 'disabled');
  assert.ok(s.Ethiopia.reason && s.Ethiopia.reason.code === 'blocked');
  assert.equal(s.Brazil.state, 'available');
  assert.equal(s.Kenya.state, 'disabled');
  assert.equal(typeof s.Kenya.reason, 'string');
  p = TP.clearSelection(p, 'roast');
  s = C.optionStates(items, p, 'origin', ['Ethiopia', 'Brazil']);
  assert.equal(s.Ethiopia.state, 'available');
});

test('9b. an option backed only by unknown data stays enabled as unknown-only', () => {
  const items = [product({ id: 'a', origin: { country: 'Ethiopia' }, roast: { typicalLevels: [] } })];
  const p = base();
  p.selections.roast = { values: ['dark'], strict: true, source: 'manual' };
  const s = C.optionStates(items, p, 'origin', ['Ethiopia']);
  assert.equal(s.Ethiopia.state, 'unknown-only');
});

test('10. selected values are preserved (never cleared) when they conflict', () => {
  const items = [product({ id: 'a', origin: { country: 'Brazil' }, roast: { typicalLevels: ['dark'] } })];
  const p = base();
  p.selections.origin = { values: ['Ethiopia'], strict: true, source: 'manual' };
  p.selections.roast = { values: ['dark'], strict: true, source: 'manual' };
  const before = JSON.stringify(p.selections);
  const s = C.optionStates(items, p, 'origin', ['Ethiopia', 'Brazil']);
  assert.equal(s.Ethiopia.state, 'selected-conflict');
  assert.equal(JSON.stringify(p.selections), before);
  const b = C.blockers(items, p);
  assert.equal(b.remaining, 0);
  assert.ok(b.items.find((i) => i.id === 'origin').gain >= 1);
});

test('11. explainability: conflicts and unresolved carry reasons', () => {
  const p = base();
  p.families.cocoa = { state: 'must', source: 'manual' };
  p.sensory.acidity = { state: 'must', target: 2, tol: 1, source: 'manual' };
  const r = C.evaluateHard(product({ sensory: { acidity: vendor(7, 9) } }), p);
  assert.equal(r.status, 'conflict');
  r.conflicts.concat(r.unresolved).forEach((x) => assert.ok(typeof x.reason === 'string' && x.reason.length > 3));
});

test('12. unknown product data → unresolved, not conflict', () => {
  const p = base();
  p.sensory.body = { state: 'must', target: 8, tol: 1, source: 'manual' };
  p.selections.process = { values: ['natural'], strict: true, source: 'manual' };
  const r = C.evaluateHard(product({ process: { id: null }, sensory: {} }), p);
  assert.equal(r.status, 'unresolved');
  assert.equal(r.conflicts.length, 0);
  assert.equal(r.unresolved.length, 2);
});

test('brand-lead records are excluded unless explicitly included', () => {
  const p = base();
  assert.equal(C.isEligible(product({ recordType: 'brand-lead' }), p), false);
  p.includeLeads = true;
  assert.equal(C.isEligible(product({ recordType: 'brand-lead' }), p), true);
});
