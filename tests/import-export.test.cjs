'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/core/storage.js');
const U = require('../js/core/update-manager.js');
const V = require('../js/core/validation.js');
const TP = require('../js/core/taste-profile.js');
const { knowledge, enums, product } = require('./fixtures.cjs');

const catalog = (version, products) => ({ catalogVersion: version, asOf: '2026-11-27', products });

test('valid catalog import', () => {
  const r = U.prepare(JSON.stringify(catalog('2', [product({ id: 'x' })])), catalog('1', []), enums);
  assert.equal(r.ok, true);
  assert.deepEqual(r.diff.added, ['x']);
  assert.equal(r.versionCheck.newer, true);
});

test('invalid JSON is rejected with a readable error', () => {
  const r = U.prepare('{ not json', catalog('1', []), enums);
  assert.equal(r.ok, false);
  assert.ok(r.errors[0].includes('JSON'));
});

test('duplicate IDs are reported and the duplicate dropped', () => {
  const v = V.validateCatalog(catalog('1', [product({ id: 'd' }), product({ id: 'd' })]), enums);
  assert.equal(v.value.products.length, 1);
  assert.ok(v.errors.some((e) => e.includes('تکراری')));
});

test('invalid ranges, unknown enums and unsafe URLs are sanitised', () => {
  const r = V.validateProduct(product({
    id: 'z',
    sensory: { acidity: { range: [9, 3], evidenceType: 'vendor-claimed' }, body: { range: [-2, 14] }, nonsense: { range: [1, 2] } },
    species: ['arabica', 'martian'],
    sourceRecords: [{ sourceName: 'x', sourceUrl: 'javascript:alert(1)' }],
    dataStatus: 'vendor-basic',
  }), enums);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value.sensory.acidity.range, [3, 9]);
  assert.deepEqual(r.value.sensory.body.range, [0, 10]);
  assert.equal(r.value.sensory.nonsense, undefined);
  assert.deepEqual(r.value.species, ['arabica']);
  assert.equal(r.value.sourceRecords[0].sourceUrl, null);
  assert.ok(r.warnings.length >= 4);
});

test('records without source must be user-entered or reference-only; reference cannot be easy-access', () => {
  assert.equal(V.validateProduct(product({ id: 'n', sourceRecords: [] }), enums).ok, false);
  assert.equal(V.validateProduct(product({ id: 'n', sourceRecords: [], dataStatus: 'user-entered' }), enums).ok, true);
  const ref = V.validateProduct(product({ id: 'r', isReferenceOnly: true, availability: { status: 'easy-access' } }), enums);
  assert.equal(ref.ok, false);
});

test('update merge keeps personal data untouched', () => {
  let state = S.defaultState(knowledge);
  state.favorites = ['a']; state.notes = { a: [{ text: 'خوب' }] };
  state.blends = [{ id: 'b1', name: 'ترکیب من', form: 'roasted', components: [{ refId: 'a', nameSnapshot: 'الف', percent: 100 }] }];
  state.profile = TP.setFamily(state.profile, 'cocoa', 'prefer');
  const personalBefore = JSON.stringify({ f: state.favorites, n: state.notes, b: state.blends, p: state.profile.families });
  const prepared = U.prepare(JSON.stringify(catalog('2', [product({ id: 'b' })])), catalog('1', [product({ id: 'a' })]), enums);
  state = Object.assign({}, state, { previousCatalog: null, catalog: U.merge(catalog('1', [product({ id: 'a' })]), prepared.catalog) });
  assert.equal(JSON.stringify({ f: state.favorites, n: state.notes, b: state.blends, p: state.profile.families }), personalBefore);
  assert.ok(state.catalog.products.find((p) => p.id === 'a').retired);
});

test('backup export and restore round-trip', () => {
  const ad = S.memoryAdapter();
  const st = S.defaultState(knowledge);
  st.favorites = ['x']; st.settings.manifestUrl = 'https://example.com/m.json';
  const backup = JSON.parse(JSON.stringify(S.exportBackup(st)));
  const r = S.restoreBackup(backup, knowledge);
  assert.equal(r.ok, true);
  assert.deepEqual(r.state.favorites, ['x']);
  assert.equal(S.save(ad, r.state).ok, true);
  assert.deepEqual(S.load(ad, knowledge).state.favorites, ['x']);
  assert.equal(S.restoreBackup({ type: 'other' }, knowledge).ok, false);
});

test('schema migration from v0 keeps unknown fields', () => {
  const m = S.migrate({ favorites: { a: true, b: false }, blends: [{ name: 'old' }], futureField: 42 }, knowledge);
  assert.equal(m.state.schemaVersion, 1);
  assert.deepEqual(m.state.favorites, ['a']);
  assert.ok(m.state.blends[0].id);
  assert.equal(m.state.futureField, 42);
});

test('corrupt local storage is preserved aside and the app recovers', () => {
  const ad = S.memoryAdapter();
  ad.setItem(S.STORAGE_KEY, '{broken');
  const r = S.load(ad, knowledge);
  assert.ok(r.error);
  assert.ok(r.corruptKey && ad.getItem(r.corruptKey) === '{broken');
  assert.ok(r.state.profile);
});

test('cancelled or failed update leaves the existing catalog intact', () => {
  const current = catalog('1', [product({ id: 'a' })]);
  const snapshot = JSON.stringify(current);
  const prepared = U.prepare(JSON.stringify(catalog('2', [product({ id: 'b' })])), current, enums);
  assert.equal(prepared.ok, true); // user cancels: nothing applied
  assert.equal(JSON.stringify(current), snapshot);
  const failed = U.prepare('{"products": "nope"}', current, enums);
  assert.equal(failed.ok, false);
  assert.equal(JSON.stringify(current), snapshot);
});

test('version rollback is detected', () => {
  const r = U.prepare(JSON.stringify(catalog('2026.01.01-1', [product({ id: 'a' })])), catalog('2026.11.27-1', []), enums);
  assert.equal(r.versionCheck.rollback, true);
});

test('manifest validation only accepts http(s) catalog URLs', () => {
  assert.equal(U.validateManifest({ catalogVersion: '2', catalogUrl: 'file:///c:/x.json' }).ok, false);
  assert.equal(U.validateManifest({ catalogVersion: '2', catalogUrl: 'https://example.com/c.json' }).ok, true);
});

test('fetchText reports network / CORS failure gracefully', async () => {
  const r = await U.fetchText('https://example.com/m.json', async () => { throw new TypeError('Failed to fetch'); });
  assert.equal(r.ok, false);
  assert.equal(r.kind, 'network');
});
