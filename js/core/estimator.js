/* Coffee Lab — deterministic, clearly-labelled model estimates.
   Fills ONLY missing core attributes (acidity, bitterness, body, sweetness) and relative caffeine
   from roast level, species share, process and the record's own flavor families.
   Estimates are broad intervals with low confidence and evidenceType "model-estimate".
   Nothing is estimated for green beans or when the roast level is unknown. */
(function (root) {
  'use strict';
  const Util = (typeof module !== 'undefined' && module.exports) ? require('./util.js') : root.CL.Util;

  const ROAST_INDEX = { light: 0, 'medium-light': 1, medium: 2, 'medium-dark': 3, dark: 4 };
  const BASE = {
    acidity: [7.5, 6.5, 5, 3.5, 2.5],
    bitterness: [2.5, 3.5, 4.5, 6, 7.5],
    body: [3.5, 4.5, 5.5, 6.5, 7],
    sweetness: [5, 5.5, 5.5, 5, 4],
  };
  const HALF_WIDTH = 1.5;
  const CONFIDENCE = 0.25;

  /** Lowest and highest roast index among the record's (typical) roast levels, or null. */
  function roastSpan(product) {
    const levels = product.roast && (product.roast.level ? [product.roast.level] : (product.roast.typicalLevels || []));
    const idx = (levels || []).map((l) => ROAST_INDEX[l]).filter((x) => x !== undefined);
    if (!idx.length) return null;
    return [Math.min.apply(null, idx), Math.max.apply(null, idx)];
  }

  function interp(arr, x) {
    const lo = Math.floor(x); const hi = Math.ceil(x);
    if (lo === hi) return arr[lo];
    return arr[lo] + (arr[hi] - arr[lo]) * (x - lo);
  }

  function robustaShare(product) {
    if (product.speciesShare && typeof product.speciesShare.robusta === 'number') return product.speciesShare.robusta / 100;
    if ((product.species || []).length === 1 && product.species[0] === 'robusta') return 1;
    if ((product.species || []).includes('robusta')) return 0.4; // share unknown: moderate assumption, still an estimate
    return 0;
  }

  function round1(n) { return Math.round(n * 2) / 2; }

  function centersAt(product, r) {
    const fam = new Set(product.flavorFamilies || []);
    const rob = robustaShare(product);
    return {
      acidity: interp(BASE.acidity, r) + ((fam.has('citrus') || fam.has('berry') || fam.has('floral')) ? 1 : 0) - rob * 1.5,
      bitterness: interp(BASE.bitterness, r) + rob * 2 + (fam.has('roasted-smoky') ? 0.5 : 0),
      body: interp(BASE.body, r) + rob * 1.5 + (product.process && product.process.id === 'natural' ? 0.5 : 0),
      sweetness: interp(BASE.sweetness, r) + ((fam.has('sweet-caramel') || fam.has('dried-fruit') || fam.has('cocoa')) ? 1 : 0) - rob,
    };
  }

  /** When a category is sold at several roast levels the interval spans all of them (wider = honestly less certain). */
  function estimateCore(product) {
    const span = roastSpan(product);
    if (span === null) return {};
    const a = centersAt(product, span[0]); const b = centersAt(product, span[1]);
    const out = {};
    Object.keys(a).forEach((k) => {
      const lo = Util.clamp(Math.min(a[k], b[k]), 0, 10); const hi = Util.clamp(Math.max(a[k], b[k]), 0, 10);
      out[k] = {
        range: [round1(Util.clamp(lo - HALF_WIDTH, 0, 10)), round1(Util.clamp(hi + HALF_WIDTH, 0, 10))],
        evidenceType: 'model-estimate',
        confidence: CONFIDENCE,
        note: 'تخمین مدل از سطح برشت، سهم گونه و خانواده‌های طعمی ثبت‌شده؛ اندازه‌گیری نیست.',
      };
    });
    return out;
  }

  function estimateCaffeine(product) {
    if (product.categoryGroup === 'decaf' || (product.process && product.process.id === 'decaf')) {
      return { relative: 'low', evidenceType: 'general-reference' };
    }
    const species = product.species || [];
    if (!species.length) return null;
    const rob = robustaShare(product);
    if (rob >= 0.5) return { relative: 'very-high', evidenceType: 'general-reference' };
    if (rob > 0) return { relative: 'high', evidenceType: 'general-reference' };
    if (species.every((s) => s === 'arabica')) return { relative: 'medium', evidenceType: 'general-reference' };
    return null;
  }

  /** Returns a new product object with estimates added for missing fields. Original is not mutated. */
  function applyEstimates(product) {
    const p = Util.deepClone(product);
    if (!p || !(p.forms || []).includes('roasted')) return p;
    const est = estimateCore(p);
    p.sensory = p.sensory || {};
    Object.keys(est).forEach((k) => { if (!p.sensory[k]) p.sensory[k] = est[k]; });
    if (!p.caffeine || !p.caffeine.relative) {
      const c = estimateCaffeine(p);
      if (c) p.caffeine = c;
    }
    return p;
  }

  const API = { applyEstimates, estimateCore, estimateCaffeine, CONFIDENCE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.Estimator = API; }
})(typeof window !== 'undefined' ? window : globalThis);
