'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/core/shopping.js');
const V = require('../js/core/validation.js');
const { knowledge, enums, product, vendor } = require('./fixtures.cjs');

const santos = product({
  id: 'brazil-santos', name: { fa: 'برزیل سانتوس', en: 'Brazil Santos' }, origin: { country: 'Brazil', region: 'Minas Gerais', altitudeMeters: '800–1200' },
  aliases: ['سانتوس', 'Santos NY2 17/18'], searchTerm: 'دانه قهوه برزیل سانتوس', buyingTips: 'گرید اسکرین را بپرسید.', restDays: [7, 12],
  roast: { level: null, typicalLevels: ['medium', 'medium-dark', 'light'] }, recommendedMethods: ['espresso-semi', 'moka'], servingFit: ['dairy-milk'],
  sensory: { acidity: vendor(2, 4), body: vendor(6, 8) }, caffeine: { relative: 'medium', evidenceType: 'general-reference' },
});

test('Google search URL is https, encoded, and includes the optional city', () => {
  const u = S.searchUrl(santos, 'اصفهان');
  assert.ok(u.startsWith('https://www.google.com/search?q='));
  const q = decodeURIComponent(u.split('q=')[1]);
  assert.equal(q, 'خرید دانه قهوه برزیل سانتوس اصفهان');
  assert.equal(S.searchQuery(santos, ''), 'خرید دانه قهوه برزیل سانتوس');
  const noTerm = product({ name: { fa: 'کنیا AA' } });
  assert.equal(S.searchQuery(noTerm), 'خرید دانه قهوه کنیا AA');
  assert.ok(!decodeURIComponent(S.aliasUrl('a&b=c', 'x')).includes('undefined'));
  assert.ok(S.aliasUrl('a&b=c').includes('a%26b%3Dc'));
});

test('buying sheet: roast advice follows the user brewing method', () => {
  const esp = S.buildSheet(santos, knowledge, { method: 'espresso-semi' });
  assert.deepEqual(esp.roast.levels, ['متوسط', 'متوسط‌تیره']);
  const v60 = S.buildSheet(santos, knowledge, { method: 'v60' });
  assert.deepEqual(v60.roast.levels, ['روشن', 'متوسط']);
  assert.equal(esp.milk, true);
  assert.deepEqual(esp.restDays, [7, 12]);
  assert.equal(esp.taste.find((t) => t.id === 'acidity').level, 'کم');
  assert.equal(esp.taste.find((t) => t.id === 'body').level, 'زیاد');
});

test('buying sheet never invents missing information', () => {
  const bare = S.buildSheet(product({ id: 'x', name: { fa: 'ناشناس' }, origin: {}, roast: { typicalLevels: [] }, flavorFamilies: [], sensoryNotes: [], species: [] }), knowledge, { method: 'v60' });
  assert.equal(bare.origin, null); assert.equal(bare.roast, null); assert.equal(bare.species, null);
  assert.deepEqual(bare.taste, []); assert.equal(bare.restDays, null); assert.equal(bare.tips, null);
});

test('text export lists names, aliases, roast and search link; no price words', () => {
  const t = S.toText([S.buildSheet(santos, knowledge, { method: 'espresso-semi', city: 'اصفهان' })], { date: 'امروز', method: 'اسپرسو' });
  ['برزیل سانتوس', 'Santos NY2 17/18', 'برشت پیشنهادی', 'استراحت پس از برشت', 'https://www.google.com/search?q='].forEach((x) => assert.ok(t.includes(x), x));
  assert.ok(!/تومان|ریال/.test(t));
});

test('validation keeps buying fields and sanitises them', () => {
  const r = V.validateProduct(Object.assign({}, santos, { restDays: [12, 7], aliases: ['a', 5, null] }), enums);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value.restDays, [7, 12]);
  assert.deepEqual(r.value.aliases, ['a', '5']);
  assert.equal(V.validateProduct(Object.assign({}, santos, { restDays: [1, 500] }), enums).value.restDays, null);
});

test('only Arabica and Robusta species are supported', () => {
  assert.deepEqual(enums.species, ['arabica', 'robusta']);
  const r = V.validateProduct(product({ id: 'l', species: ['liberica', 'arabica'] }), enums);
  assert.deepEqual(r.value.species, ['arabica']);
});
