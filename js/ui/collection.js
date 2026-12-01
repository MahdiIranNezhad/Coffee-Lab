/* Coffee Lab — My Collection: favorites, tried, tasting notes, saved blends, personal coffee records. */
(function (root) {
  'use strict';
  const CL = root.CL; const U = CL.Util; const UI = CL.UI; const esc = U.escapeHtml;

  function customForm(app, rec) {
    const k = app.data.knowledge; const r = rec || {};
    const val = (path, d) => { try { return path.split('.').reduce((o, x) => o[x], r) ?? d; } catch (e) { return d; } };
    const sel = (name, list, labelGroup, cur, allowEmpty) => `<select name="${name}">${allowEmpty ? '<option value="">نامشخص</option>' : ''}${list.map((v) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${esc(UI.label(labelGroup, v))}</option>`).join('')}</select>`;
    return `<form class="card stack" data-action="custom-save" data-id="${esc(r.id || '')}">
      <h3>${r.id ? 'ویرایش دانهٔ شخصی' : 'ثبت دانهٔ شخصی'}</h3>
      <p class="tiny muted">برای قهوه‌ای که خودتان خریده‌اید. با برچسب «واردشده توسط شما» ذخیره می‌شود و به‌روزرسانی کاتالوگ آن را تغییر نمی‌دهد. فیلدهای ناشناخته را خالی بگذارید.</p>
      <div class="grid grid-2">
        <div class="field"><label>نام فارسی *</label><input type="text" name="nameFa" maxlength="160" required value="${esc(val('name.fa', ''))}"></div>
        <div class="field"><label>نام اصلی / انگلیسی</label><input type="text" name="nameEn" maxlength="160" value="${esc(val('name.en', ''))}" dir="ltr"></div>
        <div class="field"><label>فرم</label>${sel('form', k.enums.form, 'formShort', (r.forms || ['roasted'])[0])}</div>
        <div class="field"><label>کشور خاستگاه (انگلیسی، مثل Ethiopia)</label><input type="text" name="country" maxlength="80" value="${esc(val('origin.country', ''))}" dir="ltr" list="countries"></div>
        <div class="field"><label>گونه</label>${sel('species', k.enums.species, 'species', (r.species || [])[0], true)}</div>
        <div class="field"><label>فرآوری</label>${sel('process', k.enums.process, 'process', val('process.id', ''), true)}</div>
        <div class="field"><label>سطح برشت</label>${sel('roast', k.enums.roastLevel, 'roastLevel', val('roast.level', ''), true)}</div>
        <div class="field"><label>یادداشت‌های طعمی روی بسته (با ویرگول جدا کنید)</label><input type="text" name="notes" maxlength="400" value="${esc((r.sensoryNotes || []).join('، '))}"></div>
      </div>
      <fieldset style="border:1px solid var(--line);border-radius:10px"><legend class="small">خانواده‌های طعمی</legend><div class="chips">${k.flavorFamilies.map((f) => `<label class="check tiny"><input type="checkbox" name="fam" value="${f.id}" ${(r.flavorFamilies || []).includes(f.id) ? 'checked' : ''}> ${esc(f.fa)}</label>`).join('')}</div></fieldset>
      <datalist id="countries">${Object.keys(k.countries).map((c) => `<option value="${esc(c)}">${esc(k.countries[c])}</option>`).join('')}</datalist>
      <div class="row"><button class="btn btn-primary" type="submit">ذخیره</button>${r.id ? '<button type="button" class="btn btn-ghost" data-action="custom-cancel">انصراف</button>' : ''}</div></form>`;
  }

  function list(app, ids, empty) {
    const items = ids.map((id) => app.data.productsById[id]).filter(Boolean);
    const missing = ids.length - items.length;
    if (!items.length && !missing) return `<p class="muted small">${esc(empty)}</p>`;
    return `<div class="grid grid-auto">${items.map((p) => UI.coffeeCard(p, null)).join('')}</div>${missing ? `<p class="tiny muted">${U.faNum(missing)} مورد دیگر در کاتالوگ فعلی وجود ندارد (شناسه‌ها حفظ شده‌اند).</p>` : ''}`;
  }

  function render(app) {
    const st = app.state;
    const editing = app.ui.customEdit ? st.customProducts.find((c) => c.id === app.ui.customEdit) : null;
    const noteEntries = Object.keys(st.notes).filter((id) => (st.notes[id] || []).length);
    return `${UI.pageHead('My Collection', 'مجموعهٔ من', 'علاقه‌مندی‌ها، قهوه‌هایی که امتحان کرده‌اید، یادداشت‌های چشیدن، ترکیب‌ها و دانه‌های شخصی.')}
      <section><h2>علاقه‌مندی‌ها (${U.faNum(st.favorites.length)})</h2>${list(app, st.favorites, 'هنوز چیزی را نشان نکرده‌اید. در «کشف و پیشنهاد» روی ♥ هر کارت بزنید.')}</section>
      <section style="margin-top:22px"><h2>امتحان‌کرده‌ها (${U.faNum(st.tried.length)})</h2>${list(app, st.tried, 'در صفحهٔ جزئیات هر دسته، «امتحان کرده‌ام» را بزنید.')}</section>
      <section class="card" style="margin-top:22px"><h2>یادداشت‌های چشیدن</h2>
        ${noteEntries.length ? `<table class="data"><thead><tr><th>دانه</th><th>یادداشت‌ها</th></tr></thead><tbody>${noteEntries.map((id) => { const p = app.data.productsById[id]; return `<tr><td>${p ? `<a href="#/coffee/${encodeURIComponent(id)}">${esc(UI.productName(p))}</a>` : `<span class="muted">${esc(id)} (در کاتالوگ نیست)</span>`}</td><td>${st.notes[id].map((n) => `<div class="small">${n.rating ? `<span class="stars">${'★'.repeat(n.rating)}</span> ` : ''}${esc(n.text)} <span class="tiny muted">${esc(U.faDate(n.at))}</span></div>`).join('')}</td></tr>`; }).join('')}</tbody></table>`
          : '<p class="muted small">یادداشتی ثبت نشده است. بعد از چشیدن هر قهوه، از صفحهٔ جزئیات آن یادداشت و امتیاز ثبت کنید.</p>'}</section>
      <section class="card" style="margin-top:22px"><div class="row-between"><h2>ترکیب‌های من (${U.faNum(st.blends.length)})</h2><a class="btn btn-sm" href="#/blend">استودیو ترکیب</a></div>
        ${st.blends.length ? `<ul class="small">${st.blends.map((b) => `<li><b>${esc(b.name)}</b> — ${b.components.map((c) => `${esc(c.nameSnapshot)} ${U.faPercent(c.percent, 1)}`).join('، ')}</li>`).join('')}</ul>` : '<p class="muted small">در استودیو ترکیب، اولین ترکیب خود را بسازید.</p>'}</section>
      <section style="margin-top:22px"><h2>دانه‌های شخصی (${U.faNum(st.customProducts.length)})</h2>
        <div class="grid grid-2">${customForm(app, editing)}
          <div class="stack">${st.customProducts.length ? st.customProducts.map((c) => `<div class="card card-tight row-between"><div><a href="#/coffee/${encodeURIComponent(c.id)}"><b>${esc(c.name.fa)}</b></a> <span class="tiny muted">${esc(c.origin && c.origin.country ? UI.countryName(c.origin.country) : '')}</span></div>
            <div class="row"><button class="btn btn-sm" data-action="custom-edit" data-id="${esc(c.id)}">ویرایش</button><button class="btn btn-sm btn-danger" data-action="custom-delete" data-id="${esc(c.id)}">حذف</button></div></div>`).join('') : '<p class="muted small">دانه‌ای ثبت نکرده‌اید. دانه‌های شخصی در کشف، پیشنهاد و ترکیب هم قابل استفاده‌اند.</p>'}</div></div></section>`;
  }

  const actions = {
    'custom-save'(app, form) {
      const fd = new FormData(form);
      const nameFa = String(fd.get('nameFa') || '').trim();
      if (!nameFa) { app.toast('نام فارسی لازم است', 'bad'); return; }
      const existing = form.dataset.id;
      const now = U.todayISO();
      const roast = fd.get('roast') || null; const form0 = fd.get('form') || 'roasted';
      const rec = {
        id: existing || ('user-' + U.slugify(String(fd.get('nameEn') || '')) + '-' + Date.now().toString(36)).replace(/--+/g, '-'),
        name: { fa: nameFa.slice(0, 160), en: String(fd.get('nameEn') || '').trim().slice(0, 160) || null },
        recordType: 'single-origin', species: fd.get('species') ? [fd.get('species')] : [],
        origin: { country: String(fd.get('country') || '').trim().slice(0, 80) || null },
        process: { id: fd.get('process') || null, detail: null },
        roast: { level: form0 === 'green' ? null : roast, typicalLevels: [], vendorLabel: null },
        forms: [form0],
        flavorFamilies: fd.getAll('fam'),
        sensoryNotes: String(fd.get('notes') || '').split(/[،,]/).map((x) => x.trim()).filter(Boolean).slice(0, 20),
        availability: { status: 'not-verified', accessModes: [], region: [], lastChecked: now, note: 'ثبت شخصی کاربر' },
        sourceRecords: [], dataStatus: 'user-entered', overallConfidence: 0.6, createdAt: now, updatedAt: now,
      };
      rec.flavorFamiliesCompleteness = rec.flavorFamilies.length ? 'partial' : 'unknown';
      const v = CL.Validation.validateProduct(rec, app.data.knowledge.enums);
      if (!v.ok) { app.toast(v.errors.join(' — '), 'bad', 7000); return; }
      app.ui.customEdit = null;
      app.update((s) => { const i = s.customProducts.findIndex((c) => c.id === rec.id); if (i >= 0) s.customProducts[i] = Object.assign({}, s.customProducts[i], rec, { createdAt: s.customProducts[i].createdAt }); else s.customProducts.push(rec); }, { rebuild: true });
      app.toast('دانهٔ شخصی ذخیره شد', 'ok');
    },
    'custom-edit'(app, el) { app.ui.customEdit = el.dataset.id; app.render(); },
    'custom-cancel'(app) { app.ui.customEdit = null; app.render(); },
    async 'custom-delete'(app, el) {
      const c = app.state.customProducts.find((x) => x.id === el.dataset.id);
      const used = app.state.blends.filter((b) => b.components.some((x) => x.refId === c.id)).length;
      if (!(await app.confirm('حذف دانهٔ شخصی', `<p>«${esc(c.name.fa)}» حذف شود؟${used ? ` در ${U.faNum(used)} ترکیب استفاده شده؛ آن ترکیب‌ها با نام ذخیره‌شده حفظ می‌شوند.` : ''}</p>`, 'حذف', true))) return;
      app.update((s) => { s.customProducts = s.customProducts.filter((x) => x.id !== c.id); }, { rebuild: true });
    },
  };
  CL.registerView('collection', { render, actions });
})(window);
