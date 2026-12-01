/* Coffee Lab — bean category / coffee record detail with evidence & provenance */
(function (root) {
  'use strict';
  const CL = root.CL; const U = CL.Util; const UI = CL.UI; const esc = U.escapeHtml;

  function render(app, params) {
    const p = app.data.productsById[params[0]];
    if (!p) return UI.empty('این رکورد پیدا نشد', 'ممکن است در به‌روزرسانی کاتالوگ حذف شده باشد. ترکیب‌ها و یادداشت‌های شما حفظ شده‌اند.', '<a class="btn" href="#/discover">بازگشت به کشف</a>');
    const k = app.data.knowledge;
    const result = CL.Recommend.scoreProduct(p, app.state.profile, k);
    const fav = app.state.favorites.includes(p.id);
    const tried = app.state.tried.includes(p.id);
    const notes = (app.state.notes[p.id] || []).slice().reverse();
    const sensIds = k.sensoryAttributes.map((a) => a.id).filter((id) => p.sensory[id] || app.state.profile.sensory[id].state !== 'neutral');
    const o = p.origin || {};
    const originRows = ['region', 'district', 'farm', 'producer', 'washingStation', 'lot', 'altitudeMeters'].filter((key) => o[key]);
    const ORIGIN_FA = { region: 'منطقه', district: 'ناحیه', farm: 'مزرعه', producer: 'تولیدکننده', washingStation: 'ایستگاه فرآوری', lot: 'لات', altitudeMeters: 'ارتفاع (متر)' };
    const green = p.forms.length === 1 && p.forms[0] === 'green';

    return `
      <nav class="small" aria-label="مسیر"><a href="#/discover">کشف و پیشنهاد</a> ‹ <span class="muted">${esc(UI.productName(p))}</span></nav>
      <header class="page-head" style="margin-top:8px"><div>
        <div class="eyebrow">${esc(UI.label('recordType', p.recordType))}${p.categoryGroup ? ' · ' + esc(UI.label('categoryGroup', p.categoryGroup)) : ''}</div>
        <h1>${esc(UI.productName(p))}</h1>${p.name.en ? `<div class="lab-label">${esc(p.name.en)}</div>` : ''}
        <div class="status-strip" style="margin-top:8px">${UI.statusBadge(result.status)} ${UI.availabilityBadge(p.availability.status)} ${UI.valueBadge(p.valueLabel.level)} <span class="badge badge-neutral">${esc(UI.label('dataStatus', p.dataStatus))}</span>${p.retired ? ' <span class="badge badge-bad">بازنشسته در به‌روزرسانی</span>' : ''}</div>
      </div>
      <div class="row">
        <button class="btn fav-btn" data-action="toggle-fav" data-id="${esc(p.id)}" aria-pressed="${fav}">${CL.Art.icon('heart')} ${fav ? 'در علاقه‌مندی‌ها' : 'علاقه‌مندی'}</button>
        <button class="btn" data-action="toggle-tried" data-id="${esc(p.id)}" aria-pressed="${tried}">${tried ? '✓ امتحان کرده‌ام' : 'امتحان کرده‌ام'}</button>
        ${UI.shopButton(p)}
        ${UI.googleButton(p)}
        <button class="btn btn-primary" data-action="add-to-blend" data-id="${esc(p.id)}">افزودن به ترکیب</button>
      </div></header>
      ${buyingGuide(app, p)}

      ${green ? '<div class="banner banner-info"><span class="icon">ℹ</span><div>این یک رکورد <b>دانهٔ سبز</b> است: قبل از دم‌آوری باید برشته شود و برای آن روش دم‌آوری «آماده» معنا ندارد.</div></div>' : ''}
      ${p.isReferenceOnly ? '<div class="banner banner-warn" style="margin-top:8px"><span class="icon">⚑</span><div>رکورد <b>مرجع آموزشی</b>: به‌عنوان کالای قابل‌خرید در ایران معرفی نمی‌شود.</div></div>' : ''}

      <div class="grid grid-2" style="margin-top:16px">
        <section class="card">
          <h2>مشخصات</h2>
          <dl class="kv">
            <dt>خاستگاه</dt><dd>${esc(UI.originText(p))} ${o.country || (p.originComponents || []).length ? '' : '<span class="ev">نامشخص</span>'}</dd>
            ${originRows.map((key) => `<dt>${ORIGIN_FA[key]}</dt><dd>${esc(o[key])}</dd>`).join('')}
            <dt>گونه</dt><dd>${esc(UI.speciesText(p))}</dd>
            <dt>واریته</dt><dd>${p.variety.length ? esc(p.variety.join('، ')) : '<span class="muted">ثبت نشده</span>'}</dd>
            <dt>فرآوری</dt><dd>${p.process.id ? esc(UI.label('process', p.process.id)) : '<span class="muted">نامشخص</span>'}${p.process.detail ? ` <span class="muted small">— ${esc(p.process.detail)}</span>` : ''}</dd>
            <dt>برشت</dt><dd>${esc(UI.roastText(p))}${p.roast.vendorLabel ? ` <span class="muted small">(برچسب فروشنده: ${esc(p.roast.vendorLabel)})</span>` : ''}${p.roast.typicalLevels && p.roast.typicalLevels.length && !p.roast.level ? ' <span class="ev">سطوح رایج در بازار</span>' : ''}</dd>
            <dt>فرم</dt><dd>${p.forms.map((f) => esc(UI.label('formShort', f))).join(' / ')}</dd>
            <dt>کافئین نسبی</dt><dd>${p.caffeine.relative ? esc(UI.label('caffeineRelative', p.caffeine.relative)) + ' ' + UI.evTag(p.caffeine.evidenceType) : '<span class="muted">نامشخص</span>'}</dd>
            <dt>روش‌های پیشنهادی</dt><dd>${p.recommendedMethods.length ? p.recommendedMethods.map((m) => `<span class="badge badge-neutral">${esc(UI.methodName(m))}</span>`).join(' ') + ' ' + UI.evTag(p.recommendedMethodsEvidence) : '<span class="muted">منبع روشی ذکر نکرده است</span>'}</dd>
            <dt>طبقه‌بندی</dt><dd>${esc(UI.label('commercialType', p.classification.commercialType))}</dd>
            <dt>جایگاه قیمتی</dt><dd>${UI.valueBadge(p.valueLabel.level)} ${p.valueLabel.asOf ? `<span class="tiny muted">تا ${esc(U.faDate(p.valueLabel.asOf))}، اطمینان ${U.faPercent(Math.round(p.valueLabel.confidence * 100))}</span>` : ''}${p.valueLabel.note ? `<span class="tiny muted">${esc(p.valueLabel.note)}</span>` : ''}</dd>
          </dl>
          <p class="tiny muted" style="margin-top:8px">جایگاه قیمتی یک دستهٔ تقریبی است، نه قیمت روز. هیچ قیمت عددی در این برنامه نمایش داده نمی‌شود.</p>
        </section>

        <section class="card">
          <h2>طعم و حس</h2>
          <h3 class="small">یادداشت‌های طعمی منبع</h3>
          ${p.sensoryNotes.length ? `<div class="chips">${p.sensoryNotes.map((n) => `<span class="note-chip">${esc(n)}</span>`).join('')}</div>` : '<p class="muted small">یادداشت طعمی ثبت نشده است.</p>'}
          <h3 class="small" style="margin-top:12px">خانواده‌های طعمی <span class="ev">${esc(UI.label('familyCompleteness', p.flavorFamiliesCompleteness))}</span></h3>
          ${p.flavorFamilies.length ? `<div class="chips">${p.flavorFamilies.map((f) => `<span class="chip chip-static"><span class="swatch" style="background:${esc((UI.family(f) || {}).color)}"></span>${esc(UI.familyName(f))}</span>`).join('')}</div>` : '<p class="muted small">نامعلوم — نبودِ برچسب به معنی نبودِ طعم نیست.</p>'}
          <p class="tiny muted">توصیف‌های طعمی تشبیه هستند و به معنی افزودن آن مواد نیستند.</p>
          <h3 class="small" style="margin-top:12px">بازه‌های حسی (۰ تا ۱۰)</h3>
          ${sensIds.length ? `<div role="list">${UI.scaleAxis()}${sensIds.map((id) => UI.sensoryRow(id, p.sensory[id], app.state.profile.sensory[id])).join('')}</div>
            <p class="tiny muted">نوار رنگی: بازهٔ رکورد (هاشور زرد = تخمین مدل از روی برشت و طعم‌ها، نه اندازه‌گیری). کادر سبز/قرمز: محدودهٔ ترجیح/پرهیز شما.</p>` : '<p class="muted small">بازهٔ حسی ثبت یا تخمین زده نشده است.</p>'}
        </section>
      </div>

      <section class="card" style="margin-top:16px">
        <div class="row-between"><h2>تطابق با پروفایل شما</h2><div class="row" style="min-width:260px">${UI.meter('سازگاری', result.compatibility)}${UI.meter('اطمینان داده', result.confidence, { conf: true })}</div></div>
        ${UI.whyDetails(result, true)}
      </section>

      <div class="grid grid-2" style="margin-top:16px">
        <section class="card">
          <h2>دسترسی و منابع</h2>
          <p class="small">${esc(UI.label('availabilityDescription', p.availability.status))}</p>
          ${p.availability.note ? `<p class="small muted">${esc(p.availability.note)}</p>` : ''}
          <p class="tiny muted">آخرین بررسی: ${esc(U.faDate(p.availability.lastChecked))}${p.availability.accessModes.length ? ' · ' + p.availability.accessModes.map((m) => esc(UI.label('accessMode', m))).join('، ') : ''}</p>
          <h3 class="small" style="margin-top:12px">منابع (${U.faNum(p.sourceRecords.length)})</h3>
          ${p.sourceRecords.length ? `<ol class="source-list small">${p.sourceRecords.map((s) => `<li><b>${esc(s.sourceName)}</b> ${s.sourceType ? `<span class="ev">${esc(s.sourceType)}</span>` : ''}<br>
            ${s.sourceUrl ? `<a class="url" href="${esc(s.sourceUrl)}" target="_blank" rel="noopener noreferrer external">${esc(s.sourceUrl)}</a><br>` : ''}
            ${s.supports.length ? `<span class="tiny muted">پشتیبانی از: ${esc(s.supports.join('، '))}</span><br>` : ''}
            ${s.sourceNote ? `<span class="tiny">${esc(s.sourceNote)}</span><br>` : ''}<span class="tiny muted">دسترسی: ${esc(U.faDate(s.accessedAt))}</span></li>`).join('')}</ol>`
            : '<p class="small muted">بدون منبع خارجی (ثبت شخصی یا مرجع).</p>'}
          <p class="tiny muted">پیوندها فقط با کلیک شما و در زبانهٔ جدید باز می‌شوند (نیازمند اینترنت).</p>
        </section>

        <section class="card">
          <h2>یادداشت‌های چشیدن من</h2>
          <form class="stack" data-action="add-note" data-id="${esc(p.id)}">
            <div class="field"><label for="note-rating">امتیاز شخصی</label>
              <select id="note-rating" name="rating"><option value="">بدون امتیاز</option>${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</option>`).join('')}</select></div>
            <div class="field"><label for="note-text">یادداشت</label><textarea id="note-text" name="text" maxlength="2000" placeholder="مثلاً: با شیر عالی بود، کمی ترش برای اسپرسو…"></textarea></div>
            <div class="row"><button class="btn btn-primary" type="submit">ثبت یادداشت</button></div>
          </form>
          ${notes.length ? `<ul class="small" style="margin-top:12px">${notes.map((n) => `<li style="margin-bottom:8px">${n.rating ? `<span class="stars" aria-label="${U.faNum(n.rating)} از ۵">${'★'.repeat(n.rating)}</span> ` : ''}${esc(n.text)} <span class="tiny muted">— ${esc(U.faDate(n.at))}</span> <button class="link-btn tiny" data-action="delete-note" data-id="${esc(p.id)}" data-note="${esc(n.id)}">حذف</button></li>`).join('')}</ul>` : '<p class="muted small" style="margin-top:10px">هنوز یادداشتی ننوشته‌اید. بعد از چشیدن، حس خود را اینجا ثبت کنید تا بعداً مقایسه کنید.</p>'}
        </section>
      </div>`;
  }

  /** What to ask for at a local shop: names, roast for my method, tips, Google searches by alias. */
  function buyingGuide(app, p) {
    const k = app.data.knowledge;
    const city = (app.state.settings || {}).searchCity || '';
    const s = CL.Shopping.buildSheet(p, k, { method: app.state.profile.method, city });
    const S = CL.Shopping;
    return `<section class="card" style="margin-top:16px;border-color:rgba(200,119,59,.45)" aria-labelledby="buy-h">
      <div class="row-between"><h2 id="buy-h" style="margin:0">راهنمای خرید از فروشگاه محلی</h2><span class="tiny muted">جستجو: «${esc(s.searchQuery)}» ${city ? '' : '(شهر در تنظیمات خالی است)'}</span></div>
      <dl class="kv small" style="margin-top:10px">
        <dt>نام برای پرسیدن</dt><dd><b>${esc(s.nameFa)}</b>${s.nameEn ? ` <span class="ltr">${esc(s.nameEn)}</span>` : ''}</dd>
        ${s.aliases.length ? `<dt>نام‌های رایج دیگر</dt><dd>${s.aliases.map((a) => `<a class="chip" href="${esc(S.aliasUrl(a, city))}" target="_blank" rel="noopener noreferrer external" title="جستجوی این نام در گوگل">${esc(a)} ↗</a>`).join(' ')}</dd>` : ''}
        ${s.roast ? `<dt>برشتی که بخواهید</dt><dd>${esc(s.roast.levels.join(' یا '))}${s.roast.forMethod ? ` <span class="muted">— مناسب ${esc(s.roast.forMethod)} شما</span>` : ' <span class="muted">— برشت رایج در بازار</span>'}</dd>` : ''}
        ${s.restDays ? `<dt>استراحت پس از برشت</dt><dd>${U.faNum(s.restDays[0])} تا ${U.faNum(s.restDays[1])} روز — تاریخ برشت روی بسته را بپرسید</dd>` : ''}
        ${s.methods.length ? `<dt>مناسب برای</dt><dd>${esc(s.methods.join('، '))}</dd>` : ''}
        ${s.milk ? '<dt>با شیر</dt><dd>مناسب نوشیدنی‌های شیری</dd>' : ''}
        ${s.tips ? `<dt>نکتهٔ خرید</dt><dd>${esc(s.tips)}</dd>` : ''}
      </dl>
      <p class="tiny muted" style="margin-top:8px">دکمه‌های جستجو یک زبانهٔ جدید گوگل باز می‌کنند (نیازمند اینترنت). نتایج گوگل تأیید یا رتبه‌بندی نشده‌اند؛ مشخصات را روی بسته بررسی کنید.</p>
    </section>`;
  }

  const actions = {
    'toggle-tried'(app, el) {
      const id = el.dataset.id; const on = app.state.tried.includes(id);
      app.update((s) => { s.tried = on ? s.tried.filter((x) => x !== id) : s.tried.concat([id]); });
    },
    'add-note'(app, form) {
      const text = form.text.value.trim();
      const rating = Number(form.rating.value) || null;
      if (!text && !rating) { app.toast('متن یا امتیاز را وارد کنید', 'bad'); return; }
      const id = form.dataset.id;
      app.update((s) => { s.notes[id] = (s.notes[id] || []).concat([{ id: U.uid('note'), text: text.slice(0, 2000), rating, at: U.nowISO() }]); });
      app.toast('یادداشت ذخیره شد', 'ok');
    },
    async 'delete-note'(app, el) {
      if (!(await app.confirm('حذف یادداشت', '<p>این یادداشت حذف شود؟</p>', 'حذف', true))) return;
      const { id, note } = el.dataset;
      app.update((s) => { s.notes[id] = (s.notes[id] || []).filter((n) => n.id !== note); });
    },
  };

  CL.registerView('coffee', { render, actions });
})(window);
