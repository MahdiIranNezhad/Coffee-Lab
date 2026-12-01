'use strict';
/* Shared synthetic fixtures for logic tests. These are TEST records, not catalog data. */
const path = require('path');
const fs = require('fs');

const knowledge = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'knowledge.json'), 'utf8'));
const enums = knowledge.enums;

function product(over) {
  return Object.assign({
    id: 'test-a',
    name: { fa: 'آزمایشی', en: 'Test' },
    recordType: 'single-origin',
    categoryGroup: 'single-origin-arabica',
    species: ['arabica'],
    speciesShare: {},
    origin: { country: 'Ethiopia' },
    originComponents: [],
    process: { id: 'washed', detail: null },
    roast: { level: null, typicalLevels: ['light'], vendorLabel: null },
    forms: ['roasted'],
    flavorFamilies: ['floral', 'citrus'],
    flavorFamiliesCompleteness: 'partial',
    sensoryNotes: ['یاس', 'لیمو'],
    sensory: {},
    recommendedMethods: [],
    servingFit: [],
    caffeine: { relative: null, evidenceType: 'unknown' },
    availability: { status: 'online-listed', accessModes: ['online-national'], region: ['Iran'], lastChecked: '2026-11-27', note: null },
    valueLabel: { level: 'unknown', asOf: null, confidence: 0, note: null },
    classification: { commercialType: 'unknown', certifications: [] },
    sellerIds: [],
    sourceRecords: [{ sourceName: 'Test', sourceUrl: 'https://example.com/a', sourceType: 'vendor-product-page', accessedAt: '2026-11-27', supports: ['name'], sourceNote: null }],
    dataStatus: 'vendor-basic',
    overallConfidence: 0.5,
    isReferenceOnly: false,
  }, over);
}

const vendor = (lo, hi) => ({ range: [lo, hi], evidenceType: 'vendor-claimed', confidence: 0.6 });
const estimate = (lo, hi) => ({ range: [lo, hi], evidenceType: 'model-estimate', confidence: 0.25 });

module.exports = { knowledge, enums, product, vendor, estimate };
