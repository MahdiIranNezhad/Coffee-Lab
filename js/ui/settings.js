/* Coffee Lab — Settings & Data: backup/restore, catalog import/export, optional online update, history. */
(function (root) {
  'use strict';
  const CL = root.CL; const U = CL.Util; const UI = CL.UI; const esc = U.escapeHtml; const Up = CL.Update;

  function preview(app) {
    const pu = app.ui.pendingUpdate;
    if (!pu) return '';
    if (!pu.ok) {
      return `<div class="banner banner-bad" role="alert" style="margin-top:12px"><span class="icon">✕</span><div><b>فایل قابل استفاده نیست؛ هیچ تغییری اعمال نشد.</b><ul class="small">${pu.errors.slice(0, 12).map((e) => `<li>${esc(e)}</li>`).join('')}</ul><button class="btn btn-sm" data-action="upd-cancel">بستن</button></div></div>`;
    }
    const d = pu.diff; const vc = pu.versionCheck;
    return `<div class="card" style="margin-top:12px;border-color:var(--copper)" role="region" aria-label="پیش‌نمایش به‌روزرسانی">
      <h3>پیش‌نمایش تغییرات کاتالوگ — هنوز چیزی اعمال نشده</h3>
      <dl class="kv small"><dt>منبع</dt><dd>${esc(pu.origin)}</dd><dt>نسخهٔ فعلی ← جدید</dt><dd><span class="ltr">${esc(vc.current)}</span> ← <span class="ltr">${esc(vc.incoming)}</span> ${vc.rollback ? '<span class="badge badge-warn">قدیمی‌تر از نسخهٔ فعلی (بازگشت نسخه)</span>' : vc.same ? '<span class="badge badge-neutral">همان نسخه</span>' : '<span class="badge badge-ok">جدیدتر</span>'}</dd>
        <dt>تاریخ داده</dt><dd>${esc(U.faDate(pu.catalog.asOf))}</dd>
        <dt>تغییرات</dt><dd><span class="badge badge-ok">${U.faNum(d.added.length)} جدید</span><span class="badge badge-info">${U.faNum(d.changed.length)} تغییر یافته</span><span class="badge badge-warn">${U.faNum(d.missing.length)} در فایل جدید نیست</span><span class="badge badge-neutral">${U.faNum(d.unchanged)} بدون تغییر</span></dd>
        <dt>اعتبارسنجی</dt><dd>${pu.errors.length ? `<span class="badge badge-bad">${U.faNum(pu.rejected || pu.errors.length)} رکورد رد شد</span>` : '<span class="badge badge-ok">همهٔ رکوردها معتبر</span>'} ${pu.warnings.length ? `<span class="badge badge-warn">${U.faNum(pu.warnings.length)} هشدار</span>` : ''}</dd>
        <dt>چک‌سام</dt><dd><span class="lab-label">${esc(pu.sha256 || pu.checksum)}</span> ${pu.checksumMatch === true ? '<span class="badge badge-ok">با مانیفست مطابق است</span>' : pu.checksumMatch === false ? '<span class="badge badge-bad">با مانیفست مطابق نیست!</span>' : ''}<span class="tiny muted">فقط برای تشخیص خرابی فایل؛ اصالت منبع را اثبات نمی‌کند.</span></dd></dl>
      ${pu.errors.length || pu.warnings.length ? `<details class="small"><summary>جزئیات خطا و هشدار</summary><ul>${pu.errors.concat(pu.warnings).slice(0, 60).map((e) => `<li>${esc(e)}</li>`).join('')}</ul></details>` : ''}
      ${d.missing.length ? `<fieldset class="small" style="border:1px solid var(--line);border-radius:10px;margin-top:8px"><legend>رکوردهایی که در فایل جدید نیستند</legend>
        <label class="check"><input type="radio" name="missing" value="retire" checked data-action="upd-missing"> نگه داشته و «بازنشسته» علامت بخورند (پیشنهادی)</label><br>
        <label class="check"><input type="radio" name="missing" value="remove" data-action="upd-missing"> حذف شوند (ترکیب‌ها با نام ذخیره‌شده حفظ می‌شوند)</label></fieldset>` : ''}
      <div class="banner banner-ok" style="margin-top:10px"><span class="icon">🔒</span><div class="small">پروفایل، علاقه‌مندی‌ها، یادداشت‌ها، ترکیب‌ها و دانه‌های شخصی شما تغییر نمی‌کنند.</div></div>
      <div class="row" style="margin-top:12px"><button class="btn btn-primary" data-action="upd-apply">اعمال به‌روزرسانی</button><button class="btn btn-ghost" data-action="upd-cancel">انصراف</button></div></div>`;
  }

  function render(app) {
    const d = app.data; const st = app.state;
    const hist = (st.updateHistory || []).slice().reverse();
    return `${UI.pageHead('Settings & Data', 'تنظیمات و داده', 'پشتیبان‌گیری، بازیابی، ورود کاتالوگ و به‌روزرسانی اختیاری. هیچ درخواست شبکه‌ای بدون کلیک شما انجام نمی‌شود.')}
      <div class="grid grid-2">
        <section class="card"><h2>وضعیت داده</h2>
          <dl class="kv small">
            <dt>نسخهٔ کاتالوگ</dt><dd><span class="ltr">${esc(d.catalogMeta.catalogVersion)}</span> ${d.catalogMeta.source === 'imported' ? '<span class="badge badge-copper">واردشده</span>' : '<span class="badge badge-neutral">داخلی</span>'}</dd>
            <dt>تاریخ بررسی منابع</dt><dd>${esc(U.faDate(d.catalogMeta.asOf))}</dd>
            <dt>رکوردها</dt><dd>${U.faNum(d.products.filter((p) => !p.isCustom).length)} دسته · ${U.faNum(st.customProducts.length)} شخصی</dd>
            <dt>نسخهٔ دانش</dt><dd><span class="ltr">${esc(d.knowledge.knowledgeVersion)}</span></dd>
            <dt>ساخت بستهٔ داده</dt><dd>${esc(U.faDate(d.builtAt))}</dd>
            <dt>نسخهٔ ساختار ذخیره</dt><dd><span class="ltr">${esc(CL.Storage.STORAGE_KEY)}</span> · v${U.faNum(st.schemaVersion)}</dd>
            <dt>ذخیره‌سازی</dt><dd>${app.persistent ? '<span class="badge badge-ok">localStorage فعال</span>' : '<span class="badge badge-bad">فقط موقت (در حافظه)</span>'}</dd>
          </dl>
          ${d.report.errors.length ? `<details class="small" style="margin-top:8px"><summary>${U.faNum(d.report.errors.length)} مشکل در داده‌ها</summary><ul>${d.report.errors.slice(0, 30).map((e) => `<li>${esc(e)}</li>`).join('')}</ul></details>` : ''}
          <div class="banner banner-info" style="margin-top:12px"><span class="icon">ℹ</span><div class="tiny">دادهٔ شخصی در حافظهٔ مرورگر (localStorage) و مختص همین مرورگر و همین مسیر پوشه است. پاک کردن دادهٔ مرورگر، حالت ناشناس، مرورگر/پروفایل دیگر یا جابه‌جایی پوشهٔ برنامه ممکن است آن را پنهان یا پاک کند. پشتیبان منظم بگیرید.</div></div>
        </section>

        <section class="card"><h2>پشتیبان کامل</h2>
          <p class="small">شامل پروفایل، علاقه‌مندی‌ها، یادداشت‌ها، ترکیب‌ها، دانه‌های شخصی، کاتالوگ واردشده و تنظیمات.</p>
          <button class="btn btn-primary" data-action="backup-export">دریافت فایل پشتیبان</button>
          <div class="field" style="margin-top:14px"><label for="restore-file">بازیابی از فایل پشتیبان</label><input id="restore-file" type="file" accept=".json,application/json" data-action="backup-restore"><span class="hint">قبل از جایگزینی، خلاصه نمایش داده می‌شود و حالت فعلی به‌صورت خودکار کنار گذاشته می‌شود.</span></div>
        </section>
      </div>

      <section class="card" style="margin-top:16px"><h2>کاتالوگ</h2>
        <div class="grid grid-2">
          <div class="field"><label for="cat-file">وارد کردن فایل کاتالوگ (JSON)</label><input id="cat-file" type="file" accept=".json,application/json" data-action="cat-import"><span class="hint">ساختار: <span class="ltr">{ "catalogVersion", "asOf", "products": [...] }</span> — راهنما در README و docs/DATA_SCHEMA.md</span></div>
          <div class="stack"><button class="btn" data-action="cat-export">خروجی کاتالوگ فعلی</button>
            ${st.previousCatalog ? '<button class="btn" data-action="cat-rollback">بازگشت به کاتالوگ قبلی</button>' : ''}
            ${st.catalog ? '<button class="btn btn-ghost" data-action="cat-bundled">بازگشت به کاتالوگ داخلی برنامه</button>' : ''}</div>
        </div>
        ${preview(app)}
      </section>

      <section class="card" style="margin-top:16px"><h2>به‌روزرسانی آنلاین (اختیاری)</h2>
        <p class="small">اگر نشانی یک فایل مانیفست را دارید، اینجا وارد کنید. برنامه فقط وقتی «بررسی» را بزنید به اینترنت وصل می‌شود و قبل از اعمال، تغییرات را نشان می‌دهد.</p>
        <form class="row" data-action="manifest-save"><input type="url" name="url" dir="ltr" maxlength="500" value="${esc(st.settings.manifestUrl || '')}" placeholder="https://example.com/coffee-lab/manifest.json" aria-label="نشانی مانیفست" style="flex:1;min-width:240px"><button class="btn" type="submit">ذخیرهٔ نشانی</button>
          <button class="btn btn-primary" type="button" data-action="manifest-check" ${st.settings.manifestUrl ? '' : 'disabled'}>بررسی به‌روزرسانی</button></form>
        <div id="manifest-result" aria-live="polite">${app.ui.manifest ? app.ui.manifest : ''}</div>
        <details class="tiny muted" style="margin-top:8px"><summary>اگر بررسی آنلاین کار نکرد</summary>
          <p>مرورگر برای صفحه‌ای که از فایل محلی (file://) باز شده، فقط از سرورهایی داده می‌گیرد که اجازهٔ CORS بدهند (هدر <span class="ltr">Access-Control-Allow-Origin: *</span>). در غیر این صورت: فایل کاتالوگ را دستی دانلود کنید و از «وارد کردن فایل کاتالوگ» استفاده کنید. نمونهٔ مانیفست در پوشهٔ <span class="ltr">updates/</span> است.</p></details>
      </section>

      <section class="card" style="margin-top:16px"><h2>تاریخچهٔ به‌روزرسانی</h2>
        ${hist.length ? `<table class="data"><thead><tr><th>زمان</th><th>عملیات</th><th>نسخه</th><th>خلاصه</th></tr></thead><tbody>${hist.map((h) => `<tr><td>${esc(U.faDate(h.at))}</td><td>${esc(h.action)}</td><td class="ltr">${esc(h.version || '')}</td><td class="small">${esc(h.summary || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="muted small">هنوز به‌روزرسانی یا بازیابی انجام نشده است.</p>'}
      </section>

      <section class="card" style="margin-top:16px;border-color:rgba(224,122,99,.4)"><h2>منطقهٔ خطر</h2>
        <p class="small">پاک کردن همهٔ داده‌های شخصی این مرورگر (پروفایل، ترکیب‌ها، یادداشت‌ها، دانه‌های شخصی، کاتالوگ واردشده). اول پشتیبان بگیرید.</p>
        <button class="btn btn-danger" data-action="wipe">پاک کردن همهٔ داده‌های شخصی</button></section>`;
  }

  function historyEntry(action, version, summary) { return { at: U.nowISO(), action, version, summary }; }

  async function prepareText(app, text, origin, expectedChecksum) {
    const res = Up.prepare(text, app.data.rawCatalog, app.data.knowledge.enums);
    res.origin = origin;
    if (res.ok) {
      res.sha256 = await Up.sha256Hex(text);
      if (expectedChecksum) res.checksumMatch = !!res.sha256 && res.sha256.toLowerCase() === String(expectedChecksum).toLowerCase().replace(/^sha256[:-]/, '');
    }
    res.missingMode = 'retire';
    app.ui.pendingUpdate = res;
    app.render();
  }

  const actions = {
    'backup-export'(app) {
      const b = CL.Storage.exportBackup(app.state, { catalogVersion: app.data.catalogMeta.catalogVersion });
      app.download(`coffee-lab-backup-${U.todayISO()}.json`, b);
      app.toast('فایل پشتیبان ساخته شد', 'ok');
    },
    async 'backup-restore'(app, el) {
      let text;
      try { text = await app.readFile(el); } catch (e) { app.toast(e.message, 'bad'); return; }
      el.value = '';
      const parsed = CL.Validation.parseJson(text);
      if (!parsed.ok) { app.toast('بازیابی ناموفق: ' + parsed.error, 'bad', 8000); return; }
      const r = CL.Storage.restoreBackup(parsed.value, app.data.knowledge);
      if (!r.ok) { app.toast('بازیابی ناموفق: ' + r.errors.join('، '), 'bad', 8000); return; }
      const s = r.state;
      const ok = await app.confirm('بازیابی پشتیبان', `<p>این پشتیبان (${esc(U.faDate(r.exportedAt))}) شامل ${U.faNum(s.blends.length)} ترکیب، ${U.faNum(s.favorites.length)} علاقه‌مندی، ${U.faNum(Object.keys(s.notes).length)} یادداشت و ${U.faNum(s.customProducts.length)} دانهٔ شخصی است.</p><p><b>حالت فعلی جایگزین می‌شود.</b> یک نسخه از حالت فعلی با کلید <span class="ltr">coffeeLab.personal.v1.beforeRestore</span> در مرورگر نگه داشته می‌شود.</p>${r.notes.length ? `<p class="small muted">${esc(r.notes.join(' '))}</p>` : ''}`, 'بازیابی', true);
      if (!ok) { app.toast('بازیابی لغو شد؛ چیزی تغییر نکرد', 'ok'); return; }
      try { app.storage.setItem(CL.Storage.STORAGE_KEY + '.beforeRestore', JSON.stringify(app.state)); } catch (e) { /* ignore quota */ }
      s.updateHistory = (s.updateHistory || []).concat([historyEntry('بازیابی پشتیبان', '', 'از فایل ' + U.faDate(r.exportedAt))]);
      app.ui.blendDraft = null; app.ui.blendDirty = false; app.ui.quiz = null;
      app.update(() => s, { rebuild: true });
      app.toast('بازیابی انجام شد', 'ok');
    },
    async 'cat-import'(app, el) {
      let text;
      try { text = await app.readFile(el); } catch (e) { app.toast(e.message, 'bad'); return; }
      el.value = '';
      await prepareText(app, text, 'فایل محلی');
    },
    'upd-missing'(app, el) { if (app.ui.pendingUpdate) app.ui.pendingUpdate.missingMode = el.value; },
    'upd-cancel'(app) { app.ui.pendingUpdate = null; app.render(); app.toast('به‌روزرسانی لغو شد؛ کاتالوگ فعلی دست نخورد', 'ok'); },
    async 'upd-apply'(app) {
      const pu = app.ui.pendingUpdate; if (!pu || !pu.ok) return;
      if (pu.checksumMatch === false && !(await app.confirm('چک‌سام مطابق نیست', '<p>چک‌سام فایل با مانیفست مطابقت ندارد؛ ممکن است فایل خراب یا متفاوت باشد. باز هم اعمال شود؟</p>', 'اعمال', true))) return;
      if (pu.versionCheck.rollback && !(await app.confirm('نسخهٔ قدیمی‌تر', '<p>این کاتالوگ از نسخهٔ فعلی قدیمی‌تر است. اعمال شود؟</p>', 'اعمال', true))) return;
      if (pu.missingMode === 'remove' && pu.diff.missing.length && !(await app.confirm('حذف رکوردها', `<p>${U.faNum(pu.diff.missing.length)} رکورد حذف می‌شود. ادامه؟</p>`, 'حذف و اعمال', true))) return;
      const merged = Up.merge(app.data.rawCatalog, pu.catalog, { removeMissing: pu.missingMode === 'remove' });
      const summary = `${pu.origin}: ${pu.diff.added.length} جدید، ${pu.diff.changed.length} تغییر، ${pu.diff.missing.length} ${pu.missingMode === 'remove' ? 'حذف' : 'بازنشسته'}`;
      const prevCatalog = app.state.catalog;
      try {
        app.update((s) => { s.previousCatalog = { catalog: prevCatalog || null, version: app.data.catalogMeta.catalogVersion }; s.catalog = merged; s.updateHistory = (s.updateHistory || []).concat([historyEntry('به‌روزرسانی کاتالوگ', pu.catalog.catalogVersion, summary)]); }, { rebuild: true, render: false });
      } catch (e) {
        app.update((s) => { s.catalog = prevCatalog; }, { rebuild: true });
        app.toast('اعمال ناموفق بود؛ کاتالوگ قبلی برگردانده شد: ' + e.message, 'bad', 8000); return;
      }
      app.ui.pendingUpdate = null; app.render();
      app.toast('کاتالوگ به‌روز شد. ' + summary, 'ok', 7000);
    },
    'cat-export'(app) { app.download(`coffee-lab-catalog-${app.data.catalogMeta.catalogVersion}.json`, app.data.rawCatalog); },
    async 'cat-rollback'(app) {
      const prev = app.state.previousCatalog;
      if (!(await app.confirm('بازگشت کاتالوگ', `<p>کاتالوگ به نسخهٔ قبلی (<span class="ltr">${esc(prev.version)}</span>) برگردد؟ دادهٔ شخصی دست نمی‌خورد.</p>`, 'بازگشت'))) return;
      app.update((s) => { const cur = s.catalog; s.catalog = prev.catalog; s.previousCatalog = { catalog: cur, version: app.data.catalogMeta.catalogVersion }; s.updateHistory = (s.updateHistory || []).concat([historyEntry('بازگشت کاتالوگ', prev.version, 'بازگشت به نسخهٔ قبلی')]); }, { rebuild: true });
      app.toast('کاتالوگ قبلی بازگردانده شد', 'ok');
    },
    async 'cat-bundled'(app) {
      if (!(await app.confirm('کاتالوگ داخلی', '<p>کاتالوگ واردشده کنار گذاشته شود و کاتالوگ داخلی برنامه استفاده شود؟ (می‌توانید بعداً با «بازگشت به کاتالوگ قبلی» برگردید.)</p>', 'تأیید'))) return;
      app.update((s) => { s.previousCatalog = { catalog: s.catalog, version: app.data.catalogMeta.catalogVersion }; s.catalog = null; s.updateHistory = (s.updateHistory || []).concat([historyEntry('بازگشت به کاتالوگ داخلی', '', '')]); }, { rebuild: true });
    },
    'manifest-save'(app, form) {
      const raw = form.url.value.trim();
      if (raw && !U.safeUrl(raw)) { app.toast('نشانی معتبر http یا https وارد کنید', 'bad'); return; }
      app.update((s) => { s.settings.manifestUrl = raw; });
      app.toast(raw ? 'نشانی ذخیره شد' : 'نشانی پاک شد', 'ok');
    },
    async 'manifest-check'(app) {
      const url = app.state.settings.manifestUrl;
      const box = (html) => { app.ui.manifest = html; const el = document.getElementById('manifest-result'); if (el) el.innerHTML = html; };
      box('<p class="small">در حال بررسی…</p>');
      const r = await Up.fetchText(url);
      if (!r.ok) { box(`<div class="banner banner-bad"><span class="icon">✕</span><div class="small"><b>به‌روزرسانی ناموفق:</b> ${esc(r.error)}</div></div>`); return; }
      const parsed = CL.Validation.parseJson(r.text);
      const m = parsed.ok ? Up.validateManifest(parsed.value) : { ok: false, error: parsed.error };
      if (!m.ok) { box(`<div class="banner banner-bad"><span class="icon">✕</span><div class="small">مانیفست نامعتبر است: ${esc(m.error)}</div></div>`); return; }
      const v = m.value; const cmp = U.compareVersions(v.catalogVersion, app.data.catalogMeta.catalogVersion);
      app.ui.manifestValue = v;
      box(`<div class="banner ${cmp > 0 ? 'banner-ok' : 'banner-info'}"><span class="icon">${cmp > 0 ? '↑' : '='}</span><div class="small">
        ${cmp > 0 ? '<b>نسخهٔ جدیدتر موجود است.</b>' : cmp === 0 ? 'کاتالوگ شما به‌روز است.' : 'نسخهٔ مانیفست از نسخهٔ شما قدیمی‌تر است.'}<br>
        نسخه: <span class="ltr">${esc(v.catalogVersion)}</span> · تاریخ: ${esc(v.publishedAt)} · منبع: ${esc(v.source)}<br>${esc(v.summary)}<br><span class="url">${esc(v.catalogUrl)}</span>
        <div class="row" style="margin-top:8px"><button class="btn btn-sm" data-action="manifest-download">دریافت و پیش‌نمایش</button></div></div></div>`);
    },
    async 'manifest-download'(app) {
      const v = app.ui.manifestValue; if (!v) return;
      const r = await Up.fetchText(v.catalogUrl);
      if (!r.ok) { app.toast('دریافت کاتالوگ ناموفق: ' + r.error, 'bad', 9000); return; }
      await prepareText(app, r.text, 'به‌روزرسانی آنلاین: ' + v.source, v.checksum);
    },
    async 'wipe'(app) {
      if (!(await app.confirm('پاک کردن همهٔ داده‌ها', '<p><b>این کار برگشت‌پذیر نیست.</b> همهٔ داده‌های شخصی این مرورگر پاک می‌شود. اگر پشتیبان ندارید، انصراف دهید.</p>', 'پاک کردن همه', true))) return;
      app.ui.blendDraft = null; app.ui.blendDirty = false; app.ui.quiz = null;
      app.update(() => CL.Storage.defaultState(app.data.knowledge), { rebuild: true });
      app.toast('همهٔ داده‌های شخصی پاک شد', 'ok');
    },
  };
  CL.registerView('settings', { render, actions });
})(window);
