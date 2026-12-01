/* Coffee Lab — taste profile editor (four-state preferences, targets, tolerance, provenance). */
(function (root) {
  'use strict';
  const CL = root.CL; const U = CL.Util; const UI = CL.UI; const esc = U.escapeHtml; const TP = CL.TasteProfile;

  const GROUP_FA = { taste: 'مزه و طعم', mouthfeel: 'بافت و حس دهانی', aroma: 'بو و عطر', other: 'سایر' };

  function familyRow(f, pref) {
    return `<div class="pref-row"><div><div class="row"><span class="swatch" style="background:${esc(f.color)}"></span><span class="name">${esc(f.fa)}</span><span class="lab-label">${esc(f.en)}</span>${UI.provenance(pref.source)}</div>
      <div class="tiny muted">${esc(f.examples.slice(0, 4).join('، '))}</div></div>
      ${UI.stateSeg(f.fa, pref.state, `data-action="set-family" data-id="${f.id}"`)}</div>`;
  }

  function sensoryRow(a, pref) {
    const band = CL.Compat.band(pref.target, pref.tol);
    const active = pref.state !== 'neutral';
    return `<div class="pref-row"><div><div class="row"><span class="name">${esc(a.fa)}</span><span class="lab-label">${esc(a.en)}</span>${UI.provenance(pref.source)}</div>
      <div class="tiny muted">${esc(a.description)}</div></div>
      ${UI.stateSeg(a.fa, pref.state, `data-action="set-sens-state" data-id="${a.id}"`)}
      ${active ? `<div class="sliders">
        <div class="field"><label for="t-${a.id}">${pref.state === 'avoid' ? 'شدتی که از آن پرهیز دارید' : 'شدت هدف'}: <output id="o-t-${a.id}">${U.faNum(pref.target)}</output> از ۱۰</label>
          <input type="range" id="t-${a.id}" min="0" max="10" step="0.5" value="${pref.target}" data-action="set-sens-num" data-on="change" data-field="target" data-id="${a.id}" data-out="o-t-${a.id}">
          <span class="hint">${esc(a.scale.low)} · ${esc(a.scale.high)}</span></div>
        <div class="field"><label for="w-${a.id}">دامنهٔ تحمل: ±<output id="o-w-${a.id}">${U.faNum(pref.tol)}</output></label>
          <input type="range" id="w-${a.id}" min="0" max="5" step="0.5" value="${pref.tol}" data-action="set-sens-num" data-on="change" data-field="tol" data-id="${a.id}" data-out="o-w-${a.id}">
          <span class="hint">محدودهٔ ${pref.state === 'avoid' ? 'پرهیز' : 'قابل قبول'} فعلی: ${U.faNum(band[0])} تا ${U.faNum(band[1])}</span></div>
      </div>` : ''}</div>`;
  }

  function render(app, params, tabs) {
    const k = app.data.knowledge; const p = app.state.profile;
    const groups = {};
    k.sensoryAttributes.forEach((a) => { (groups[a.group] = groups[a.group] || []).push(a); });
    const sum = TP.summarize(p);
    return `${UI.pageHead('Taste Profile', 'پروفایل طعم من', 'هر ویژگی چهار حالت دارد. «الزامی» و «پرهیز» فقط وقتی چیزی را حذف می‌کنند که دادهٔ قطعیِ متضاد وجود داشته باشد؛ دادهٔ نامعلوم هرگز باعث حذف نمی‌شود.',
      `<a class="btn" href="#/discover/quiz/quick">آزمون سریع</a><button class="btn btn-danger" data-action="reset-profile">بازنشانی پروفایل</button>`)}
      ${tabs('profile')}
      <div class="banner banner-info"><span class="icon">ℹ</span><div class="small">
        <b>خنثی</b>: ${esc(UI.label('stateHelp', 'neutral'))} · <b>ترجیح</b>: ${esc(UI.label('stateHelp', 'prefer'))}<br>
        <b>الزامی</b>: ${esc(UI.label('stateHelp', 'must'))} · <b>پرهیز</b>: ${esc(UI.label('stateHelp', 'avoid'))}<br>
        برچسب «از آزمون» یعنی مقدار از پاسخ‌های آزمون آمده؛ با تغییر دستی به «دستی» تبدیل می‌شود و آزمون‌های بعدی آن را بی‌اجازه عوض نمی‌کنند. (${U.faNum(sum.activeCount)} ترجیح فعال، ${U.faNum(sum.manualCount)} دستی)</div></div>

      <section class="card" style="margin-top:16px"><h2>پایه‌ها</h2>
        <div class="grid grid-2">
          <div class="field"><label>فرم دانه</label><div class="seg" role="group" aria-label="فرم دانه">${k.enums.form.map((f) => `<button type="button" data-action="set-form" data-value="${f}" aria-pressed="${p.form === f}">${esc(UI.label('formShort', f))}</button>`).join('')}</div><span class="hint">پیش‌فرض: دانهٔ برشته</span></div>
          <div class="field"><label for="pm">روش دم‌آوری اصلی</label><select id="pm" data-action="set-method">${k.methods.map((m) => `<option value="${m.id}" ${p.method === m.id ? 'selected' : ''}>${esc(m.fa)}</option>`).join('')}</select><span class="hint">پیش‌فرض: اسپرسوساز نیمه‌اتوماتیک ${UI.provenance(p.sources.method)}</span></div>
          <div class="field"><label>هدف کافئین ${UI.provenance(p.sources.caffeineAim)}</label><div class="seg" role="group" aria-label="هدف کافئین">${TP.CAFFEINE_AIMS.map((c) => `<button type="button" data-action="set-caffeine" data-value="${c}" aria-pressed="${p.caffeineAim === c}">${esc(UI.label('caffeineAim', c))}</button>`).join('')}</div><span class="hint">تقریبی؛ به گونه، دوز و روش بستگی دارد. توصیهٔ پزشکی نیست.</span></div>
        </div>
        <div class="grid grid-2" style="margin-top:14px">
          <div class="field"><label>سبک سرو ${UI.provenance(p.sources.serving)}</label><div class="chips">${k.servings.map((s) => `<button type="button" class="chip" data-action="toggle-list" data-field="serving" data-value="${s.id}" aria-pressed="${p.serving.includes(s.id)}" title="${esc(s.description)}">${esc(s.fa)}</button>`).join('')}</div></div>
          <div class="field"><label>موقعیت‌های مصرف ${UI.provenance(p.sources.occasions)}</label><div class="chips">${k.occasions.map((s) => `<button type="button" class="chip" data-action="toggle-list" data-field="occasions" data-value="${s.id}" aria-pressed="${p.occasions.includes(s.id)}" title="${esc(s.description)}">${esc(s.fa)}</button>`).join('')}</div></div>
        </div>
      </section>

      <section class="card" style="margin-top:16px"><div class="row-between"><h2>خانواده‌های طعم و عطر</h2><a class="small" href="#/encyclopedia">توضیح خانواده‌ها در دانشنامه</a></div>
        ${k.flavorFamilies.map((f) => familyRow(f, p.families[f.id])).join('')}</section>

      ${Object.keys(groups).map((g) => `<section class="card" style="margin-top:16px"><h2>ویژگی‌های حسی — ${esc(GROUP_FA[g] || g)}</h2>${groups[g].map((a) => sensoryRow(a, p.sensory[a.id])).join('')}</section>`).join('')}

      <section class="card" style="margin-top:16px"><h2>یادداشت پروفایل</h2>
        <textarea data-action="set-notes" data-on="change" maxlength="3000" aria-label="یادداشت پروفایل" placeholder="هر نکته‌ای دربارهٔ ذائقه‌تان…">${esc(p.notes)}</textarea>
        <p class="tiny muted">آخرین تغییر: ${esc(U.faDate(p.meta.updatedAt))}</p></section>`;
  }

  function afterRender(app, el) {
    el.querySelectorAll('input[type=range][data-out]').forEach((r) => {
      r.addEventListener('input', () => { const o = document.getElementById(r.dataset.out); if (o) o.textContent = U.faNum(Number(r.value)); });
    });
  }

  const setP = (app, fn) => app.setProfile(fn(app.state.profile));
  const actions = {
    'set-family'(app, el) { setP(app, (p) => TP.setFamily(p, el.dataset.id, el.dataset.value, 'manual')); },
    'set-sens-state'(app, el) { setP(app, (p) => TP.setSensory(p, el.dataset.id, { state: el.dataset.value }, 'manual')); },
    'set-sens-num'(app, el) { setP(app, (p) => TP.setSensory(p, el.dataset.id, { [el.dataset.field]: Number(el.value) }, 'manual')); },
    'set-caffeine'(app, el) { setP(app, (p) => TP.setField(p, 'caffeineAim', el.dataset.value)); },
    'toggle-list'(app, el) { setP(app, (p) => TP.toggleListField(p, el.dataset.field, el.dataset.value)); },
    'set-notes'(app, el) { setP(app, (p) => TP.setField(p, 'notes', el.value.slice(0, 3000))); app.toast('یادداشت ذخیره شد', 'ok'); },
    async 'reset-profile'(app) {
      if (!(await app.confirm('بازنشانی کامل پروفایل', '<p>همهٔ ترجیحات طعمی، حسی، سرو، موقعیت و فیلترها به پیش‌فرض برمی‌گردند. علاقه‌مندی‌ها، یادداشت‌ها و ترکیب‌ها حفظ می‌شوند.</p><p class="small muted">پیشنهاد: قبلاً از «تنظیمات و داده» پشتیبان بگیرید.</p>', 'بازنشانی', true))) return;
      app.setProfile(TP.createDefaultProfile(app.data.knowledge));
      app.toast('پروفایل بازنشانی شد', 'ok');
    },
  };

  CL.DiscoverParts = CL.DiscoverParts || {};
  CL.DiscoverParts.profile = { render, afterRender, actions };
})(window);
