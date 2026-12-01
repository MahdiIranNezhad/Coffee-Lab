/* Coffee Lab — Blend Studio: same-form components, percentages, normalisation, interval prediction,
   coverage/confidence, qualitative value, batch grams, save/duplicate/compare/export/delete. */
(function (root) {
  'use strict';
  const CL = root.CL; const U = CL.Util; const UI = CL.UI; const esc = U.escapeHtml; const B = CL.Blend;
  const CORE_ATTRS = ['acidity', 'bitterness', 'sweetness', 'body'];
  const PRESETS = [100, 250, 500, 1000];

  function ui(app) {
    if (!app.ui.blend) app.ui.blend = { batch: 250, search: '', compare: [] };
    if (!app.ui.blendDraft) app.ui.blendDraft = B.createBlend(app.state.profile.form);
    return app.ui.blend;
  }

  function attrsFor(app, blend) {
    const set = new Set(CORE_ATTRS);
    blend.components.forEach((c) => { const p = app.data.productsById[c.refId]; if (p) Object.keys(p.sensory || {}).forEach((a) => set.add(a)); });
    return app.data.knowledge.sensoryAttributes.map((a) => a.id).filter((id) => set.has(id));
  }

  function prediction(app, blend) {
    if (!blend.components.length) return '<p class="muted small">اجزایی اضافه کنید تا تخمین بازه‌ها نمایش داده شود.</p>';
    const pr = B.predict(blend, app.data.productsById, attrsFor(app, blend));
    const rows = Object.keys(pr.attributes).map((id) => {
      const a = pr.attributes[id];
      const poor = a.coverage < 60;
      const txt = a.range ? `${U.faNum(a.range[0])}–${U.faNum(a.range[1])}` : 'نامعلوم';
      return `<div class="scale-row" role="listitem" aria-label="${esc(UI.attrName(id))}: ${esc(txt)}، پوشش ${U.faNum(a.coverage)} درصد"><span>${esc(UI.attrName(id))}</span>
        ${UI.scaleBar(a.range, { estimated: a.estimatedShare > 50 })}
        <span class="val">${esc(txt)} <span class="badge ${poor ? 'badge-warn' : 'badge-neutral'}">پوشش ${U.faPercent(a.coverage)}</span></span></div>`;
    }).join('');
    const fams = Object.keys(pr.families).sort((x, y) => pr.families[y] - pr.families[x]);
    const poorAttrs = Object.keys(pr.attributes).filter((id) => pr.attributes[id].coverage < 60);
    return `
      <div class="banner banner-warn"><span class="icon">≈</span><div class="small"><b>تخمین ریاضی برای برنامه‌ریزی، نه نتیجهٔ اندازه‌گیری‌شده.</b> طعم ترکیب همیشه میانگین خطی اجزا نیست؛ برشت، چگالی دانه، آسیاب، عصاره‌گیری و برهم‌کنش طعم‌ها نتیجهٔ فنجان را تغییر می‌دهند. اجزای بدون داده صفر فرض نمی‌شوند و فقط «پوشش» را کم می‌کنند.</div></div>
      <div class="score-row" style="margin:12px 0">${UI.meter('پوشش داده (میانگین ویژگی‌ها)', pr.overallCoverage, { conf: true })}${UI.meter('اطمینان تخمین', pr.overallConfidence, { conf: true })}</div>
      <div role="list">${UI.scaleAxis()}${rows}</div>
      <p class="tiny muted">هاشور زرد: بیش از نیمی از وزنِ دادهٔ این ویژگی «تخمین مدل» است.${poorAttrs.length ? ` <b>پوشش ضعیف:</b> ${esc(poorAttrs.map(UI.attrName).join('، '))} — بازه فقط از بخشی از ترکیب حساب شده (شرطی/ناقص).` : ''}</p>
      <h3 class="small" style="margin-top:12px">خانواده‌های طعمی (سهم وزنی اجزایی که منبعشان این طعم را ذکر کرده)</h3>
      ${fams.length ? `<div class="stack small">${fams.map((f) => `<div class="row"><span class="swatch" style="background:${esc((UI.family(f) || {}).color)}"></span><span style="min-width:120px">${esc(UI.familyName(f))}</span><div class="meter-bar" style="flex:1"><span style="width:${pr.families[f]}%"></span></div><b>${U.faPercent(pr.families[f])}</b></div>`).join('')}</div>` : '<p class="muted small">هیچ جزئی یادداشت طعمی ثبت‌شده ندارد.</p>'}
      <h3 class="small" style="margin-top:12px">ترکیب گونه</h3>
      ${Object.keys(pr.species).length ? `<p class="small">${Object.keys(pr.species).map((s) => esc(UI.label('species', s).split(' (')[0]) + ' ' + U.faPercent(pr.species[s])).join(' · ')} <span class="tiny muted">(پوشش ${U.faPercent(pr.speciesCoverage)})</span></p>` : '<p class="muted small">گونهٔ اجزا مشخص نیست.</p>'}
      <h3 class="small" style="margin-top:12px">جایگاه قیمتی کلی</h3>
      <p class="small">${UI.valueBadge(pr.value.level)} ${pr.value.level === 'unknown' ? `<span class="tiny muted">دادهٔ کافی نیست (برچسب برای ${U.faPercent(pr.value.coverage)} از وزن ترکیب).</span>` : `<span class="tiny muted">میانگین وزنی برچسب‌های کیفی اجزا؛ قیمت واقعی نیست.</span>`}</p>`;
  }

  function batchCalc(app, blend) {
    const st = ui(app);
    const grams = B.toGrams(blend.components, st.batch);
    return `<section class="card" style="margin-top:16px"><h2>محاسبهٔ وزن بچ</h2>
      <div class="row">${PRESETS.map((g) => `<button class="chip" data-action="blend-batch" data-value="${g}" aria-pressed="${st.batch === g}">${g >= 1000 ? U.faNum(g / 1000) + ' کیلوگرم' : U.faNum(g) + ' گرم'}</button>`).join('')}
        <label class="row small" style="gap:6px">وزن دلخواه (گرم) <input type="number" min="1" max="100000" step="1" value="${st.batch}" data-action="blend-batch-custom" data-on="change" style="width:110px"></label></div>
      ${blend.components.length ? `<table class="gram-table" style="margin-top:10px"><thead><tr><th>جزء</th><th class="num">درصد</th><th class="num">گرم</th></tr></thead><tbody>
        ${blend.components.map((c, i) => `<tr><td>${esc(c.nameSnapshot)}</td><td class="num">${U.faPercent(c.percent, 1)}</td><td class="num"><b>${U.faNum(grams[i])}</b></td></tr>`).join('')}
        <tr><td><b>جمع</b></td><td class="num">${U.faPercent(B.total(blend.components), 1)}</td><td class="num"><b>${U.faNum(grams.reduce((s, x) => s + x, 0))}</b></td></tr></tbody></table>
        <p class="tiny muted">گرم‌ها به عدد صحیح گرد شده‌اند به‌طوری که جمع دقیقاً برابر وزن بچ باشد؛ درصدهای دقیق ذخیره می‌شوند.${Math.abs(B.total(blend.components) - 100) > 0.05 ? ' درصدها جمعشان ۱۰۰ نیست؛ گرم‌ها بر اساس نسبت فعلی حساب شده‌اند.' : ''}</p>` : '<p class="muted small">ابتدا اجزا را اضافه کنید.</p>'}</section>`;
  }

  function picker(app, blend) {
    const st = ui(app);
    const q = U.normalizeSearch(st.search);
    const items = app.data.products.filter((p) => !p.retired && (p.forms || []).includes(blend.form))
      .filter((p) => !q || U.normalizeSearch([p.name.fa, p.name.en, UI.originText(p), (p.aliases || []).join(' '), (p.sensoryNotes || []).join(' ')].join(' ')).includes(q))
      .slice(0, 60);
    const otherForm = app.data.products.filter((p) => !(p.forms || []).includes(blend.form)).length;
    return `<div class="field" style="margin-top:12px"><label for="bp-search">افزودن جزء</label>
      <input id="bp-search" type="search" data-action="blend-search" data-focuskey="blend-search" value="${esc(st.search)}" placeholder="جستجوی نام، خاستگاه، طعم…">
      <span class="hint">فقط رکوردهای ${esc(UI.label('formShort', blend.form))} نمایش داده می‌شوند (${U.faNum(otherForm)} رکورد با فرم دیگر پنهان است؛ اجزای سبز و برشته در یک ترکیب مخلوط نمی‌شوند).</span></div>
      <div class="picker-list" role="list">${items.length ? items.map((p) => {
        const c = B.canAdd(blend, p);
        return `<div class="picker-item" role="listitem"><span><a href="#/coffee/${encodeURIComponent(p.id)}">${esc(UI.productName(p))}</a> <span class="tiny muted">${esc(UI.originText(p))}</span></span>
          ${c.ok ? `<button class="btn btn-sm" data-action="blend-add" data-id="${esc(p.id)}">افزودن</button>` : `<span class="tiny muted">${esc(c.reason)}</span>`}</div>`;
      }).join('') : `<p class="small muted" style="padding:10px">${blend.form === 'green' ? 'رکورد دانهٔ سبزی با این جستجو نیست. می‌توانید در «مجموعهٔ من» دانهٔ سبز شخصی ثبت کنید.' : 'نتیجه‌ای نیست؛ جستجو را تغییر دهید.'}</p>`}</div>`;
  }

  function editor(app, blend) {
    const t = B.total(blend.components);
    const ok = Math.abs(t - 100) <= 0.05;
    const resolved = B.resolveReferences(blend, app.data.productsById);
    const isSaved = app.state.blends.some((b) => b.id === blend.id);
    const k = app.data.knowledge;
    return `<section class="card">
      <div class="row-between"><h2 style="margin:0">${isSaved ? 'ویرایش ترکیب' : 'ترکیب جدید'}</h2>${app.ui.blendDirty ? '<span class="badge badge-warn">● تغییرات ذخیره‌نشده</span>' : (isSaved ? '<span class="badge badge-ok">ذخیره‌شده</span>' : '')}</div>
      <div class="grid grid-2" style="margin-top:10px">
        <div class="field"><label for="bn">نام ترکیب</label><input id="bn" type="text" maxlength="120" value="${esc(blend.name)}" data-action="blend-name" data-on="change" placeholder="مثلاً: اسپرسوی صبح"></div>
        <div class="field"><label>فرم دانهٔ کل ترکیب</label><div class="seg" role="group" aria-label="فرم ترکیب">${['roasted', 'green'].map((f) => `<button type="button" data-action="blend-form" data-value="${f}" aria-pressed="${blend.form === f}">${esc(UI.label('formShort', f))}</button>`).join('')}</div></div>
        <div class="field"><label for="bm">روش دم‌آوری مدنظر</label><select id="bm" data-action="blend-method" ${blend.form === 'green' ? 'disabled' : ''}>${k.methods.map((m) => `<option value="${m.id}" ${blend.method === m.id ? 'selected' : ''}>${esc(m.fa)}</option>`).join('')}</select>${blend.form === 'green' ? '<span class="hint">ترکیب سبز پیش از دم‌آوری باید برشته شود.</span>' : ''}</div>
        <div class="field"><label for="bnotes">یادداشت</label><input id="bnotes" type="text" maxlength="500" value="${esc(blend.notes)}" data-action="blend-notes" data-on="change"></div>
      </div>
      <h3 style="margin-top:14px">اجزا</h3>
      ${blend.components.length ? `<div>${resolved.map((c, i) => {
        const p = app.data.productsById[c.refId];
        return `<div class="comp">
          <div class="order"><button class="btn" data-action="blend-move" data-i="${i}" data-d="-1" aria-label="بالا بردن ${esc(c.nameSnapshot)}" ${i === 0 ? 'disabled' : ''}>▲</button><button class="btn" data-action="blend-move" data-i="${i}" data-d="1" aria-label="پایین بردن ${esc(c.nameSnapshot)}" ${i === resolved.length - 1 ? 'disabled' : ''}>▼</button></div>
          <div><div class="comp-name">${p ? `<a href="#/coffee/${encodeURIComponent(c.refId)}">${esc(c.nameSnapshot)}</a>` : esc(c.nameSnapshot)} ${c.missing ? '<span class="badge badge-bad">در کاتالوگ نیست</span>' : ''} ${p ? UI.valueBadge(p.valueLabel.level) : ''}</div>
            <input class="pct" type="range" min="0" max="100" step="0.5" value="${c.percent}" data-action="blend-pct" data-on="change" data-i="${i}" aria-label="درصد ${esc(c.nameSnapshot)}" data-out="bp-${i}"></div>
          <div class="row" style="gap:4px"><input type="number" min="0" max="100" step="0.1" value="${c.percent}" data-action="blend-pct" data-on="change" data-i="${i}" aria-label="درصد عددی ${esc(c.nameSnapshot)}" style="width:76px"><span aria-hidden="true">٪</span></div>
          <button class="btn btn-sm btn-danger" data-action="blend-remove" data-i="${i}" aria-label="حذف ${esc(c.nameSnapshot)}">حذف</button></div>`;
      }).join('')}</div>` : '<p class="muted small">هنوز جزئی ندارید. از فهرست زیر یا با دکمهٔ «افزودن به ترکیب» در کارت‌ها اضافه کنید. یک ترکیب حداقل دو جزء می‌خواهد.</p>'}
      <div class="row-between" style="margin-top:10px"><span class="total-pill ${ok ? 'total-ok' : 'total-bad'}" role="status">مجموع: ${U.faPercent(t, 1)} ${ok ? '✓' : '— باید ۱۰۰٪ باشد'}</span>
        <div class="row"><button class="btn btn-sm" data-action="blend-normalize" ${blend.components.length ? '' : 'disabled'}>نرمال‌سازی به ۱۰۰٪</button><button class="btn btn-sm btn-ghost" data-action="blend-equal" ${blend.components.length ? '' : 'disabled'}>تقسیم مساوی</button></div></div>
      ${picker(app, blend)}
      <div class="row" style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px">
        <button class="btn btn-primary" data-action="blend-save">ذخیرهٔ ترکیب</button>
        <button class="btn" data-action="blend-export-draft" ${blend.components.length ? '' : 'disabled'}>خروجی JSON</button>
        <button class="btn btn-ghost" data-action="blend-new">ترکیب جدید</button>
        <button class="btn btn-ghost" data-action="blend-clear" ${blend.components.length ? '' : 'disabled'}>پاک کردن اجزا</button>
      </div>
      <div id="blend-errors"></div>
    </section>`;
  }

  function savedList(app) {
    const st = ui(app);
    if (!app.state.blends.length) return UI.empty('هنوز ترکیبی ذخیره نکرده‌اید', 'ترکیب بالا را نام‌گذاری و ذخیره کنید تا اینجا نمایش داده شود، بعد می‌توانید آن را کپی، مقایسه یا خروجی بگیرید.');
    return `<div class="grid grid-auto">${app.state.blends.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).map((b) => {
      const res = B.resolveReferences(b, app.data.productsById);
      const missing = res.filter((c) => c.missing).length;
      return `<article class="card card-tight"><div class="row-between"><h3 style="margin:0">${esc(b.name || 'بی‌نام')}</h3><span class="badge badge-neutral">${esc(UI.label('formShort', b.form))}</span></div>
        <p class="small muted" style="margin:4px 0">${res.map((c) => `${esc(c.nameSnapshot)} ${U.faPercent(c.percent, 1)}`).join(' · ')}</p>
        ${missing ? `<p class="tiny"><span class="badge badge-bad">${U.faNum(missing)} جزء دیگر در کاتالوگ نیست</span> نام ذخیره‌شده حفظ شده است.</p>` : ''}
        <p class="tiny muted">${b.method ? esc(UI.methodName(b.method)) + ' · ' : ''}آخرین تغییر: ${esc(U.faDate(b.updatedAt))}</p>
        <div class="row"><button class="btn btn-sm" data-action="blend-open" data-id="${esc(b.id)}">باز کردن</button><button class="btn btn-sm" data-action="blend-duplicate" data-id="${esc(b.id)}">کپی</button><button class="btn btn-sm" data-action="blend-export" data-id="${esc(b.id)}">خروجی</button>
          <label class="check tiny"><input type="checkbox" data-action="blend-compare" data-id="${esc(b.id)}" ${st.compare.includes(b.id) ? 'checked' : ''}> مقایسه</label>
          <button class="btn btn-sm btn-danger" data-action="blend-delete" data-id="${esc(b.id)}">حذف</button></div></article>`;
    }).join('')}</div>`;
  }

  function compare(app) {
    const st = ui(app);
    const bl = st.compare.map((id) => app.state.blends.find((b) => b.id === id)).filter(Boolean);
    if (bl.length < 2) return st.compare.length ? '<p class="small muted">برای مقایسه، دو ترکیب را تیک بزنید.</p>' : '';
    const ids = Array.from(new Set(bl.flatMap((b) => attrsFor(app, b))));
    const preds = bl.map((b) => B.predict(b, app.data.productsById, ids));
    const cell = (a) => (a && a.range ? `${U.faNum(a.range[0])}–${U.faNum(a.range[1])} <span class="tiny muted">(${U.faPercent(a.coverage)})</span>` : '<span class="muted">نامعلوم</span>');
    return `<section class="card" style="margin-top:16px"><h2>مقایسهٔ ترکیب‌ها</h2><table class="data"><thead><tr><th>ویژگی</th>${bl.map((b) => `<th>${esc(b.name)}</th>`).join('')}</tr></thead><tbody>
      ${ids.map((id) => `<tr><td>${esc(UI.attrName(id))}</td>${preds.map((p) => `<td>${cell(p.attributes[id])}</td>`).join('')}</tr>`).join('')}
      <tr><td>جایگاه قیمتی</td>${preds.map((p) => `<td>${UI.valueBadge(p.value.level)}</td>`).join('')}</tr>
      <tr><td>اطمینان کلی</td>${preds.map((p) => `<td>${U.faPercent(p.overallConfidence)}</td>`).join('')}</tr></tbody></table>
      <p class="tiny muted">عدد داخل پرانتز = پوشش داده. همهٔ مقادیر تخمین ریاضی‌اند.</p></section>`;
  }

  // ---------- blend suggestions ----------
  const SIZE_LABEL = { both: 'دو یا سه جزئی', 2: 'دو جزئی', 3: 'سه جزئی' };
  const REASON = {
    'empty-profile': 'پروفایل طعم شما هنوز ترجیحی ندارد. یکی از هدف‌های آماده را انتخاب کنید یا ابتدا آزمون ذائقه را بدهید.',
    'too-few': 'دانهٔ کافی با دادهٔ لازم برای این هدف پیدا نشد. گزینهٔ «فقط دانه‌های در دسترس» را خاموش کنید یا هدف دیگری انتخاب کنید.',
    'include-invalid': 'دانهٔ انتخاب‌شده برای «حتماً شامل باشد» در ترکیب برشته قابل استفاده نیست.',
    'unknown-goal': 'هدف انتخاب‌شده پیدا نشد.',
  };
  function suggestState(app) {
    const st = ui(app);
    if (!st.suggest) {
      const hasProfile = !!CL.BlendSuggest.goalFromProfile(app.state.profile, app.data.knowledge);
      st.suggest = { goalId: hasProfile ? 'profile' : 'classic-chocolate', size: 'both', includeId: '', accessibleOnly: true, result: null, open: true };
    }
    return st.suggest;
  }

  function suggestionCard(app, s, i) {
    const byId = app.data.productsById;
    const attrRows = Object.keys(s.details.attributes).map((a) => {
      const d = s.details.attributes[a];
      const mark = d.range === null ? '<span class="badge badge-warn">نامعلوم</span>' : d.fit >= 0.99 ? '<span class="badge badge-ok">✓ در محدوده</span>' : d.fit >= 0.5 ? '<span class="badge badge-warn">≈ نزدیک</span>' : '<span class="badge badge-bad">✕ دور</span>';
      return `<tr><td>${esc(UI.attrName(a))}</td><td>${d.range ? U.faNum(d.range[0]) + '–' + U.faNum(d.range[1]) : '—'}</td><td>${U.faNum(d.target)} ±${U.faNum(d.tol)}</td><td>${mark}${d.estimatedShare > 50 ? ' <span class="ev ev-model-estimate">تخمینی</span>' : ''}</td></tr>`;
    }).join('');
    const fams = Object.keys(s.details.families).filter((f) => s.details.families[f] > 0);
    return `<article class="card card-tight suggestion">
      <div class="row-between"><h3 style="margin:0">پیشنهاد ${U.faNum(i + 1)}</h3>
        <div class="row" style="min-width:240px;flex:1;max-width:360px">${UI.meter('تطابق با هدف', s.score)}${UI.meter('اطمینان داده', s.confidence, { conf: true })}</div></div>
      <ul class="small" style="margin:8px 0">${s.components.map((c) => {
        const p = byId[c.refId]; const r = s.roles[c.refId] || { attributes: [], families: [] };
        const role = r.attributes.length ? 'بیشترین سهم در ' + r.attributes.map(UI.attrName).join(' و ') : (r.families.length ? 'طعم ' + r.families.slice(0, 2).map(UI.familyName).join(' و ') : '');
        return `<li><b>${U.faPercent(c.percent)}</b> <a href="#/coffee/${encodeURIComponent(c.refId)}">${esc(UI.productName(p))}</a> ${UI.availabilityBadge(p.availability.status)}${role ? ` <span class="muted tiny">— ${esc(role)}</span>` : ''}</li>`;
      }).join('')}</ul>
      ${attrRows ? `<table class="data small"><thead><tr><th>ویژگی</th><th>تخمین ترکیب</th><th>هدف</th><th></th></tr></thead><tbody>${attrRows}</tbody></table>` : ''}
      <p class="tiny muted" style="margin-top:6px">${fams.length ? 'طعم‌های هدف در اجزا: ' + fams.map((f) => esc(UI.familyName(f)) + ' ' + U.faPercent(s.details.families[f])).join('، ') + ' · ' : ''}${s.details.robusta !== null ? 'سهم روبوستا: ' + U.faPercent(s.details.robusta) : 'سهم روبوستا: نامشخص'}${s.details.avoidHits.length ? ' · <b>هشدار:</b> نزدیک به محدودهٔ پرهیز شما' : ''}</p>
      <div class="row" style="margin-top:8px"><button class="btn btn-sm btn-primary" data-action="sug-open" data-i="${i}">باز کردن در ویرایشگر</button><button class="btn btn-sm" data-action="sug-shop" data-i="${i}">${CL.Art.icon('cart')} افزودن اجزا به لیست خرید</button></div>
    </article>`;
  }

  function suggestPanel(app) {
    const st = suggestState(app);
    const k = app.data.knowledge;
    const goals = [{ id: 'profile', fa: k.blendGoalProfileLabel || 'مطابق پروفایل طعم من', description: 'از ترجیحات طعمی، حسی و هدف کافئین پروفایل شما ساخته می‌شود؛ دانه‌هایی که با شروط قطعی شما تضاد دارند کنار می‌روند.' }].concat(k.blendGoals || []);
    const goal = goals.find((g) => g.id === st.goalId) || goals[0];
    const roasted = app.data.products.filter((p) => (p.forms || []).includes('roasted') && !p.isReferenceOnly && p.recordType !== 'blend' && !p.retired)
      .sort((a, b) => UI.productName(a).localeCompare(UI.productName(b), 'fa'));
    const r = st.result;
    return `<details class="card suggest-panel" ${st.open ? 'open' : ''} style="margin-bottom:16px">
      <summary data-action="sug-toggle"><h2 style="display:inline;margin:0">✦ پیشنهاد ترکیب</h2> <span class="muted small">— هدف را انتخاب کنید تا ترکیب‌های مناسب از دانه‌های کاتالوگ ساخته شود</span></summary>
      <form class="grid grid-4" data-action="sug-run" style="margin-top:12px;align-items:end">
        <div class="field"><label for="sg-goal">هدف ترکیب</label><select id="sg-goal" name="goal">${goals.map((g) => `<option value="${esc(g.id)}" ${g.id === st.goalId ? 'selected' : ''}>${esc(g.fa)}</option>`).join('')}</select></div>
        <div class="field"><label for="sg-size">تعداد اجزا</label><select id="sg-size" name="size">${Object.keys(SIZE_LABEL).map((k2) => `<option value="${k2}" ${String(st.size) === k2 ? 'selected' : ''}>${SIZE_LABEL[k2]}</option>`).join('')}</select></div>
        <div class="field"><label for="sg-inc">حتماً شامل این دانه باشد (اختیاری)</label><select id="sg-inc" name="include"><option value="">— فرقی نمی‌کند —</option>${roasted.map((p) => `<option value="${esc(p.id)}" ${st.includeId === p.id ? 'selected' : ''}>${esc(UI.productName(p))}</option>`).join('')}</select></div>
        <div class="field"><label class="check small"><input type="checkbox" name="accessible" ${st.accessibleOnly ? 'checked' : ''}> فقط دانه‌های با دسترسی آسان یا محدود</label>
          <button class="btn btn-primary" type="submit">پیشنهاد بده</button></div>
      </form>
      <p class="small muted" style="margin-top:6px">${esc(goal.description || '')}</p>
      ${r ? (r.ok ? `<p class="small" role="status">${U.faNum(r.suggestions.length)} پیشنهاد برتر از میان ${U.faNum(r.evaluated)} ترکیب بررسی‌شده (${U.faNum(r.poolSize)} دانهٔ نامزد) برای «${esc(r.goal.fa)}»:</p>
          ${r.suggestions.length ? `<div class="grid grid-2">${r.suggestions.map((s, i) => suggestionCard(app, s, i)).join('')}</div>` : UI.empty('ترکیبی پیدا نشد', 'شرط‌ها را کمتر کنید یا هدف دیگری انتخاب کنید.')}`
        : `<div class="banner banner-warn" role="alert"><span class="icon">!</span><div class="small">${esc(REASON[r.reason] || 'پیشنهادی ممکن نشد.')}</div></div>`) : ''}
      <p class="tiny muted" style="margin-top:10px">پیشنهادها از روی بازه‌های حسی ثبت‌شده و تخمینی محاسبه می‌شوند و فقط نقطهٔ شروع‌اند. «تطابق با هدف» میزان نزدیکی تخمین ریاضی به هدف است و «اطمینان داده» کیفیت و پوشش داده‌ها را نشان می‌دهد. طعم واقعی را چشیدن تعیین می‌کند؛ ویژگی نامعلوم هرگز «مطابق» حساب نمی‌شود.</p>
    </details>`;
  }

  function render(app) {
    ui(app);
    const blend = app.ui.blendDraft;
    return `${UI.pageHead('Blend Studio', 'استودیو ترکیب', 'ترکیب شخصی بسازید: اجزای هم‌فرم، درصدها، تخمین بازه‌های حسی با پوشش و اطمینان، و تبدیل به گرم.')}
      ${suggestPanel(app)}
      <div class="split-blend">
        <div>${editor(app, blend)}${batchCalc(app, blend)}</div>
        <section class="card sticky" aria-label="پیش‌بینی پروفایل ترکیب"><h2>پروفایل تخمینی ترکیب</h2>${prediction(app, blend)}</section>
      </div>
      <section style="margin-top:24px"><h2>ترکیب‌های ذخیره‌شده (${U.faNum(app.state.blends.length)})</h2>${savedList(app)}${compare(app)}</section>`;
  }

  function afterRender(app, el) {
    el.querySelectorAll('input[type=range][data-action="blend-pct"]').forEach((r) => {
      r.addEventListener('input', () => { const n = r.closest('.comp').querySelector('input[type=number]'); if (n) n.value = r.value; });
    });
  }

  function mutate(app, fn) { app.ui.blendDraft = fn(app.ui.blendDraft); app.ui.blendDirty = true; app.render(); }

  function blendExport(app, b) {
    const pr = B.predict(b, app.data.productsById, attrsFor(app, b));
    app.download(`coffee-lab-blend-${U.slugify(b.name) || 'blend'}.json`, {
      type: 'coffee-lab-blend', exportedAt: U.nowISO(), blend: b,
      estimate: { note: 'Planning estimate only (weighted intervals); not a measured cup result.', catalogVersion: app.data.catalogMeta.catalogVersion, attributes: pr.attributes, families: pr.families, species: pr.species, value: pr.value },
    });
  }

  const actions = {
    'blend-name'(app, el) { mutate(app, (b) => Object.assign(U.deepClone(b), { name: el.value.trim().slice(0, 120), updatedAt: U.nowISO() })); },
    'blend-notes'(app, el) { mutate(app, (b) => Object.assign(U.deepClone(b), { notes: el.value.slice(0, 500) })); },
    'blend-method'(app, el) { mutate(app, (b) => Object.assign(U.deepClone(b), { method: el.value })); },
    async 'blend-form'(app, el) {
      const f = el.dataset.value; const b = app.ui.blendDraft;
      if (b.form === f) return;
      if (b.components.length) {
        const ok = await app.confirm('تغییر فرم ترکیب', `<p>همهٔ اجزای یک ترکیب باید هم‌فرم باشند. با تغییر به «${esc(UI.label('formShort', f))}»، ${U.faNum(b.components.length)} جزء فعلی از این پیش‌نویس برداشته می‌شوند (ترکیب‌های ذخیره‌شده دست نمی‌خورند).</p>`, 'تغییر فرم', true);
        if (!ok) return;
      }
      mutate(app, (x) => Object.assign(U.deepClone(x), { form: f, components: [] }));
    },
    'blend-add'(app, el) {
      const p = app.data.productsById[el.dataset.id];
      try { mutate(app, (b) => B.normalize(B.addComponent(b, p, 100 / (b.components.length + 1)))); } catch (e) { app.toast(e.message, 'bad'); }
    },
    'blend-remove'(app, el) { mutate(app, (b) => B.removeComponent(b, Number(el.dataset.i))); },
    'blend-move'(app, el) { mutate(app, (b) => B.moveComponent(b, Number(el.dataset.i), Number(el.dataset.d))); },
    'blend-pct'(app, el) { mutate(app, (b) => B.setPercent(b, Number(el.dataset.i), el.value)); },
    'blend-normalize'(app) { mutate(app, (b) => B.normalize(b)); app.toast('درصدها به نسبت فعلی به ۱۰۰٪ مقیاس شدند', 'ok'); },
    'blend-equal'(app) { mutate(app, (b) => B.normalize(Object.assign(U.deepClone(b), { components: b.components.map((c) => Object.assign({}, c, { percent: 1 })) }))); },
    async 'blend-clear'(app) { if (await app.confirm('پاک کردن اجزا', '<p>همهٔ اجزای این پیش‌نویس برداشته شود؟</p>', 'پاک کن', true)) mutate(app, (b) => Object.assign(U.deepClone(b), { components: [] })); },
    async 'blend-new'(app) {
      if (app.ui.blendDirty && !(await app.confirm('ترکیب جدید', '<p>تغییرات ذخیره‌نشدهٔ ترکیب فعلی از بین می‌رود. ادامه می‌دهید؟</p>', 'ترکیب جدید', true))) return;
      app.ui.blendDraft = B.createBlend(app.state.profile.form); app.ui.blendDirty = false; app.render();
    },
    'blend-save'(app) {
      const b = app.ui.blendDraft;
      const v = B.validate(b, app.data.productsById);
      const box = document.getElementById('blend-errors');
      if (!v.ok) {
        box.innerHTML = `<div class="banner banner-bad" role="alert" style="margin-top:10px"><span class="icon">✕</span><div><b>ذخیره نشد:</b><ul class="small">${v.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div></div>`;
        app.toast('ذخیره نشد؛ خطاها را ببینید', 'bad'); return;
      }
      const pr = B.predict(b, app.data.productsById, attrsFor(app, b));
      const toSave = Object.assign(U.deepClone(b), { updatedAt: U.nowISO(), snapshot: { at: U.nowISO(), catalogVersion: app.data.catalogMeta.catalogVersion, attributes: pr.attributes, value: pr.value } });
      app.update((s) => { const i = s.blends.findIndex((x) => x.id === b.id); if (i >= 0) s.blends[i] = toSave; else s.blends.push(toSave); }, { render: false });
      app.ui.blendDraft = toSave; app.ui.blendDirty = false; app.render();
      app.toast(`ترکیب «${b.name}» ذخیره شد${v.warnings.length ? ' (با ' + U.faNum(v.warnings.length) + ' هشدار)' : ''}`, 'ok');
    },
    'blend-export-draft'(app) { blendExport(app, app.ui.blendDraft); },
    'blend-export'(app, el) { const b = app.state.blends.find((x) => x.id === el.dataset.id); if (b) blendExport(app, b); },
    async 'blend-open'(app, el) {
      if (app.ui.blendDirty && !(await app.confirm('باز کردن ترکیب', '<p>تغییرات ذخیره‌نشدهٔ ترکیب فعلی از بین می‌رود. ادامه می‌دهید؟</p>', 'باز کن', true))) return;
      const b = app.state.blends.find((x) => x.id === el.dataset.id);
      app.ui.blendDraft = U.deepClone(b); app.ui.blendDirty = false; app.render(); root.scrollTo(0, 0);
    },
    'blend-duplicate'(app, el) {
      const b = app.state.blends.find((x) => x.id === el.dataset.id);
      const d = B.duplicate(b);
      app.update((s) => { s.blends.push(d); });
      app.toast('یک کپی ساخته شد: ' + d.name, 'ok');
    },
    async 'blend-delete'(app, el) {
      const b = app.state.blends.find((x) => x.id === el.dataset.id);
      if (!(await app.confirm('حذف ترکیب', `<p>ترکیب «${esc(b.name)}» برای همیشه حذف شود؟ (اگر لازم است اول خروجی بگیرید.)</p>`, 'حذف', true))) return;
      app.update((s) => { s.blends = s.blends.filter((x) => x.id !== b.id); });
      if (app.ui.blend) app.ui.blend.compare = app.ui.blend.compare.filter((x) => x !== b.id);
      if (app.ui.blendDraft && app.ui.blendDraft.id === b.id) app.ui.blendDirty = true;
      app.toast('ترکیب حذف شد', 'ok');
    },
    'blend-compare'(app, el) {
      const st = ui(app); const id = el.dataset.id;
      st.compare = el.checked ? st.compare.concat([id]).slice(-2) : st.compare.filter((x) => x !== id);
      app.render();
    },
    'blend-batch'(app, el) { ui(app).batch = Number(el.dataset.value); app.render(); },
    'blend-batch-custom'(app, el) {
      const n = Math.round(Number(el.value));
      if (!Number.isFinite(n) || n < 1 || n > 100000) { app.toast('وزن باید بین ۱ تا ۱۰۰٬۰۰۰ گرم باشد', 'bad'); return; }
      ui(app).batch = n; app.render();
    },
    'blend-search'(app, el) { ui(app).search = el.value.slice(0, 80); app.render(); },
    'sug-toggle'(app, el, e) { e.preventDefault(); const st = suggestState(app); st.open = !st.open; app.render(); },
    'sug-run'(app, form) {
      const st = suggestState(app);
      st.goalId = form.goal.value; st.size = form.size.value === 'both' ? 'both' : Number(form.size.value);
      st.includeId = form.include.value; st.accessibleOnly = form.accessible.checked;
      st.result = CL.BlendSuggest.suggest(app.data.products, app.state.profile, app.data.knowledge,
        { goalId: st.goalId, size: st.size, includeId: st.includeId || null, accessibleOnly: st.accessibleOnly, limit: 6 });
      app.render();
      if (st.result.ok && st.result.suggestions.length) app.toast(U.faNum(st.result.suggestions.length) + ' پیشنهاد ترکیب آماده شد', 'ok');
    },
    async 'sug-open'(app, el) {
      const st = suggestState(app); const s = st.result && st.result.suggestions[Number(el.dataset.i)];
      if (!s) return;
      if (app.ui.blendDirty && app.ui.blendDraft.components.length && !(await app.confirm('باز کردن پیشنهاد', '<p>ترکیب فعلی تغییرات ذخیره‌نشده دارد و جایگزین می‌شود. ادامه می‌دهید؟</p>', 'باز کن', true))) return;
      let b = B.createBlend('roasted');
      s.components.forEach((c) => { b = B.addComponent(b, app.data.productsById[c.refId], c.percent); });
      const goal = st.result.goal;
      b.name = 'پیشنهاد: ' + goal.fa;
      b.method = goal.method || app.state.profile.method || b.method;
      b.notes = 'ساخته‌شده از پیشنهاد ترکیب (امتیاز تطابق ' + U.faNum(s.score) + ')';
      app.ui.blendDraft = b; app.ui.blendDirty = true; app.render();
      const ed = document.querySelector('.split-blend'); if (ed) ed.scrollIntoView({ behavior: 'smooth', block: 'start' });
      app.toast('پیشنهاد در ویرایشگر باز شد؛ نام و درصدها را تنظیم و ذخیره کنید.', 'ok', 6000);
    },
    'sug-shop'(app, el) {
      const st = suggestState(app); const s = st.result && st.result.suggestions[Number(el.dataset.i)];
      if (!s) return;
      const cur = app.state.shoppingList || [];
      const add = s.components.map((c) => c.refId).filter((id) => !cur.includes(id));
      app.update((x) => { x.shoppingList = cur.concat(add); });
      app.toast(add.length ? U.faNum(add.length) + ' دانه به لیست خرید اضافه شد' : 'همهٔ اجزا از قبل در لیست خرید بودند', 'ok');
    },
  };

  CL.registerView('blend', { render, afterRender, actions });
})(window);
