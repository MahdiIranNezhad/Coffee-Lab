'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/core/blend-suggest.js');
const TP = require('../js/core/taste-profile.js');
const { knowledge, product, vendor } = require('./fixtures.cjs');

const pool = () => [
  product({ id: 'bright', categoryGroup: 'single-origin-arabica', flavorFamilies: ['citrus', 'floral'], sensory: { acidity: vendor(8, 9), body: vendor(2, 3), sweetness: vendor(6, 7) }, availability: { status: 'easy-access' } }),
  product({ id: 'heavy', species: ['robusta'], categoryGroup: 'single-origin-robusta', origin: { country: 'India' }, flavorFamilies: ['cocoa', 'nutty'], sensory: { acidity: vendor(1, 2), body: vendor(8, 9), bitterness: vendor(7, 8), sweetness: vendor(3, 4) }, availability: { status: 'easy-access' } }),
  product({ id: 'choc', origin: { country: 'Brazil' }, flavorFamilies: ['cocoa', 'nutty', 'sweet-caramel'], sensory: { acidity: vendor(2, 4), body: vendor(6, 7), sweetness: vendor(6, 8), bitterness: vendor(4, 5) }, availability: { status: 'easy-access' } }),
  product({ id: 'blank', origin: { country: 'Peru' }, flavorFamilies: [], sensory: {}, availability: { status: 'easy-access' } }),
  product({ id: 'house-blend', recordType: 'blend', sensory: { acidity: vendor(3, 4), body: vendor(7, 8) } }),
  product({ id: 'green', forms: ['green'], roast: { typicalLevels: [] }, sensory: { acidity: vendor(3, 4) } }),
];

test('suggestions are deterministic, sum to 100% and never use blends, green or unknown-only records', () => {
  const p = TP.createDefaultProfile(knowledge);
  const a = S.suggest(pool(), p, knowledge, { goalId: 'classic-chocolate' });
  const b = S.suggest(pool(), p, knowledge, { goalId: 'classic-chocolate' });
  assert.equal(a.ok, true);
  assert.deepEqual(a.suggestions.map((s) => s.key + s.score), b.suggestions.map((s) => s.key + s.score));
  a.suggestions.forEach((s) => {
    assert.equal(s.components.reduce((x, c) => x + c.percent, 0), 100);
    s.components.forEach((c) => assert.ok(!['house-blend', 'green'].includes(c.refId), c.refId));
  });
});

test('goal direction: chocolate goal prefers the chocolate record, fruity goal prefers the bright one', () => {
  const p = TP.createDefaultProfile(knowledge);
  const choc = S.suggest(pool(), p, knowledge, { goalId: 'classic-chocolate', size: 2 }).suggestions[0];
  assert.ok(choc.components.some((c) => c.refId === 'choc'));
  const fruity = S.suggest(pool(), p, knowledge, { goalId: 'bright-fruity', size: 2 }).suggestions[0];
  assert.ok(fruity.components.some((c) => c.refId === 'bright'));
  assert.ok(!fruity.components.some((c) => c.refId === 'heavy'), 'robusta excluded by 0% robusta target');
});

test('unknown data is not rewarded: a record without sensory data scores below a matching one', () => {
  const goal = S.goalById('classic-chocolate', TP.createDefaultProfile(knowledge), knowledge);
  const byId = Object.fromEntries(pool().map((p) => [p.id, p]));
  const known = S.scoreBlend({ components: [{ refId: 'choc', percent: 100 }] }, byId, goal).score;
  const unknown = S.scoreBlend({ components: [{ refId: 'blank', percent: 100 }] }, byId, goal).score;
  assert.ok(unknown < known, `${unknown} < ${known}`);
});

test('includeId forces a component; empty profile gives a clear reason', () => {
  const p = TP.createDefaultProfile(knowledge);
  const r = S.suggest(pool(), p, knowledge, { goalId: 'balanced', includeId: 'bright' });
  assert.ok(r.suggestions.length > 0);
  r.suggestions.forEach((s) => assert.ok(s.components.some((c) => c.refId === 'bright')));
  const empty = S.suggest(pool(), p, knowledge, { goalId: 'profile' });
  assert.equal(empty.ok, false);
  assert.equal(empty.reason, 'empty-profile');
});

test('profile goal respects hard "avoid" conflicts and uses preferences', () => {
  let p = TP.createDefaultProfile(knowledge);
  p = TP.setFamily(p, 'citrus', 'avoid');
  p = TP.setSensory(p, 'body', { state: 'prefer', target: 8, tol: 1 });
  const r = S.suggest(pool(), p, knowledge, { goalId: 'profile' });
  assert.equal(r.ok, true);
  r.suggestions.forEach((s) => assert.ok(!s.components.some((c) => c.refId === 'bright'), 'citrus record excluded'));
});

test('every preset goal is valid data', () => {
  assert.ok(knowledge.blendGoals.length >= 5);
  knowledge.blendGoals.forEach((g) => {
    assert.ok(g.id && g.fa && g.description, g.id);
    Object.keys(g.sensory).forEach((a) => assert.ok(knowledge.enums.sensory.includes(a), g.id + ' ' + a));
    g.families.forEach((f) => assert.ok(knowledge.enums.flavorFamily.includes(f), g.id + ' ' + f));
  });
});
