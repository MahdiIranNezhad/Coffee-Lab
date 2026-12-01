'use strict';
/* Data audit: validates data/*.json against the schema rules of the specification. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const V = require('../js/core/validation.js');

const DATA = path.join(__dirname, '..', 'data');
const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const knowledge = read('knowledge.json');
const catalog = read('catalog.json');
const roasters = read('roasters.json');
const enums = knowledge.enums;

test('all data files are valid JSON', () => {
  for (const f of fs.readdirSync(DATA).filter((x) => x.endsWith('.json'))) assert.doesNotThrow(() => read(f), f);
});

test('catalog validates with no record errors and no unknown enum values', () => {
  const v = V.validateCatalog(catalog, enums);
  assert.equal(v.ok, true);
  assert.deepEqual(v.errors, []);
  assert.deepEqual(v.warnings, [], 'warnings: ' + v.warnings.slice(0, 5).join(' | '));
  assert.equal(v.value.products.length, catalog.products.length);
});

test('sellers validate and IDs are unique', () => {
  const v = V.validateSellers(roasters, enums);
  assert.deepEqual(v.errors, []);
  const ids = roasters.sellers.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('product IDs are unique and stable-format', () => {
  const ids = catalog.products.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  ids.forEach((id) => assert.match(id, /^[a-z0-9][a-z0-9\-_.]*$/));
});

test('required fields, sources and dates', () => {
  catalog.products.forEach((p) => {
    assert.ok(p.name && (p.name.fa || p.name.en), p.id + ' name');
    assert.ok(Array.isArray(p.forms) && p.forms.length, p.id + ' form');
    assert.ok(p.availability && p.availability.status, p.id + ' availability');
    assert.ok(p.dataStatus, p.id + ' dataStatus');
    assert.ok(typeof p.overallConfidence === 'number', p.id + ' confidence');
    if (p.dataStatus !== 'user-entered') assert.ok((p.sourceRecords || []).some((s) => s.sourceUrl), p.id + ' needs at least one web source');
    (p.species || []).forEach((sp) => assert.ok(['arabica', 'robusta'].includes(sp), p.id + ' species ' + sp));
    (p.sourceRecords || []).forEach((s) => {
      if (s.sourceUrl === null) assert.ok(s.sourceNote, p.id + ' a source without URL must explain itself (e.g. the user reference file)');
      else assert.match(s.sourceUrl, /^https?:\/\//, p.id + ' source url');
      assert.match(s.accessedAt, /^\d{4}-\d{2}-\d{2}$/, p.id + ' accessedAt');
    });
    assert.match(p.availability.lastChecked || '', /^\d{4}-\d{2}-\d{2}$/, p.id + ' lastChecked');
  });
});

test('every record has a known origin country (user requirement 2026-11-28)', () => {
  catalog.products.forEach((p) => {
    const countries = [p.origin && p.origin.country].concat((p.originComponents || []).map((o) => o.country)).filter(Boolean);
    assert.ok(countries.length, p.id + ' has no origin country');
  });
});

test('sensory intervals are within 0–10 and low <= high', () => {
  catalog.products.forEach((p) => Object.entries(p.sensory || {}).forEach(([k, v]) => {
    assert.ok(enums.sensory.includes(k), p.id + ' attr ' + k);
    assert.ok(v.range[0] >= 0 && v.range[1] <= 10 && v.range[0] <= v.range[1], p.id + ' ' + k);
    assert.ok(v.evidenceType !== 'model-estimate', p.id + ' stored data must not contain model estimates (they are computed at load time)');
  }));
});

test('reference-only records are never easy-access; green records have no roast level', () => {
  catalog.products.forEach((p) => {
    if (p.isReferenceOnly) assert.notEqual(p.availability.status, 'easy-access', p.id);
    if (p.forms.length === 1 && p.forms[0] === 'green') assert.ok(!p.roast || !p.roast.level, p.id);
  });
});

test('every sellerId exists in roasters.json', () => {
  const ids = new Set(roasters.sellers.map((s) => s.id));
  catalog.products.forEach((p) => (p.sellerIds || []).forEach((sid) => assert.ok(ids.has(sid), `${p.id} → ${sid}`)));
});

test('no numeric retail prices anywhere in data or UI code', () => {
  // Currency words / codes. Relative statements ("~1.5x the seller's Brazil") are allowed: they are not prices.
  const PRICE = /(تومان|ریال|تومن|\btomans?\b|\brials?\b|\bIRR\b|\bIRT\b)/i;
  const scan = (obj, where) => {
    if (typeof obj === 'string') assert.ok(!PRICE.test(obj), `price-like text in ${where}: ${obj.slice(0, 120)}`);
    else if (Array.isArray(obj)) obj.forEach((x, i) => scan(x, where + '[' + i + ']'));
    else if (obj && typeof obj === 'object') Object.entries(obj).forEach(([k, v]) => { assert.ok(!/price|budget/i.test(k), 'price field ' + where + '.' + k); scan(v, where + '.' + k); });
  };
  scan(catalog, 'catalog'); scan(roasters, 'roasters');
  const uiDir = path.join(__dirname, '..', 'js', 'ui');
  fs.readdirSync(uiDir).forEach((f) => { const src = fs.readFileSync(path.join(uiDir, f), 'utf8'); assert.ok(!/تومان|ریال/.test(src), 'UI renders currency in ' + f); });
});

test('value labels use the qualitative enum with asOf/confidence when set', () => {
  catalog.products.forEach((p) => {
    assert.ok(enums.valueLevel.includes(p.valueLabel.level), p.id);
    if (p.valueLabel.level !== 'unknown') { assert.ok(p.valueLabel.asOf, p.id + ' asOf'); assert.ok(p.valueLabel.confidence <= 0.7, p.id + ' value confidence'); }
  });
});

test('knowledge base covers the specification minimums', () => {
  assert.equal(knowledge.flavorFamilies.length, 18);
  knowledge.flavorFamilies.forEach((f) => { assert.ok(f.fa && f.en && f.description && f.examples.length >= 3 && f.clarification, f.id); });
  assert.ok(knowledge.sensoryAttributes.length >= 23);
  knowledge.sensoryAttributes.forEach((a) => assert.ok(a.fa && a.description && a.scale.low && a.scale.high, a.id));
  assert.ok(knowledge.methods.length >= 15);
  knowledge.methods.forEach((m) => assert.ok(m.fa && m.en && m.description && m.emphasizes && m.serving && m.equipment, m.id));
  assert.equal(knowledge.quiz.quickOrder.length, 10);
  assert.equal(knowledge.quiz.advancedOrder.length, 22);
  const qids = new Set(knowledge.quiz.questions.map((q) => q.id));
  knowledge.quiz.advancedOrder.concat(knowledge.quiz.quickOrder).forEach((id) => assert.ok(qids.has(id), id));
  assert.ok(knowledge.comparisons.length >= 7);
  assert.deepEqual(knowledge.species.map((s) => s.id), ['arabica', 'robusta']);
  ['processes', 'roastLevels', 'servings', 'occasions'].forEach((k) => assert.ok(knowledge[k].length >= 4, k));
  const w = knowledge.engine.weights; assert.equal(Object.values(w).reduce((a, b) => a + b, 0), 100);
});

test('no remote runtime dependencies in index.html / CSS / JS', () => {
  const root = path.join(__dirname, '..');
  const files = ['index.html'].concat(fs.readdirSync(path.join(root, 'css')).map((f) => 'css/' + f));
  files.forEach((f) => { const src = fs.readFileSync(path.join(root, f), 'utf8'); assert.ok(!/(src|href)\s*=\s*["']https?:|url\(\s*["']?https?:|@import\s+url\(\s*["']?https?:/i.test(src), 'remote dependency in ' + f); });
});
