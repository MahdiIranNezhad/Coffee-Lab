/* Coffee Lab — builds the effective dataset from the bundled data + personal state.
   Order: imported/updated catalog (if any) else bundled catalog → validated → + user records → + labelled model estimates. */
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const V = isNode ? require('./validation.js') : root.CL.Validation;
  const E = isNode ? require('./estimator.js') : root.CL.Estimator;

  function buildDataset(bundle, state) {
    const report = { errors: [], warnings: [], source: 'bundled' };
    const knowledge = bundle && bundle.knowledge;
    if (!knowledge || !knowledge.enums) {
      return { ok: false, fatal: 'دادهٔ پایهٔ برنامه (knowledge) پیدا نشد. فایل js/catalog-data.js را با اسکریپت build بسازید.' };
    }
    const enums = knowledge.enums;

    let rawCatalog = bundle.catalog || { catalogVersion: '0', products: [] };
    if (state && state.catalog && Array.isArray(state.catalog.products)) { rawCatalog = state.catalog; report.source = 'imported'; }
    let cat = V.validateCatalog(rawCatalog, enums);
    if (!cat.ok) {
      report.errors.push(...cat.errors);
      if (report.source === 'imported') { // fall back to bundled catalog, never crash
        report.errors.push('کاتالوگ واردشده نامعتبر بود؛ کاتالوگ داخلی برنامه استفاده شد.');
        cat = V.validateCatalog(bundle.catalog || { products: [] }, enums);
        report.source = 'bundled';
      }
    } else { report.errors.push(...cat.errors); report.warnings.push(...cat.warnings); }
    const catalogProducts = cat.ok ? cat.value.products : [];

    const sellersV = V.validateSellers(bundle.sellers || { sellers: [] }, enums);
    const sellers = sellersV.ok ? sellersV.value.sellers : [];
    report.warnings.push(...(sellersV.warnings || []));

    const custom = [];
    ((state && state.customProducts) || []).forEach((raw, i) => {
      const r = V.validateProduct(Object.assign({}, raw, { dataStatus: 'user-entered' }), enums, i);
      if (r.ok) custom.push(Object.assign(r.value, { isCustom: true }));
      else report.errors.push(...r.errors);
    });

    const ids = new Set(catalogProducts.map((p) => p.id));
    const all = catalogProducts.concat(custom.filter((p) => !ids.has(p.id))).map((p) => E.applyEstimates(p));
    const productsById = {};
    all.forEach((p) => { productsById[p.id] = p; });
    const sellersById = {};
    sellers.forEach((s) => { sellersById[s.id] = s; });

    return {
      ok: true,
      knowledge,
      catalogMeta: { catalogVersion: cat.ok ? cat.value.catalogVersion : '0', asOf: cat.ok ? cat.value.asOf : null, source: report.source, rejected: cat.rejected || 0 },
      sellersMeta: { asOf: sellersV.ok ? sellersV.value.asOf : null },
      rawCatalog: cat.ok ? cat.value : { catalogVersion: '0', products: [] },
      products: all,
      productsById,
      sellers,
      sellersById,
      report,
      builtAt: bundle.builtAt || null,
    };
  }

  const API = { buildDataset };
  if (isNode) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.DataLoader = API; }
})(typeof window !== 'undefined' ? window : globalThis);
