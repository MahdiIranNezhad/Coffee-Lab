'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../js/core/blend-engine.js');
const U = require('../js/core/update-manager.js');
const { product, vendor, estimate } = require('./fixtures.cjs');

const a = product({ id: 'a', name: { fa: 'الف' }, sensory: { acidity: vendor(6, 8), body: vendor(2, 4) }, valueLabel: { level: 'expensive' } });
const b = product({ id: 'b', name: { fa: 'ب' }, sensory: { acidity: vendor(2, 4) }, valueLabel: { level: 'economical' } });
const g = product({ id: 'g', name: { fa: 'سبز' }, forms: ['green'] });
const byId = { a, b, g };

function blendAB(pa, pb) {
  let x = B.createBlend('roasted');
  x = B.addComponent(x, a, pa); x = B.addComponent(x, b, pb);
  x.name = 'تست';
  return x;
}

test('percentage sum validation', () => {
  assert.equal(B.validate(blendAB(60, 40), byId).ok, true);
  const bad = B.validate(blendAB(60, 30), byId);
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((e) => e.includes('مجموع')));
  assert.equal(B.validate(blendAB(80, 40), byId).ok, false);
});

test('normalize to 100% keeps proportions and sums exactly to 100', () => {
  const n = B.normalize(blendAB(1, 2));
  assert.equal(B.total(n.components), 100);
  assert.ok(Math.abs(n.components[0].percent - 33.3) < 0.11);
  const zero = B.normalize(blendAB(0, 0));
  assert.deepEqual(zero.components.map((c) => c.percent), [50, 50]);
  const three = B.createBlend('roasted');
  const t = B.normalize({ ...three, components: [{ refId: 'x', percent: 1 }, { refId: 'y', percent: 1 }, { refId: 'z', percent: 1 }] });
  assert.equal(Math.round(B.total(t.components) * 10), 1000);
});

test('add / remove / reorder components; duplicates rejected', () => {
  let x = blendAB(50, 50);
  assert.throws(() => B.addComponent(x, a));
  x = B.moveComponent(x, 1, -1);
  assert.equal(x.components[0].refId, 'b');
  x = B.removeComponent(x, 0);
  assert.deepEqual(x.components.map((c) => c.refId), ['a']);
});

test('mixed green/roasted components are rejected', () => {
  const x = blendAB(50, 50);
  assert.equal(B.canAdd(x, g).ok, false);
  assert.throws(() => B.addComponent(x, g));
  const forced = { ...x, components: x.components.concat([{ refId: 'g', nameSnapshot: 'سبز', percent: 0 }]) };
  assert.equal(B.validate(forced, byId).ok, false);
});

test('weighted interval estimate and coverage (missing ≠ zero)', () => {
  const pr = B.predict(blendAB(50, 50), byId, ['acidity', 'body', 'clarity']);
  assert.deepEqual(pr.attributes.acidity.range, [4, 6]);
  assert.equal(pr.attributes.acidity.coverage, 100);
  // body known only for "a": estimate uses a's range alone, coverage 50%
  assert.deepEqual(pr.attributes.body.range, [2, 4]);
  assert.equal(pr.attributes.body.coverage, 50);
  assert.equal(pr.attributes.body.partial, true);
  assert.equal(pr.attributes.clarity.range, null);
  assert.equal(pr.attributes.clarity.coverage, 0);
});

test('confidence drops with incomplete coverage and model estimates', () => {
  const full = B.predict(blendAB(50, 50), byId, ['acidity']).attributes.acidity.confidence;
  const half = B.predict(blendAB(50, 50), byId, ['body']).attributes.body.confidence;
  assert.ok(half < full);
  const est = { ...a, sensory: { acidity: estimate(6, 8) } };
  const lowConf = B.predict(blendAB(50, 50), { a: est, b }, ['acidity']).attributes.acidity;
  assert.ok(lowConf.confidence < full);
  assert.equal(lowConf.estimatedShare, 50);
});

test('value indicator is qualitative and unknown without enough labels', () => {
  assert.equal(B.predict(blendAB(50, 50), byId).value.level, 'mid-range');
  const c = product({ id: 'c', name: { fa: 'ج' } });
  let x = B.createBlend('roasted'); x = B.addComponent(x, a, 40); x = B.addComponent(x, c, 60);
  assert.equal(B.valueIndicator(x, { a, c }).level, 'unknown');
});

test('batch grams add up exactly to the target', () => {
  const x = B.normalize(blendAB(1, 2));
  for (const batch of [100, 250, 500, 1000, 333]) {
    const grams = B.toGrams(x.components, batch);
    assert.equal(grams.reduce((s, v) => s + v, 0), batch);
  }
  const three = [{ percent: 33.4 }, { percent: 33.3 }, { percent: 33.3 }];
  assert.deepEqual(B.toGrams(three, 100), [34, 33, 33]);
});

test('saved blend survives a catalog update that removes a referenced record', () => {
  const blend = blendAB(50, 50);
  const current = { catalogVersion: '1', products: [a, b] };
  const incoming = { catalogVersion: '2', products: [a] };
  const merged = U.merge(current, incoming);
  const mergedById = Object.fromEntries(merged.products.map((p) => [p.id, p]));
  assert.ok(mergedById.b && mergedById.b.retired, 'missing record is retired, not deleted');
  const destructive = U.merge(current, incoming, { removeMissing: true });
  const dById = Object.fromEntries(destructive.products.map((p) => [p.id, p]));
  const resolved = B.resolveReferences(blend, dById);
  assert.equal(resolved[1].missing, true);
  assert.equal(resolved[1].nameSnapshot, 'ب');
  assert.equal(blend.components.length, 2);
});
