/* Coffee Lab — shopping list / buying sheet builder (pure). Produces everything the user needs to ask
   for a bean at a local shop, plus a Google search URL. No seller identity is used or shown. */
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const Util = isNode ? require('./util.js') : root.CL.Util;

  const GOOGLE = 'https://www.google.com/search?q=';

  function lbl(k, group, id) { return (k.labels[group] && k.labels[group][id]) || id; }
  function short(text) { return String(text || '').split(' (')[0]; }

  /** Google search query for finding sellers of a bean. city is optional (e.g. «اصفهان»). */
  function searchQuery(p, city) {
    const base = p.searchTerm || ('دانه قهوه ' + (p.name.fa || p.name.en || ''));
    const q = ['خرید', base.replace(/^خرید\s+/, '')];
    if (city && String(city).trim()) q.push(String(city).trim().slice(0, 40));
    return q.join(' ').replace(/\s+/g, ' ').trim();
  }
  function searchUrl(p, city) { return GOOGLE + encodeURIComponent(searchQuery(p, city)); }
  function aliasUrl(alias, city) {
    return GOOGLE + encodeURIComponent(['خرید قهوه', alias, city && String(city).trim() ? String(city).trim().slice(0, 40) : ''].join(' ').trim());
  }

  function level(range) {
    if (!range) return null;
    if (range[1] - range[0] >= 5) return 'بسته به برشت متغیر';
    const c = (range[0] + range[1]) / 2;
    return c < 3.5 ? 'کم' : c < 6.5 ? 'متوسط' : 'زیاد';
  }

  /** Roast to ask for, given the user's brewing method (intersection of the bean's typical roasts and the method's affinity). */
  function roastAdvice(p, k, methodId) {
    const levels = p.roast && (p.roast.level ? [p.roast.level] : (p.roast.typicalLevels || []));
    if (!(p.forms || []).includes('roasted') || !levels || !levels.length) return null;
    const m = (k.methods || []).find((x) => x.id === methodId);
    const order = (k.enums && k.enums.roastLevel) || [];
    const sorted = levels.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const fit = m && m.roastAffinity ? sorted.filter((l) => m.roastAffinity.includes(l)) : [];
    return { levels: (fit.length ? fit : sorted).map((l) => short(lbl(k, 'roastLevel', l))), forMethod: fit.length ? short(m.fa) : null };
  }

  function originLine(p, k) {
    const c = (x) => (k.countries && k.countries[x]) || x;
    if (p.origin && p.origin.country) return [c(p.origin.country), p.origin.region].filter(Boolean).join('، ');
    if (p.originComponents && p.originComponents.length) return p.originComponents.map((o) => c(o.country)).join(' + ');
    return null;
  }

  /** Structured buying sheet for one record. */
  function buildSheet(p, k, opts) {
    const o = opts || {};
    const sens = p.sensory || {};
    const taste = ['acidity', 'bitterness', 'body', 'sweetness'].filter((a) => sens[a]).map((a) => ({
      id: a, name: short(((k.sensoryAttributes || []).find((x) => x.id === a) || {}).fa || a), level: level(sens[a].range), estimated: sens[a].evidenceType === 'model-estimate',
    }));
    const species = (p.species || []).map((s) => short(lbl(k, 'species', s)) + (p.speciesShare && p.speciesShare[s] !== undefined ? ' ' + Util.faPercent(p.speciesShare[s]) : ''));
    const milk = (p.servingFit || []).some((s) => ['dairy-milk', 'milk-foam', 'plant-milk'].includes(s));
    return {
      id: p.id,
      nameFa: p.name.fa || p.name.en,
      nameEn: p.name.en || null,
      aliases: p.aliases || [],
      group: p.categoryGroup ? lbl(k, 'categoryGroup', p.categoryGroup) : null,
      form: lbl(k, 'formShort', (p.forms || ['roasted'])[0]),
      species: species.join(' + ') || null,
      origin: originLine(p, k),
      altitude: p.origin && p.origin.altitudeMeters ? p.origin.altitudeMeters : null,
      variety: (p.variety || []).join('، ') || null,
      process: p.process && p.process.id ? short(lbl(k, 'process', p.process.id)) + (p.process.detail ? ' — ' + p.process.detail : '') : null,
      roast: roastAdvice(p, k, o.method),
      notes: p.sensoryNotes || [],
      taste,
      caffeine: p.caffeine && p.caffeine.relative ? lbl(k, 'caffeineRelative', p.caffeine.relative) : null,
      methods: (p.recommendedMethods || []).map((m) => short(((k.methods || []).find((x) => x.id === m) || {}).fa || m)),
      milk,
      restDays: p.restDays || null,
      tips: p.buyingTips || null,
      availability: lbl(k, 'availabilityStatus', p.availability && p.availability.status),
      value: p.valueLabel && p.valueLabel.level && p.valueLabel.level !== 'unknown' ? lbl(k, 'valueLevel', p.valueLabel.level) : null,
      isReference: !!p.isReferenceOnly,
      searchQuery: searchQuery(p, o.city),
      searchUrl: searchUrl(p, o.city),
    };
  }

  /** Plain-text export (Persian) of several sheets — suitable for copying into a messenger or printing. */
  function toText(sheets, meta) {
    const m = meta || {};
    const lines = ['لیست خرید دانهٔ قهوه — قهوه‌سنج', m.date ? 'تاریخ: ' + m.date : null, m.method ? 'روش دم‌آوری من: ' + m.method : null, ''].filter((x) => x !== null);
    sheets.forEach((s, i) => {
      lines.push(`${Util.toFaDigits(i + 1)}. ${s.nameFa}${s.nameEn ? ' (' + s.nameEn + ')' : ''}`);
      if (s.aliases.length) lines.push('   نام‌های دیگر: ' + s.aliases.join(' / '));
      if (s.species) lines.push('   گونه: ' + s.species);
      if (s.origin) lines.push('   خاستگاه: ' + s.origin + (s.altitude ? ' — ارتفاع ' + s.altitude + ' متر' : ''));
      if (s.variety) lines.push('   واریته: ' + s.variety);
      if (s.process) lines.push('   فرآوری: ' + s.process);
      if (s.roast) lines.push('   برشت پیشنهادی: ' + s.roast.levels.join(' یا ') + (s.roast.forMethod ? ' (برای ' + s.roast.forMethod + ')' : ''));
      if (s.notes.length) lines.push('   نت‌های طعمی: ' + s.notes.join('، '));
      if (s.taste.length) lines.push('   حس کلی: ' + s.taste.map((t) => t.name + ' ' + t.level + (t.estimated ? '*' : '')).join('، '));
      if (s.caffeine) lines.push('   کافئین نسبی: ' + s.caffeine);
      if (s.methods.length) lines.push('   مناسب برای: ' + s.methods.join('، '));
      if (s.milk) lines.push('   با شیر: مناسب');
      if (s.restDays) lines.push(`   استراحت پس از برشت: ${Util.toFaDigits(s.restDays[0])} تا ${Util.toFaDigits(s.restDays[1])} روز`);
      if (s.tips) lines.push('   نکتهٔ خرید: ' + s.tips);
      if (s.isReference) lines.push('   توجه: رکورد مرجع آموزشی است؛ دسترسی خرید تأیید نشده.');
      lines.push('   جستجو: ' + s.searchUrl);
      lines.push('');
    });
    if (sheets.some((s) => s.taste.some((t) => t.estimated))) lines.push('* تخمین برنامه از روی برشت و طعم‌ها؛ اندازه‌گیری نیست.');
    lines.push('اطلاعات راهنمای عمومی است؛ مشخصات دقیق را روی بسته یا از فروشنده بپرسید.');
    return lines.join('\n');
  }

  const API = { searchQuery, searchUrl, aliasUrl, buildSheet, toText, roastAdvice, GOOGLE };
  if (isNode) module.exports = API;
  else { root.CL = root.CL || {}; root.CL.Shopping = API; }
})(typeof window !== 'undefined' ? window : globalThis);
