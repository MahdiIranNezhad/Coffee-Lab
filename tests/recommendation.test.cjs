'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/core/recommendation-engine.js');
const TP = require('../js/core/taste-profile.js');
const Q = require('../js/core/quiz-engine.js');
const E = require('../js/core/estimator.js');
const { knowledge, product, vendor } = require('./fixtures.cjs');

const items = () => [
  product({ id: 'bright', flavorFamilies: ['citrus', 'floral'], roast: { typicalLevels: ['light'] }, sensory: { acidity: vendor(7, 9), body: vendor(2, 4) } }),
  product({ id: 'choc', flavorFamilies: ['cocoa', 'nutty'], origin: { country: 'Brazil' }, roast: { typicalLevels: ['medium-dark'] }, sensory: { acidity: vendor(2, 4), body: vendor(7, 9) } }),
  product({ id: 'blank', flavorFamilies: [], flavorFamiliesCompleteness: 'unknown', roast: { typicalLevels: [] }, sensory: {} }),
];

test('ranking is deterministic for the same input', () => {
  const p = TP.createDefaultProfile(knowledge);
  p.families.cocoa = { state: 'prefer', source: 'manual' };
  const a = R.rank(items(), p, knowledge).results.map((r) => r.id + ':' + r.compatibility + ':' + r.confidence);
  const b = R.rank(items(), p, knowledge).results.map((r) => r.id + ':' + r.compatibility + ':' + r.confidence);
  assert.deepEqual(a, b);
});

test('compatibility and confidence are separate values', () => {
  const p = TP.createDefaultProfile(knowledge);
  p.sensory.acidity = { state: 'prefer', target: 8, tol: 1, source: 'manual' };
  const res = R.rank(items(), p, knowledge).results;
  const bright = res.find((r) => r.id === 'bright');
  const blank = res.find((r) => r.id === 'blank');
  assert.ok(typeof bright.compatibility === 'number' && typeof bright.confidence === 'number');
  assert.ok(bright.confidence > blank.confidence, 'record with evidence has higher confidence');
});

test('changing one preference changes ranking in the expected direction', () => {
  let p = TP.createDefaultProfile(knowledge);
  p = TP.setSensory(p, 'acidity', { state: 'prefer', target: 8, tol: 1 });
  let ids = R.rank(items(), p, knowledge).results.map((r) => r.id);
  assert.ok(ids.indexOf('bright') < ids.indexOf('choc'));
  p = TP.setSensory(p, 'acidity', { state: 'prefer', target: 2, tol: 1 });
  ids = R.rank(items(), p, knowledge).results.map((r) => r.id);
  assert.ok(ids.indexOf('choc') < ids.indexOf('bright'));
});

test('missing evidence does not receive a fabricated sensory score', () => {
  const p = TP.createDefaultProfile(knowledge);
  p.sensory.body = { state: 'prefer', target: 8, tol: 1, source: 'manual' };
  const blank = R.scoreProduct(items()[2], p, knowledge);
  assert.equal(blank.components.sensory.score, null);
  assert.ok(blank.missing.some((m) => m.dim === 'sensory' && m.id === 'body'));
});

test('results explain positive, negative and unknown factors', () => {
  const p = TP.createDefaultProfile(knowledge);
  p.families.cocoa = { state: 'prefer', source: 'manual' };
  p.sensory.acidity = { state: 'prefer', target: 8, tol: 1, source: 'manual' };
  p.sensory.clarity = { state: 'prefer', target: 8, tol: 1, source: 'manual' };
  const choc = R.scoreProduct(items()[1], p, knowledge);
  assert.ok(choc.why.some((w) => w.dim === 'family' && w.id === 'cocoa'));
  assert.ok(choc.concerns.some((c) => c.dim === 'sensory' && c.id === 'acidity'));
  assert.ok(choc.missing.some((m) => m.dim === 'sensory' && m.id === 'clarity'));
});

test('hard conflicts are reported separately, not silently hidden', () => {
  const p = TP.createDefaultProfile(knowledge);
  p.families.citrus = { state: 'avoid', source: 'manual' };
  const out = R.rank(items(), p, knowledge);
  assert.ok(out.conflicts.some((r) => r.id === 'bright'));
  assert.ok(!out.results.some((r) => r.id === 'bright'));
});

test('estimator: only fills missing values, labels them, and skips green / unknown roast', () => {
  const p = E.applyEstimates(product({ roast: { typicalLevels: ['dark'] }, sensory: { acidity: vendor(5, 6) } }));
  assert.deepEqual(p.sensory.acidity.range, [5, 6]);
  assert.equal(p.sensory.body.evidenceType, 'model-estimate');
  assert.ok(p.sensory.body.confidence <= 0.3);
  const unknownRoast = E.applyEstimates(product({ roast: { typicalLevels: [] } }));
  assert.equal(unknownRoast.sensory.body, undefined);
  const green = E.applyEstimates(product({ forms: ['green'] }));
  assert.deepEqual(green.sensory, {});
});

test('quiz: quick = 10 and advanced = 22 questions; manual choices are not overwritten', () => {
  assert.equal(Q.questionsFor(knowledge, 'quick').length, 10);
  assert.equal(Q.questionsFor(knowledge, 'advanced').length, 22);
  let p = TP.createDefaultProfile(knowledge);
  p = TP.setFamily(p, 'cocoa', 'avoid', 'manual');
  const qs = Q.questionsFor(knowledge, 'quick');
  const res = Q.finishRun(p, 'quick', qs, { 'q-choc-citrus': 'choc', 'q-body': 'skip' });
  assert.equal(res.profile.families.cocoa.state, 'avoid');
  assert.ok(res.skippedManual.some((s) => s.id === 'cocoa'));
  assert.equal(res.profile.sensory.acidity.source, 'quiz');
  assert.equal(res.completeness.answered, 1);
  const forced = Q.finishRun(p, 'quick', qs, { 'q-choc-citrus': 'choc' }, { overrideManual: true });
  assert.equal(forced.profile.families.cocoa.state, 'prefer');
});

test('sorting: by attribute, name, roast; unknown values last; relevance keeps engine order', () => {
  const p = TP.createDefaultProfile(knowledge);
  const its = items();
  const byId = Object.fromEntries(its.map((x) => [x.id, x]));
  const ranked = R.rank(its, p, knowledge).results;
  assert.deepEqual(R.sortResults(ranked, byId, 'relevance', 'desc').map((r) => r.id), ranked.map((r) => r.id));
  const acDesc = R.sortResults(ranked, byId, 'acidity', 'desc').map((r) => r.id);
  assert.deepEqual(acDesc, ['bright', 'choc', 'blank']);
  const acAsc = R.sortResults(ranked, byId, 'acidity', 'asc').map((r) => r.id);
  assert.deepEqual(acAsc, ['choc', 'bright', 'blank'], 'unknown stays last in both directions');
  assert.deepEqual(R.sortResults(ranked, byId, 'roast', 'asc').map((r) => r.id), ['bright', 'choc', 'blank']);
  const named = R.sortResults(ranked, byId, 'name', 'asc').map((r) => r.id);
  assert.equal(named.length, 3);
  assert.deepEqual(R.sortResults(ranked, byId, 'confidence', 'desc').map((r) => r.id)[2], 'blank');
});
