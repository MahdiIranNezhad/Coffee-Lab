/* Coffee Lab — shared UI render helpers (return escaped HTML strings). */
(function (root) {
  'use strict';
  const U = root.CL.Util;
  const esc = U.escapeHtml;

  function K() { return root.CL.App.data.knowledge; }
  function label(group, id) {
    const g = K().labels[group];
    return (g && g[id]) || id || '—';
  }
  function family(id) { return K().flavorFamilies.find((f) => f.id === id); }
  function familyName(id) { const f = family(id); return f ? f.fa : id; }
  function attr(id) { return K().sensoryAttributes.find((a) => a.id === id); }
  function attrName(id) { const a = attr(id); return a ? a.fa : id; }
  function method(id) { return K().methods.find((m) => m.id === id); }
  function methodName(id) { const m = method(id); return m ? m.fa : id; }
  function countryName(en) { return (K().countries && K().countries[en]) || en; }
  function servingName(id) { const s = K().servings.find((x) => x.id === id); return s ? s.fa : id; }
  function occasionName(id) { const s = K().occasions.find((x) => x.id === id); return s ? s.fa : id; }
  function productName(p) { return (p && (p.name.fa || p.name.en)) || '—'; }

  function optionLabel(group, id) {
    switch (group) {
      case 'origin': return countryName(id);
      case 'availability': return label('availabilityStatus', id);
      case 'roast': return label('roastLevel', id);
      case 'process': return label('process', id);
      case 'species': return label('species', id);
      case 'categoryGroup': return label('categoryGroup', id);
      default: return id;
    }
  }

  function dimItemLabel(item) {
    const L = K().labels.dims;
    switch (item.dim) {
      case 'family': return 'طعم ' + familyName(item.id);
      case 'sensory': return attrName(item.id);
      case 'method': return 'روش ' + methodName(item.id);
      case 'serving': return 'سرو ' + servingName(item.id);
      case 'occasion': return 'موقعیت ' + occasionName(item.id);
      case 'caffeine': return 'کافئین' + (item.id ? ' (' + label('caffeineRelative', item.id) + ')' : '');
      case 'value': return 'جایگاه قیمتی' + (item.id ? ' (' + label('valueLevel', item.id) + ')' : '');
      case 'form': return 'فرم دانه';
      default: {
        const base = L[item.dim] || item.dim;
        if (item.ids && item.ids.length) return base + ': ' + item.ids.map((v) => optionLabel(item.dim, v)).join('، ');
        return base;
      }
    }
  }

  const AV_CLASS = { 'easy-access': 'badge-ok', limited: 'badge-warn', 'online-listed': 'badge-info', 'not-verified': 'badge-neutral', 'reference-only': 'badge-neutral' };
  function availabilityBadge(status) {
    return `<span class="badge ${AV_CLASS[status] || 'badge-neutral'}" title="${esc(label('availabilityDescription', status))}">◈ ${esc(label('availabilityStatus', status))}</span>`;
  }
  function valueBadge(level) {
    const lv = level || 'unknown';
    return `<span class="badge badge-copper" aria-label="جایگاه قیمتی تقریبی: ${esc(label('valueLevel', lv))}"><span aria-hidden="true" class="ltr">${esc(label('valueSymbol', lv))}</span> ${esc(label('valueLevel', lv))}</span>`;
  }
  function evTag(type) { return `<span class="ev ev-${esc(type || 'unknown')}">${esc(label('evidenceType', type || 'unknown'))}</span>`; }
  function statusBadge(status) {
    if (status === 'compatible') return '<span class="badge badge-ok">✓ سازگار</span>';
    if (status === 'unresolved') return '<span class="badge badge-warn">؟ بخشی نامعلوم</span>';
    return '<span class="badge badge-bad">✕ تضاد قطعی</span>';
  }
  function provenance(source) {
    if (source === 'manual') return '<span class="badge badge-copper src">دستی</span>';
    if (source === 'quiz') return '<span class="badge badge-info src">از آزمون</span>';
    return '<span class="badge badge-neutral src">پیش‌فرض</span>';
  }

  function meter(title, value, opts) {
    const o = opts || {};
    const v = value === null || value === undefined ? null : U.clamp(value, 0, 100);
    return `<div class="meter" role="group" aria-label="${esc(title)}: ${v === null ? 'نامعلوم' : U.faNum(v) + ' از ۱۰۰'}">
      <div class="meter-top"><span>${esc(title)}</span><b>${v === null ? 'نامعلوم' : U.faNum(v)}</b></div>
      <div class="meter-bar ${o.conf ? 'conf' : ''}"><span style="width:${v === null ? 0 : v}%"></span></div></div>`;
  }

  /** Interval bar 0–10 with optional user band. */
  function scaleBar(range, opts) {
    const o = opts || {};
    const ticks = [2, 4, 6, 8].map((t) => `<span class="tick" style="right:${t * 10}%"></span>`).join('');
    const rng = range ? `<span class="rng ${o.estimated ? 'est' : ''}" style="right:${range[0] * 10}%;width:${Math.max(1.5, (range[1] - range[0]) * 10)}%"></span>` : '';
    const user = o.user ? `<span class="user ${o.userAvoid ? 'avoid' : ''}" style="right:${o.user[0] * 10}%;width:${Math.max(1.5, (o.user[1] - o.user[0]) * 10)}%"></span>` : '';
    return `<div class="scale" aria-hidden="true">${ticks}${user}${rng}</div>`;
  }

  function sensoryRow(attrId, value, pref) {
    const userBand = pref && pref.state !== 'neutral' ? root.CL.Compat.band(pref.target, pref.tol) : null;
    const txt = value ? `${U.faNum(value.range[0])}–${U.faNum(value.range[1])}` : 'نامعلوم';
    const desc = `${attrName(attrId)}: ${txt}${value ? '، ' + label('evidenceType', value.evidenceType) : ''}${userBand ? '؛ محدودهٔ شما ' + U.faNum(userBand[0]) + ' تا ' + U.faNum(userBand[1]) : ''}`;
    return `<div class="scale-row" role="listitem" aria-label="${esc(desc)}"><span>${esc(attrName(attrId))}</span>
      ${scaleBar(value && value.range, { estimated: value && value.evidenceType === 'model-estimate', user: userBand, userAvoid: pref && pref.state === 'avoid' })}
      <span class="val">${esc(txt)} ${value ? evTag(value.evidenceType) : ''}</span></div>`;
  }
  function scaleAxis() {
    return '<div class="scale-axis" aria-hidden="true"><span></span><span class="nums"><span>۰</span><span>۲</span><span>۴</span><span>۶</span><span>۸</span><span>۱۰</span></span><span></span></div>';
  }

  function originText(p) {
    if (p.origin && p.origin.country) {
      return countryName(p.origin.country) + (p.origin.region ? '، ' + p.origin.region : '');
    }
    if (p.originComponents && p.originComponents.length) return p.originComponents.map((o) => countryName(o.country)).join(' + ');
    return 'نامشخص';
  }
  function roastText(p) {
    if (!p.forms.includes('roasted') || (p.forms.length === 1 && p.forms[0] === 'green')) return 'ندارد (دانهٔ سبز)';
    const levels = p.roast.level ? [p.roast.level] : p.roast.typicalLevels;
    if (!levels || !levels.length) return 'نامشخص';
    return levels.map((l) => label('roastLevel', l).split(' (')[0]).join(' / ');
  }
  function speciesText(p) {
    if (!p.species.length) return 'نامشخص';
    const share = p.speciesShare || {};
    return p.species.map((s) => label('species', s).split(' (')[0] + (share[s] !== undefined ? ' ' + U.faPercent(share[s]) : '')).join(' + ');
  }

  function whyList(items, empty) {
    if (!items.length) return `<p class="muted tiny">${esc(empty)}</p>`;
    return '<ul>' + items.slice(0, 8).map((i) => `<li>${esc(dimItemLabel(i))}${i.hard ? ' <b>(قطعی)</b>' : ''}${i.estimated ? ' <span class="ev ev-model-estimate">تخمینی</span>' : ''} — <span class="muted">${esc(i.reason || 'داده ثبت نشده است')}</span></li>`).join('') + (items.length > 8 ? `<li class="muted">و ${U.faNum(items.length - 8)} مورد دیگر…</li>` : '') + '</ul>';
  }

  function whyDetails(result, open) {
    return `<details class="why" ${open ? 'open' : ''}><summary>چرا این نتیجه؟</summary>
      <div class="why-cols">
        <div class="why-col pos"><h4>✓ چرا می‌خواند</h4>${whyList(result.why, 'مورد مثبت مشخصی ثبت نشد')}</div>
        <div class="why-col neg"><h4>✕ چه چیزی ممکن است نخواند</h4>${whyList(result.concerns, 'تضاد یا ناهمخوانی شناخته‌شده‌ای نیست')}</div>
        <div class="why-col unk"><h4>؟ دادهٔ نامعلوم / نیازمند بررسی</h4>${whyList(result.missing, 'برای ترجیحات فعال شما داده‌ای کم نیست')}</div>
      </div>
      <p class="tiny muted" style="margin-top:8px">سازگاری فقط از ویژگی‌های <b>معلوم</b> حساب می‌شود؛ ویژگی نامعلوم صفر یا منفی فرض نمی‌شود و فقط «اطمینان» را کم می‌کند. ${result.coverage !== undefined ? 'پوشش داده برای ترجیحات شما: ' + U.faPercent(result.coverage) + '.' : ''}</p>
    </details>`;
  }

  function coffeeCard(p, result, opts) {
    const app = root.CL.App;
    const o = opts || {};
    const fav = app.state.favorites.includes(p.id);
    const notes = (p.sensoryNotes || []).slice(0, 6).map((n) => `<span class="note-chip">${esc(n)}</span>`).join('');
    const fams = (p.flavorFamilies || []).slice(0, 5).map((f) => `<span class="chip chip-static"><span class="swatch" style="background:${esc((family(f) || {}).color || '#888')}"></span>${esc(familyName(f))}</span>`).join('');
    return `<article class="card coffee-card" aria-labelledby="t-${esc(p.id)}">
      <div class="title"><div>
        <h3 id="t-${esc(p.id)}"><a href="#/coffee/${encodeURIComponent(p.id)}">${esc(productName(p))}</a></h3>
        ${p.name.en ? `<div class="en">${esc(p.name.en)}</div>` : ''}
      </div>
      <button class="btn btn-sm btn-icon fav-btn" data-action="toggle-fav" data-id="${esc(p.id)}" aria-pressed="${fav}" aria-label="${fav ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}">${root.CL.Art.icon('heart')}</button></div>
      <div class="status-strip">${result ? statusBadge(result.status) : ''} ${availabilityBadge(p.availability.status)} ${valueBadge(p.valueLabel.level)}
        ${p.categoryGroup ? `<span class="badge badge-neutral">${esc(label('categoryGroup', p.categoryGroup))}</span>` : ''}
        ${p.isCustom ? '<span class="badge badge-copper">ثبت شخصی</span>' : ''}${p.retired ? '<span class="badge badge-bad">بازنشسته</span>' : ''}${p.recordType === 'brand-lead' ? '<span class="badge badge-warn">سرنخ برند</span>' : ''}</div>
      <div class="facts"><span><b>خاستگاه:</b> ${esc(originText(p))}</span><span><b>گونه:</b> ${esc(speciesText(p))}</span>
        <span><b>فرآوری:</b> ${esc(p.process.id ? label('process', p.process.id).split(' (')[0] : 'نامشخص')}</span><span><b>برشت:</b> ${esc(roastText(p))}</span></div>
      ${fams ? `<div class="chips">${fams}</div>` : '<p class="tiny muted">خانوادهٔ طعمی ثبت نشده است (نامعلوم، نه منفی).</p>'}
      ${notes ? `<div class="chips">${notes}</div>` : ''}
      ${result ? `<div class="score-row">${meter('سازگاری', result.compatibility)}${meter('اطمینان داده', result.confidence, { conf: true })}</div>` : ''}
      ${result && o.why !== false ? whyDetails(result) : ''}
      <div class="row">
        <a class="btn btn-sm" href="#/coffee/${encodeURIComponent(p.id)}">جزئیات و راهنمای خرید</a>
        ${googleButton(p, true)}
        ${shopButton(p, true)}
        <button class="btn btn-sm" data-action="add-to-blend" data-id="${esc(p.id)}">${root.CL.Art.icon('plus')} ترکیب</button>
      </div></article>`;
  }

  /** Opens a new tab with a Google search for sellers of this bean (user-initiated navigation only). */
  function googleButton(p, small) {
    const city = (root.CL.App.state.settings || {}).searchCity || '';
    const S = root.CL.Shopping;
    return `<a class="btn ${small ? 'btn-sm' : ''}" href="${esc(S.searchUrl(p, city))}" target="_blank" rel="noopener noreferrer external"
      title="${esc('جستجو در گوگل: ' + S.searchQuery(p, city))}" aria-label="${esc('جستجوی فروشنده‌های ' + productName(p) + ' در گوگل (زبانهٔ جدید)')}">${root.CL.Art.icon('search')} یافتن فروشنده در گوگل</a>`;
  }
  function shopButton(p, small) {
    const on = (root.CL.App.state.shoppingList || []).includes(p.id);
    return `<button class="btn ${small ? 'btn-sm' : ''}" data-action="toggle-shop" data-id="${esc(p.id)}" aria-pressed="${on}">${root.CL.Art.icon('cart')} ${on ? 'در لیست خرید ✓' : 'لیست خرید'}</button>`;
  }

  function empty(title, text, action) {
    return `<div class="empty">${root.CL.Art.icon('bean')}<h3>${esc(title)}</h3><p>${esc(text)}</p>${action || ''}</div>`;
  }

  function pageHead(eyebrow, title, desc, actions) {
    return `<header class="page-head"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1>${desc ? `<p>${esc(desc)}</p>` : ''}</div>${actions ? `<div class="row">${actions}</div>` : ''}</header>`;
  }

  function stateSeg(name, current, attrs) {
    return `<div class="seg" role="group" aria-label="وضعیت ترجیح ${esc(name)}">` + ['neutral', 'prefer', 'must', 'avoid'].map((s) =>
      `<button type="button" data-state="${s}" aria-pressed="${current === s}" ${attrs} data-value="${s}" title="${esc(label('stateHelp', s))}">${esc(label('states', s))}</button>`).join('') + '</div>';
  }

  root.CL.UI = {
    esc, label, family, familyName, attr, attrName, method, methodName, countryName, servingName, occasionName, productName, optionLabel,
    dimItemLabel, availabilityBadge, valueBadge, evTag, statusBadge, provenance, meter, scaleBar, sensoryRow, scaleAxis, originText,
    roastText, speciesText, whyDetails, coffeeCard, empty, pageHead, stateSeg, googleButton, shopButton,
  };
})(typeof window !== 'undefined' ? window : globalThis);
