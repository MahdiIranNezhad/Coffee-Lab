/* Coffee Lab — Discover & Recommend: dependent filters + explainable results.
   Routes: #/discover (results), #/discover/profile, #/discover/quiz/<quick|advanced> (other files register parts). */
(function (root) {
  'use strict';
  const CL = root.CL; const U = CL.Util; const UI = CL.UI; const esc = U.escapeHtml;
  const TP = CL.TasteProfile; const C = CL.Compat;
  CL.DiscoverParts = CL.DiscoverParts || {};

  function tabs(active) {
    const t = [['', 'پیشنهادها و فیلترها'], ['profile', 'پروفایل طعم'], ['quiz', 'آزمون ذائقه']];
    return `<nav class="tabs" aria-label="بخش‌های کشف">${t.map(([r, n]) => `<a href="#/discover${r ? '/' + r : ''}" ${active === r ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
  }

  /** Options for a selection group, derived from the knowledge enums and catalog data (data-driven). */
  function groupOptions(app, group) {
    const k = app.data.knowledge;
    if (group === 'origin') {
      const set = new Set();
      app.data.products.forEach((p) => C.countriesOf(p).forEach((c) => set.add(c)));
      (app.state.profile.selections.origin.values || []).forEach((v) => set.add(v));
      return Array.from(set).sort((a, b) => UI.countryName(a).localeCompare(UI.countryName(b), 'fa'));
    }
    const map = { species: 'species', roast: 'roastLevel', process: 'process', availability: 'availabilityStatus', categoryGroup: 'categoryGroup' };
    return k.enums[map[group]].slice();
  }

  function reasonText(reason) {
    if (!reason) return '';
    if (typeof reason === 'string') return reason;
    if (reason.code === 'blocked') {
      if (!reason.blockers.length) return 'با سایر شروط فعلی سازگار نیست';
      return 'به‌خاطر ' + reason.blockers.map((b) => {
        const [dim, id] = b.split(':');
        if (dim === 'family') return 'شرط طعم «' + UI.familyName(id) + '»';
        if (dim === 'sensory') return 'شرط «' + UI.attrName(id) + '»';
        if (dim === 'form') return 'فرم دانه';
        if (dim === 'method') return 'روش دم‌آوری الزامی';
        return 'فیلتر «' + (UI.label('selectionGroups', dim) || dim) + '»';
      }).join(' و ') + ' هیچ رکوردی باقی نمی‌ماند';
    }
    return '';
  }

  function filterGroup(app, group) {
    const sel = app.state.profile.selections[group];
    const applies = C.groupApplies(group, app.state.profile);
    const opts = groupOptions(app, group);
    const states = C.optionStates(app.data.products, app.state.profile, group, opts);
    const disabled = [];
    const chips = opts.map((o) => {
      const s = states[o];
      const selected = sel.values.includes(o);
      if (!selected && s.present === 0 && group === 'origin') return '';
      const isDis = s.state === 'disabled';
      if (isDis) disabled.push(`<li><b>${esc(UI.optionLabel(group, o))}</b>: ${esc(reasonText(s.reason))}</li>`);
      const cls = ['chip', 'chip-option', isDis ? 'is-disabled' : '', s.state === 'unknown-only' ? 'is-unknown' : '', s.state === 'selected-conflict' ? 'is-conflict' : ''].join(' ');
      const meta = s.baseState === 'not-applicable' ? 'نادیده (دانهٔ سبز)'
        : s.state === 'selected-conflict' ? 'انتخاب‌شده · متعارض'
          : isDis ? 'غیرفعال' : s.compatible ? `${U.faNum(s.compatible)} سازگار${s.unknown ? ' + ' + U.faNum(s.unknown) + ' نامعلوم' : ''}` : `${U.faNum(s.unknown)} با دادهٔ ناقص`;
      return `<button type="button" class="${cls}" data-action="toggle-sel" data-group="${group}" data-value="${esc(o)}" aria-pressed="${selected}"
        ${isDis && !selected ? 'aria-disabled="true"' : ''} aria-describedby="${isDis ? 'dr-' + group : ''}">
        <span>${esc(UI.optionLabel(group, o))}${selected ? ' <span class="x" aria-hidden="true">✕</span>' : ''}</span><span class="opt-meta">${esc(meta)}</span></button>`;
    }).join('');
    return `<div class="group">
      <div class="group-head"><h4>${esc(UI.label('selectionGroups', group))}</h4>
        <div class="row">${sel.values.length ? `<button class="link-btn tiny" data-action="clear-sel" data-group="${group}">پاک کردن این فیلتر</button>` : ''}</div></div>
      ${!applies ? '<p class="tiny muted">برای دانهٔ سبز، سطح برشت معنا ندارد و این فیلتر نادیده گرفته می‌شود (انتخاب‌هایتان حفظ می‌شود).</p>' : ''}
      <label class="check tiny"><input type="checkbox" data-action="toggle-strict" data-group="${group}" ${sel.strict ? 'checked' : ''}> فیلتر سخت (حذف موارد مغایر)</label>
      <p class="tiny muted" style="margin:2px 0 6px">${sel.strict ? 'رکوردهای با مقدار متفاوتِ ثبت‌شده حذف می‌شوند؛ رکوردهای بدون داده «نامعلوم» می‌مانند.' : 'فقط ترجیح: امتیاز می‌دهد ولی چیزی را حذف نمی‌کند.'}</p>
      <div class="chips">${chips}</div>
      ${disabled.length ? `<ul class="disabled-reasons" id="dr-${group}" aria-label="دلیل گزینه‌های غیرفعال">${disabled.join('')}</ul>` : ''}
    </div>`;
  }

  function filterPanel(app) {
    const p = app.state.profile; const k = app.data.knowledge;
    const green = p.form === 'green';
    return `<aside class="card filter-panel filter-scroll ${app.ui.explorer.filtersOpen ? 'is-open' : ''}" id="filter-panel" data-keep-scroll aria-label="فیلترها" tabindex="-1">
      <div class="panel-head row-between"><h2 style="margin:0">فیلترها</h2><div class="row"><button class="btn btn-sm btn-ghost" data-action="reset-filters">بازنشانی همهٔ فیلترها</button><button class="btn btn-sm filter-close" data-action="toggle-filters" aria-controls="filter-panel">بستن</button></div></div>
      <p class="tiny muted">«بازنشانی» فقط فیلترهای این پنل را پاک می‌کند؛ ترجیحات طعمی شما دست نمی‌خورد.</p>
      <div class="group"><div class="group-head"><h4>فرم دانه</h4></div>
        <div class="seg" role="group" aria-label="فرم دانه">${k.enums.form.map((f) => `<button type="button" data-action="set-form" data-value="${f}" aria-pressed="${p.form === f}">${esc(UI.label('formShort', f))}</button>`).join('')}</div>
        <p class="tiny muted" style="margin-top:6px">${esc(UI.label('form', p.form))}${green ? ' — رکوردهای سبز عمدتاً مرجع آموزشی‌اند.' : ''}</p></div>
      <div class="group"><div class="group-head"><h4>روش دم‌آوری</h4></div>
        <select data-action="set-method" aria-label="روش دم‌آوری" ${green ? 'disabled' : ''}>${k.methods.map((m) => `<option value="${m.id}" ${p.method === m.id ? 'selected' : ''}>${esc(m.fa)}</option>`).join('')}</select>
        <label class="check tiny" style="margin-top:6px"><input type="checkbox" data-action="toggle-method-strict" ${p.methodStrict ? 'checked' : ''} ${green ? 'disabled' : ''}> فقط دسته‌هایی که منبع این روش را پیشنهاد کرده</label>
        ${green ? '<p class="tiny muted">دانهٔ سبز آمادهٔ دم‌آوری نیست؛ روش دم‌آوری برای آن ارزیابی نمی‌شود.</p>' : ''}</div>
      ${TP.SELECTION_GROUPS.map((g) => filterGroup(app, g)).join('')}
      <div class="group"><div class="group-head"><h4>جایگاه قیمتی (اختیاری)</h4></div>
        <label class="check tiny"><input type="checkbox" data-action="toggle-use-value" ${p.useValue ? 'checked' : ''}> در رتبه‌بندی لحاظ شود</label>
        <div class="chips" style="margin-top:6px">${['economical', 'mid-range', 'expensive', 'very-expensive'].map((v) => `<button type="button" class="chip" data-action="toggle-value" data-value="${v}" aria-pressed="${p.valuePref.includes(v)}" ${p.useValue ? '' : 'aria-disabled="true"'}>${esc(UI.label('valueLevel', v))}</button>`).join('')}</div>
        <p class="tiny muted">برچسب کیفی تقریبی است؛ قیمت عددی و فیلتر بودجه وجود ندارد.</p></div>
      <div class="group"><label class="check tiny"><input type="checkbox" data-action="toggle-leads" ${p.includeLeads ? 'checked' : ''}> نمایش «سرنخ‌های برند» (بدون مشخصات دقیق)</label></div>
    </aside>`;
  }

  function hardSummary(app) {
    const p = app.state.profile; const items = [];
    TP.SELECTION_GROUPS.forEach((g) => { const s = p.selections[g]; if (s.strict && s.values.length && C.groupApplies(g, p)) items.push(`<button class="chip" data-action="unstrict" data-group="${g}" aria-label="خاموش کردن فیلتر سخت ${esc(UI.label('selectionGroups', g))}">${esc(UI.label('selectionGroups', g))}: ${esc(s.values.map((v) => UI.optionLabel(g, v)).join('، '))} <span class="x">✕</span></button>`); });
    if (p.methodStrict && p.form === 'roasted') items.push(`<button class="chip" data-action="toggle-method-strict-off">روش الزامی: ${esc(UI.methodName(p.method))} <span class="x">✕</span></button>`);
    Object.keys(p.families).forEach((f) => { const s = p.families[f].state; if (s === 'must' || s === 'avoid') items.push(`<button class="chip" data-action="neutral-family" data-id="${f}">${s === 'must' ? 'الزامی' : 'پرهیز'}: ${esc(UI.familyName(f))} <span class="x">✕</span></button>`); });
    Object.keys(p.sensory).forEach((a) => { const s = p.sensory[a]; if (s.state === 'must' || s.state === 'avoid') items.push(`<button class="chip" data-action="neutral-sensory" data-id="${a}">${s.state === 'must' ? 'الزامی' : 'پرهیز'}: ${esc(UI.attrName(a))} ≈ ${U.faNum(s.target)}±${U.faNum(s.tol)} <span class="x">✕</span></button>`); });
    if (!items.length) return '';
    return `<div class="card card-tight" style="margin-bottom:12px"><div class="row"><b class="small">شروط قطعی فعال:</b> ${items.join(' ')}</div><p class="tiny muted" style="margin:4px 0 0">با زدن هر مورد، آن شرط به «ترجیح» یا «خنثی» برمی‌گردد (چیزی بی‌صدا پاک نمی‌شود).</p></div>`;
  }

  function blockerBanner(app) {
    const b = C.blockers(app.data.products, app.state.profile);
    const helpful = b.items.filter((i) => i.gain > 0).slice(0, 5);
    const btn = (i) => {
      if (i.kind === 'selection') return `<button class="btn btn-sm" data-action="unstrict" data-group="${i.id}">فیلتر سخت «${esc(UI.label('selectionGroups', i.id))}» را بردار (+${U.faNum(i.gain)})</button>`;
      if (i.kind === 'method') return `<button class="btn btn-sm" data-action="toggle-method-strict-off">روش الزامی را بردار (+${U.faNum(i.gain)})</button>`;
      if (i.kind === 'family') return `<button class="btn btn-sm" data-action="neutral-family" data-id="${i.id}">شرط «${esc(UI.familyName(i.id))}» را خنثی کن (+${U.faNum(i.gain)})</button>`;
      if (i.kind === 'sensory') return `<button class="btn btn-sm" data-action="neutral-sensory" data-id="${i.id}">شرط «${esc(UI.attrName(i.id))}» را خنثی کن (+${U.faNum(i.gain)})</button>`;
      if (i.kind === 'form') return `<button class="btn btn-sm" data-action="set-form" data-value="roasted">به دانهٔ برشته برگرد (+${U.faNum(i.gain)})</button>`;
      return '';
    };
    return `<div class="banner banner-bad" role="alert"><span class="icon">⚠</span><div><b>هیچ دسته‌ای با همهٔ شروط فعلی شما سازگار یا حتی «نامعلوم» نیست.</b>
      <p class="small" style="margin:4px 0 8px">انتخاب‌هایتان حفظ شده‌اند. یکی از شروط زیر را شل کنید (عدد = تعداد رکوردی که برمی‌گردد):</p>
      <div class="row">${helpful.length ? helpful.map(btn).join('') : '<span class="small">ترکیب چند شرط با هم مانع است؛ «بازنشانی همهٔ فیلترها» را امتحان کنید یا شروط طعمی الزامی را در پروفایل بازبینی کنید.</span>'}</div></div></div>`;
  }

  const SORT_LABEL = {
    relevance: 'پیشنهادی (سازگاری و اطمینان)', confidence: 'اطمینان داده', name: 'نام (الفبا)', origin: 'خاستگاه (کشور)',
    availability: 'دسترسی‌پذیری', roast: 'سطح برشت', acidity: 'اسیدیته', body: 'بدنه', bitterness: 'تلخی', sweetness: 'شیرینی', caffeine: 'کافئین',
  };
  const DEFAULT_DIR = { relevance: 'desc', confidence: 'desc', name: 'asc', origin: 'asc', availability: 'asc', roast: 'asc', acidity: 'desc', body: 'desc', bitterness: 'desc', sweetness: 'desc', caffeine: 'desc' };
  function sortState(app) {
    const s = (app.state.settings && app.state.settings.explorerSort) || {};
    const key = CL.Recommend.SORT_KEYS.includes(s.key) ? s.key : 'relevance';
    return { key, dir: s.dir === 'asc' || s.dir === 'desc' ? s.dir : DEFAULT_DIR[key] };
  }
  function dirLabel(sort) {
    const asc = sort.dir === 'asc';
    switch (sort.key) {
      case 'relevance': return asc ? '↑ ضعیف‌ترین اول' : '↓ بهترین اول';
      case 'name': case 'origin': return asc ? '↓ الف تا ی' : '↑ ی تا الف';
      case 'availability': return asc ? '↓ آسان‌تر اول' : '↑ کمیاب‌تر اول';
      case 'roast': return asc ? '↓ روشن به تیره' : '↑ تیره به روشن';
      default: return asc ? '↑ کم به زیاد' : '↓ زیاد به کم';
    }
  }
  function activeFilterCount(app) {
    const p = app.state.profile;
    return TP.SELECTION_GROUPS.reduce((n, g) => n + p.selections[g].values.length, 0) + (p.methodStrict ? 1 : 0) + (p.form === 'green' ? 1 : 0);
  }

  function matchesSearch(p, q) {
    if (!q) return true;
    const hay = U.normalizeSearch([p.name.fa, p.name.en, UI.originText(p), (p.sensoryNotes || []).join(' '), (p.variety || []).join(' '), (p.aliases || []).join(' '), p.origin && p.origin.region, UI.label('categoryGroup', p.categoryGroup)].join(' '));
    return U.normalizeSearch(q).split(' ').every((w) => hay.includes(w));
  }

  function results(app) {
    const r = app.ranking();
    const q = app.ui.explorer.search;
    const sort = sortState(app);
    const list = CL.Recommend.sortResults(r.results.filter((x) => matchesSearch(app.data.productsById[x.id], q)), app.data.productsById, sort.key, sort.dir, UI.countryName);
    const compatible = list.filter((x) => x.status === 'compatible').length;
    const unresolved = list.length - compatible;
    const shown = list.slice(0, app.ui.explorer.limit);
    const conflicts = r.conflicts.filter((x) => matchesSearch(app.data.productsById[x.id], q));
    return `
      <div class="row results-toolbar" style="margin-bottom:12px">
        <button class="btn filter-toggle" data-action="toggle-filters" aria-expanded="${!!app.ui.explorer.filtersOpen}" aria-controls="filter-panel">☰ فیلترها${activeFilterCount(app) ? ' (' + U.faNum(activeFilterCount(app)) + ' فعال)' : ''}</button>
        <input type="search" data-action="search" data-focuskey="explorer-search" value="${esc(q)}" placeholder="جستجو: نام، خاستگاه، طعم (مثلاً «اتیوپی» یا «شکلات»)…" aria-label="جستجو در نتایج" style="flex:1;min-width:200px">
        <label class="row small" style="gap:6px">مرتب‌سازی
          <select data-action="sort-key" aria-label="مرتب‌سازی بر اساس" style="width:auto">${CL.Recommend.SORT_KEYS.map((k) => `<option value="${k}" ${sort.key === k ? 'selected' : ''}>${esc(SORT_LABEL[k])}</option>`).join('')}</select></label>
        <button class="btn" data-action="sort-dir" aria-label="تغییر جهت مرتب‌سازی">${esc(dirLabel(sort))}</button>
      </div>
      ${hardSummary(app)}
      ${r.results.length === 0 && r.total > 0 ? blockerBanner(app) : ''}
      ${r.total === 0 ? UI.empty('کاتالوگ خالی است', 'هیچ رکورد قابل‌ارزیابی وجود ندارد. از «تنظیمات و داده» یک کاتالوگ وارد کنید یا در «مجموعهٔ من» دانهٔ شخصی ثبت کنید.', '<a class="btn" href="#/settings">تنظیمات و داده</a>') : ''}
      <p class="small" role="status"><b>${U.faNum(compatible)}</b> سازگار · <b>${U.faNum(unresolved)}</b> با دادهٔ ناقص برای شروط شما · <b>${U.faNum(conflicts.length)}</b> دارای تضاد قطعی${r.excludedLeads ? ` · ${U.faNum(r.excludedLeads)} سرنخ برند پنهان` : ''}
        <span class="muted tiny"> — ${sort.key === 'relevance' ? 'ترتیب پیشنهادی: سازگار پیش از نامعلوم، سپس سازگاری (فقط از دادهٔ معلوم) و اطمینان.' : 'مرتب‌شده بر اساس «' + esc(SORT_LABEL[sort.key]) + '» (' + esc(dirLabel(sort)) + ')؛ رکوردهای بدون این داده در انتها.' + (['acidity', 'body', 'bitterness', 'sweetness'].includes(sort.key) ? ' بخشی از مقادیر تخمین مدل است.' : '')}</span></p>
      ${list.length === 0 && r.results.length > 0 ? UI.empty('نتیجه‌ای با این جستجو نیست', 'عبارت جستجو را کوتاه‌تر کنید یا پاک کنید.', '<button class="btn" data-action="clear-search">پاک کردن جستجو</button>') : ''}
      <div class="grid grid-auto" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">${shown.map((x) => UI.coffeeCard(app.data.productsById[x.id], x)).join('')}</div>
      ${list.length > shown.length ? `<div class="center" style="margin-top:14px"><button class="btn" data-action="more">نمایش بیشتر (${U.faNum(list.length - shown.length)} باقی‌مانده)</button></div>` : ''}
      ${conflicts.length ? `<section style="margin-top:22px"><button class="btn btn-ghost" data-action="toggle-conflicts" aria-expanded="${app.ui.explorer.showConflicts}">${app.ui.explorer.showConflicts ? '▾' : '◂'} ${U.faNum(conflicts.length)} رکورد به‌خاطر تضاد قطعی کنار رفت — دیدن دلیل‌ها</button>
        ${app.ui.explorer.showConflicts ? `<table class="data" style="margin-top:8px"><thead><tr><th>رکورد</th><th>دلیل تضاد</th></tr></thead><tbody>${conflicts.map((x) => `<tr><td><a href="#/coffee/${encodeURIComponent(x.id)}">${esc(UI.productName(app.data.productsById[x.id]))}</a></td><td class="small">${x.hard.conflicts.map((c) => esc(UI.dimItemLabel(c) + ' — ' + c.reason)).join('<br>')}</td></tr>`).join('')}</tbody></table>` : ''}</section>` : ''}`;
  }

  function renderResults(app) {
    return `${UI.pageHead('Discover & Recommend', 'کشف و پیشنهاد', 'دسته‌های دانه را با ترجیحات خود مقایسه کنید. هر نتیجه دو عدد جدا دارد: «سازگاری» (فقط از دادهٔ معلوم) و «اطمینان داده».')}
      ${tabs('')}
      <div class="split">${filterPanel(app)}<section aria-label="نتایج">${results(app)}</section></div>`;
  }

  function render(app, params) {
    const part = params[0] || '';
    if (part === 'profile' && CL.DiscoverParts.profile) return CL.DiscoverParts.profile.render(app, params, tabs);
    if (part === 'quiz' && CL.DiscoverParts.quiz) return CL.DiscoverParts.quiz.render(app, params, tabs);
    return renderResults(app);
  }

  function afterRender(app, el, params) {
    const part = params[0] || '';
    const p = CL.DiscoverParts[part];
    if (p && p.afterRender) p.afterRender(app, el, params);
  }

  const setP = (app, fn) => app.setProfile(fn(app.state.profile));
  let searchTimer = null;

  const actions = {
    'toggle-sel'(app, el) {
      const { group, value } = el.dataset;
      const selected = app.state.profile.selections[group].values.includes(value);
      if (el.getAttribute('aria-disabled') === 'true' && !selected) {
        const s = C.optionStates(app.data.products, app.state.profile, group, [value])[value];
        app.toast('این گزینه غیرفعال است: ' + reasonText(s.reason), 'bad', 6000);
        return;
      }
      setP(app, (p) => TP.toggleSelection(p, group, value));
    },
    'clear-sel'(app, el) { setP(app, (p) => TP.clearSelection(p, el.dataset.group)); app.toast('این فیلتر پاک شد', 'ok'); },
    'toggle-strict'(app, el) { setP(app, (p) => TP.setSelectionStrict(p, el.dataset.group, el.checked)); },
    'unstrict'(app, el) { setP(app, (p) => TP.setSelectionStrict(p, el.dataset.group, false)); app.toast('فیلتر به «ترجیح» تبدیل شد؛ مقادیر انتخابی حفظ شد.', 'ok'); },
    async 'reset-filters'(app) {
      if (!(await app.confirm('بازنشانی فیلترها', '<p>همهٔ انتخاب‌های گونه، برشت، فرآوری، خاستگاه، دسترسی و گروه دسته پاک و «سخت» بودن آن‌ها خاموش شود؟ ترجیحات طعمی و حسی دست نمی‌خورد.</p>', 'بازنشانی'))) return;
      setP(app, (p) => TP.resetFilters(p)); app.toast('فیلترها بازنشانی شد', 'ok');
    },
    'set-form'(app, el) { setP(app, (p) => TP.setField(p, 'form', el.dataset.value)); },
    'set-method'(app, el) { setP(app, (p) => TP.setField(p, 'method', el.value)); },
    'toggle-method-strict'(app, el) { setP(app, (p) => TP.setField(p, 'methodStrict', el.checked)); },
    'toggle-method-strict-off'(app) { setP(app, (p) => TP.setField(p, 'methodStrict', false)); },
    'toggle-use-value'(app, el) { setP(app, (p) => TP.setField(p, 'useValue', el.checked)); },
    'toggle-value'(app, el) { if (!app.state.profile.useValue) { app.toast('ابتدا «در رتبه‌بندی لحاظ شود» را روشن کنید', 'bad'); return; } setP(app, (p) => TP.toggleListField(p, 'valuePref', el.dataset.value)); },
    'toggle-leads'(app, el) { setP(app, (p) => TP.setField(p, 'includeLeads', el.checked)); },
    // must → prefer (keeps the wish as a soft preference); avoid → neutral (a soft "avoid" does not exist)
    'neutral-family'(app, el) {
      const next = app.state.profile.families[el.dataset.id].state === 'must' ? 'prefer' : 'neutral';
      setP(app, (p) => TP.setFamily(p, el.dataset.id, next)); app.toast(next === 'prefer' ? 'شرط الزامی به «ترجیح» تبدیل شد' : 'شرط پرهیز به «خنثی» تبدیل شد', 'ok');
    },
    'neutral-sensory'(app, el) {
      const next = app.state.profile.sensory[el.dataset.id].state === 'must' ? 'prefer' : 'neutral';
      setP(app, (p) => TP.setSensory(p, el.dataset.id, { state: next })); app.toast(next === 'prefer' ? 'شرط الزامی به «ترجیح» تبدیل شد' : 'شرط پرهیز به «خنثی» تبدیل شد', 'ok');
    },
    'search'(app, el) {
      app.ui.explorer.search = el.value.slice(0, 100);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => app.render(), 180);
    },
    'clear-search'(app) { app.ui.explorer.search = ''; app.render(); },
    'sort-key'(app, el) {
      const key = el.value;
      app.update((s) => { s.settings.explorerSort = { key, dir: DEFAULT_DIR[key] || 'desc' }; });
    },
    'sort-dir'(app) {
      const cur = sortState(app);
      app.update((s) => { s.settings.explorerSort = { key: cur.key, dir: cur.dir === 'asc' ? 'desc' : 'asc' }; });
    },
    'toggle-filters'(app) {
      app.ui.explorer.filtersOpen = !app.ui.explorer.filtersOpen; app.render();
      const t = app.ui.explorer.filtersOpen ? document.getElementById('filter-panel') : document.querySelector('.filter-toggle');
      if (t) t.focus({ preventScroll: false });
    },
    'more'(app) { app.ui.explorer.limit += 24; app.render(); },
    'toggle-conflicts'(app) { app.ui.explorer.showConflicts = !app.ui.explorer.showConflicts; app.render(); },
  };

  CL.registerView('discover', {
    render, afterRender,
    get actions() { return Object.assign({}, actions, (CL.DiscoverParts.profile || {}).actions, (CL.DiscoverParts.quiz || {}).actions); },
  });
  CL.Explorer = { reasonText, groupOptions };
})(window);
