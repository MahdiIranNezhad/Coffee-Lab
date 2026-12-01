/* Coffee Lab — Dashboard / Overview */
(function (root) {
  'use strict';
  const CL = root.CL; const U = CL.Util; const UI = CL.UI; const esc = U.escapeHtml;

  function render(app) {
    const st = app.state; const d = app.data;
    const sum = CL.TasteProfile.summarize(st.profile);
    const lastRun = (st.profile.meta.quizRuns || []).slice(-1)[0];
    const rank = app.ranking();
    const top = rank.results.filter((r) => r.status === 'compatible').slice(0, 3);
    const byStatus = {};
    d.products.forEach((p) => { byStatus[p.availability.status] = (byStatus[p.availability.status] || 0) + 1; });
    const isFresh = sum.activeCount === 0;

    const chipList = (ids, fn, cls) => ids.map((id) => `<span class="badge ${cls}">${esc(fn(id))}</span>`).join(' ');
    const profileBlock = isFresh
      ? `<p>هنوز پروفایل طعمی ندارید. با یک آزمون کوتاه ۱۰ سؤالی شروع کنید؛ همهٔ نتایج بعداً قابل ویرایش‌اند.</p>`
      : `<div class="stack small">
          ${sum.mustFamilies.length + sum.preferFamilies.length ? `<div class="row"><b>طعم‌های دلخواه:</b> ${chipList(sum.mustFamilies, UI.familyName, 'badge-info')} ${chipList(sum.preferFamilies, UI.familyName, 'badge-ok')}</div>` : ''}
          ${sum.avoidFamilies.length ? `<div class="row"><b>پرهیز:</b> ${chipList(sum.avoidFamilies, UI.familyName, 'badge-bad')}</div>` : ''}
          ${sum.preferSensory.length + sum.mustSensory.length ? `<div class="row"><b>ویژگی‌ها:</b> ${chipList(sum.mustSensory.concat(sum.preferSensory), (id) => UI.attrName(id) + ' ≈ ' + U.faNum(st.profile.sensory[id].target), 'badge-copper')}</div>` : ''}
          <div class="row muted tiny">روش: ${esc(UI.methodName(st.profile.method))} · فرم: ${esc(UI.label('formShort', st.profile.form))} · ${U.faNum(sum.manualCount)} انتخاب دستی</div>
        </div>`;

    return `
      <section class="card-hero">
        <div class="lab-label">COFFEE LAB · TASTE PROFILING · BLEND DESIGN</div>
        <h1 style="margin-top:6px">آزمایشگاه شخصی قهوهٔ شما</h1>
        <p class="muted" style="max-width:68ch">ذائقه‌تان را کشف کنید، دانه‌های عربیکا و روبوستای قابل‌دسترس در ایران را با دلیل و میزان اطمینان مقایسه کنید، ترکیب اختصاصی بسازید و برای خرید از فروشگاه محلی، لیست خرید با نام‌ها و مشخصات کافی بگیرید. همه‌چیز آفلاین و روی همین مرورگر است.</p>
        <div class="row" style="margin-top:12px">
          <a class="btn btn-primary" href="#/discover/quiz/quick">آزمون سریع (۱۰ سؤال)</a>
          <a class="btn" href="#/discover/quiz/advanced">آزمون پیشرفته (۲۲ سؤال)</a>
          <a class="btn btn-ghost" href="#/discover">کاوش دانه‌ها</a>
          <a class="btn btn-ghost" href="#/blend">استودیو ترکیب</a>
          <a class="btn btn-ghost" href="#/shopping">لیست خرید</a>
        </div>
      </section>

      <div class="grid grid-4" style="margin-top:16px">
        <div class="card stat"><span class="num">${U.faNum(d.products.filter((p) => !p.isCustom).length)}</span><span class="lbl">دستهٔ دانه در کاتالوگ</span></div>
        <a class="card stat" href="#/shopping" style="text-decoration:none;color:inherit"><span class="num">${U.faNum((st.shoppingList || []).length)}</span><span class="lbl">دانه در لیست خرید</span></a>
        <div class="card stat"><span class="num">${U.faNum(st.blends.length)}</span><span class="lbl">ترکیب ذخیره‌شده</span></div>
        <div class="card stat"><span class="num">${U.faNum(st.favorites.length)}</span><span class="lbl">علاقه‌مندی</span></div>
      </div>

      <div class="grid grid-2" style="margin-top:16px">
        <section class="card">
          <div class="row-between"><h2>پروفایل طعم من</h2><a class="btn btn-sm" href="#/discover/profile">ویرایش پروفایل</a></div>
          ${profileBlock}
          ${lastRun ? `<div style="margin-top:10px">${UI.meter('کامل بودن آخرین آزمون (' + (lastRun.mode === 'quick' ? 'سریع' : 'پیشرفته') + ')', lastRun.score, { conf: true })}<p class="tiny muted">${U.faNum(lastRun.answered)} از ${U.faNum(lastRun.total)} سؤال پاسخ داده شد · ${esc(U.faDate(lastRun.at))}</p></div>` : ''}
        </section>
        <section class="card">
          <h2>نمای کلی کاتالوگ</h2>
          <p class="small muted">نسخهٔ داده: <span class="ltr">${esc(d.catalogMeta.catalogVersion)}</span> · تاریخ بررسی منابع: ${esc(U.faDate(d.catalogMeta.asOf))} · منبع: ${d.catalogMeta.source === 'imported' ? 'کاتالوگ واردشده' : 'کاتالوگ داخلی'}</p>
          <div class="stack small">${Object.keys(byStatus).sort().map((s) => `<div class="row-between">${UI.availabilityBadge(s)}<b>${U.faNum(byStatus[s])}</b></div>`).join('')}</div>
          <p class="tiny muted" style="margin-top:8px">«فهرست‌شده آنلاین» به معنی موجود بودن لحظه‌ای نیست. وضعیت‌ها بر اساس شواهد تاریخ‌دار هستند.</p>
        </section>
      </div>

      <section style="margin-top:20px">
        <div class="row-between"><h2>بهترین پیشنهادهای فعلی</h2><a class="btn btn-sm" href="#/discover">همهٔ نتایج</a></div>
        ${isFresh ? '<p class="muted small">با تکمیل پروفایل، پیشنهادها شخصی می‌شوند. فعلاً فقط روش دم‌آوری پیش‌فرض (اسپرسو) و دسترسی در نظر گرفته شده است.</p>' : ''}
        ${top.length ? `<div class="grid grid-3">${top.map((r) => UI.coffeeCard(d.productsById[r.id], r, { why: false })).join('')}</div>`
          : UI.empty('پیشنهاد سازگاری یافت نشد', 'هیچ دسته‌ای با همهٔ شروط قطعی شما سازگار نیست. در بخش کشف، فیلترهای متعارض را بازبینی کنید.', '<a class="btn" href="#/discover">بازبینی فیلترها</a>')}
      </section>

      <div class="grid grid-2" style="margin-top:20px">
        <section class="card"><h2>علاقه‌مندی‌ها</h2>${listLinks(app, st.favorites, 'هنوز علاقه‌مندی ندارید. روی ♥ کارت دانه‌ها بزنید تا اینجا جمع شوند.')}</section>
        <section class="card"><h2>اخیراً دیده‌شده</h2>${listLinks(app, st.recent || [], 'هنوز صفحهٔ جزئیاتی را باز نکرده‌اید.')}</section>
      </div>
      <p class="tiny muted" style="margin-top:20px">حریم خصوصی: هیچ حساب کاربری، آمار یا ارسال خودکار داده‌ای وجود ندارد. داده‌های شخصی در حافظهٔ مرورگر ذخیره می‌شوند و با پاک کردن دادهٔ مرورگر یا باز کردن برنامه از مسیر دیگر ممکن است دیده نشوند؛ از «تنظیمات و داده» پشتیبان بگیرید.</p>`;
  }

  function listLinks(app, ids, emptyText) {
    const items = ids.map((id) => app.data.productsById[id]).filter(Boolean).slice(0, 8);
    if (!items.length) return `<p class="muted small">${esc(emptyText)}</p>`;
    return '<ul class="small">' + items.map((p) => `<li><a href="#/coffee/${encodeURIComponent(p.id)}">${esc(UI.productName(p))}</a> <span class="muted tiny">${esc(UI.originText(p))}</span></li>`).join('') + '</ul>';
  }

  CL.registerView('dashboard', { render });
})(window);
