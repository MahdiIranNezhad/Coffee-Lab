/* Coffee Lab — Shopping list: buying sheets for chosen beans + text / file / print output + Google search. */
(function (root) {
  'use strict';
  const CL = root.CL; const U = CL.Util; const UI = CL.UI; const esc = U.escapeHtml; const S = CL.Shopping;

  function sheets(app) {
    const k = app.data.knowledge;
    const opts = { method: app.state.profile.method, city: app.state.settings.searchCity || '' };
    return (app.state.shoppingList || []).map((id) => app.data.productsById[id]).filter(Boolean).map((p) => S.buildSheet(p, k, opts));
  }

  function sheetCard(s, i) {
    const row = (k, v) => (v ? `<dt>${esc(k)}</dt><dd>${v}</dd>` : '');
    return `<article class="card shop-sheet">
      <div class="row-between"><div><span class="lab-label">#${U.toFaDigits(i + 1)}</span>
        <h3 style="margin:0"><a href="#/coffee/${encodeURIComponent(s.id)}">${esc(s.nameFa)}</a></h3>${s.nameEn ? `<div class="lab-label">${esc(s.nameEn)}</div>` : ''}</div>
        <div class="row no-print"><a class="btn btn-sm" href="${esc(s.searchUrl)}" target="_blank" rel="noopener noreferrer external">${CL.Art.icon('search')} یافتن فروشنده در گوگل</a>
          <button class="btn btn-sm btn-ghost" data-action="shop-move" data-i="${i}" data-d="-1" aria-label="بالا">▲</button><button class="btn btn-sm btn-ghost" data-action="shop-move" data-i="${i}" data-d="1" aria-label="پایین">▼</button>
          <button class="btn btn-sm btn-danger" data-action="toggle-shop" data-id="${esc(s.id)}">حذف</button></div></div>
      ${s.isReference ? '<p class="badge badge-warn">مرجع آموزشی؛ دسترسی خرید تأیید نشده</p>' : ''}
      <dl class="kv small" style="margin-top:8px">
        ${row('نام‌های دیگر', s.aliases.length ? esc(s.aliases.join(' / ')) : '')}
        ${row('گروه', esc(s.group || ''))}
        ${row('گونه', esc(s.species || ''))}
        ${row('خاستگاه', s.origin ? esc(s.origin) + (s.altitude ? ` <span class="muted">— ارتفاع ${esc(s.altitude)} متر</span>` : '') : '')}
        ${row('واریته', esc(s.variety || ''))}
        ${row('فرآوری', esc(s.process || ''))}
        ${row('برشت پیشنهادی', s.roast ? esc(s.roast.levels.join(' یا ')) + (s.roast.forMethod ? ` <span class="muted">(برای ${esc(s.roast.forMethod)})</span>` : '') : '')}
        ${row('نت‌های طعمی', s.notes.length ? esc(s.notes.join('، ')) : '')}
        ${row('حس کلی', s.taste.length ? s.taste.map((t) => esc(t.name + ': ' + t.level) + (t.estimated ? ' <span class="ev ev-model-estimate">تخمینی</span>' : '')).join(' · ') : '')}
        ${row('کافئین نسبی', esc(s.caffeine || ''))}
        ${row('مناسب برای', esc(s.methods.join('، ')))}
        ${row('با شیر', s.milk ? 'مناسب' : '')}
        ${row('استراحت پس از برشت', s.restDays ? `${U.faNum(s.restDays[0])} تا ${U.faNum(s.restDays[1])} روز` : '')}
        ${row('نکتهٔ خرید', esc(s.tips || ''))}
        ${row('دسترسی در بازار', esc(s.availability || ''))}
        ${row('جایگاه قیمتی تقریبی', esc(s.value || ''))}
      </dl></article>`;
  }

  function render(app) {
    const list = sheets(app);
    const missing = (app.state.shoppingList || []).length - list.length;
    const favCount = app.state.favorites.filter((id) => app.data.productsById[id]).length;
    return `${UI.pageHead('Shopping List', 'لیست خرید دانه', 'دانه‌هایی که می‌خواهید بخرید را اینجا جمع کنید. برای هر دانه نام‌های رایج، خاستگاه، فرآوری، برشت مناسب روش شما و نکتهٔ خرید آمده تا از فروشگاه محلی همان را بخواهید.')}
      <div class="card no-print"><div class="row">
        <button class="btn btn-primary" data-action="shop-copy" ${list.length ? '' : 'disabled'}>کپی متن لیست</button>
        <button class="btn" data-action="shop-download" ${list.length ? '' : 'disabled'}>دانلود فایل متنی</button>
        <button class="btn" data-action="shop-print" ${list.length ? '' : 'disabled'}>چاپ / ذخیرهٔ PDF</button>
        <span class="spacer"></span>
        <button class="btn btn-ghost" data-action="shop-add-top">افزودن ۵ پیشنهاد برتر</button>
        <button class="btn btn-ghost" data-action="shop-add-favs" ${favCount ? '' : 'disabled'}>افزودن علاقه‌مندی‌ها (${U.faNum(favCount)})</button>
        <button class="btn btn-danger" data-action="shop-clear" ${list.length ? '' : 'disabled'}>خالی کردن</button></div>
        <div class="row" style="margin-top:10px"><label class="small" for="shop-city">شهر برای جستجوی گوگل</label>
          <input id="shop-city" type="text" maxlength="40" value="${esc(app.state.settings.searchCity || '')}" data-action="shop-city" data-on="change" placeholder="مثلاً اصفهان (خالی = کل کشور)" style="max-width:220px">
          <span class="tiny muted">روش دم‌آوری فعلی شما برای پیشنهاد برشت: <b>${esc(UI.methodName(app.state.profile.method))}</b> (<a href="#/discover/profile">تغییر</a>)</span></div>
        ${app.state.blends.length ? `<div class="row" style="margin-top:10px"><span class="small">افزودن اجزای یک ترکیب ذخیره‌شده:</span>${app.state.blends.map((b) => `<button class="chip" data-action="shop-add-blend" data-id="${esc(b.id)}">${esc(b.name)}</button>`).join('')}</div>` : ''}
      </div>
      <div class="print-only"><h1>لیست خرید دانهٔ قهوه — قهوه‌سنج</h1><p>${esc(U.faDate(U.todayISO()))} · روش دم‌آوری: ${esc(UI.methodName(app.state.profile.method))}</p></div>
      ${missing > 0 ? `<p class="tiny muted">${U.faNum(missing)} مورد دیگر در کاتالوگ فعلی نیست و نمایش داده نمی‌شود.</p>` : ''}
      <div class="stack" style="margin-top:16px">${list.length ? list.map(sheetCard).join('')
        : UI.empty('لیست خرید خالی است', 'در کارت‌های کشف یا صفحهٔ جزئیات، دکمهٔ «لیست خرید» را بزنید، یا از دکمه‌های بالا پیشنهادهای برتر و علاقه‌مندی‌ها را اضافه کنید.', '<a class="btn" href="#/discover">رفتن به کشف</a>')}</div>
      <p class="tiny muted" style="margin-top:12px">اطلاعات راهنمای عمومی بر اساس منابع ثبت‌شده است، نه مشخصات یک بستهٔ خاص. «تخمینی» یعنی برنامه از روی برشت و طعم‌ها حدس زده است. جستجوی گوگل فقط با کلیک شما و در زبانهٔ جدید باز می‌شود.</p>`;
  }

  function text(app) {
    return S.toText(sheets(app), { date: U.faDate(U.todayISO()), method: UI.methodName(app.state.profile.method) });
  }
  function addIds(app, ids, label) {
    const cur = app.state.shoppingList || [];
    const add = ids.filter((id) => !cur.includes(id));
    app.update((s) => { s.shoppingList = cur.concat(add); });
    app.toast(add.length ? `${U.faNum(add.length)} مورد از ${label} اضافه شد` : 'همهٔ موارد از قبل در لیست بودند', 'ok');
  }

  const actions = {
    async 'shop-copy'(app) {
      const t = text(app);
      try { await navigator.clipboard.writeText(t); app.toast('متن لیست کپی شد', 'ok'); } catch (e) {
        app.showDialog('متن لیست خرید', `<p class="small muted">کپی خودکار ممکن نشد؛ متن را انتخاب و کپی کنید.</p><textarea readonly style="min-height:320px">${esc(t)}</textarea>`);
      }
    },
    'shop-download'(app) {
      const blob = new Blob(['﻿' + text(app)], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = `coffee-shopping-list-${U.todayISO()}.txt`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    },
    'shop-print'() { root.print(); },
    'shop-add-top'(app) { addIds(app, app.ranking().results.filter((r) => r.status === 'compatible').slice(0, 5).map((r) => r.id), 'پیشنهادهای برتر'); },
    'shop-add-favs'(app) { addIds(app, app.state.favorites.filter((id) => app.data.productsById[id]), 'علاقه‌مندی‌ها'); },
    'shop-add-blend'(app, el) {
      const b = app.state.blends.find((x) => x.id === el.dataset.id);
      if (b) addIds(app, b.components.map((c) => c.refId).filter((id) => app.data.productsById[id]), 'ترکیب «' + b.name + '»');
    },
    'shop-move'(app, el) {
      const i = Number(el.dataset.i); const j = i + Number(el.dataset.d);
      const list = (app.state.shoppingList || []).filter((id) => app.data.productsById[id]);
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      app.update((s) => { s.shoppingList = list; });
    },
    async 'shop-clear'(app) {
      if (!(await app.confirm('خالی کردن لیست خرید', '<p>همهٔ موارد لیست خرید برداشته شود؟</p>', 'خالی کن', true))) return;
      app.update((s) => { s.shoppingList = []; });
    },
    'shop-city'(app, el) { const v = el.value.trim().slice(0, 40); app.update((s) => { s.settings.searchCity = v; }); app.toast(v ? 'جستجوها با «' + v + '» انجام می‌شود' : 'جستجوها بدون نام شهر انجام می‌شود', 'ok'); },
  };

  CL.registerView('shopping', { render, actions });
})(window);
