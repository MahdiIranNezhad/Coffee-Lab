/* Coffee Lab — Equipment & Brewing (categorised by use; no machine model required). */
(function (root) {
  'use strict';
  const CL = root.CL; const UI = CL.UI; const esc = CL.Util.escapeHtml;

  const GROUPS = [
    ['اسپرسو و فشار', ['espresso-semi', 'espresso-super', 'espresso-lever', 'capsule', 'moka']],
    ['دمی و فیلتری', ['v60', 'chemex', 'kalita', 'drip-machine', 'siphon']],
    ['غوطه‌وری و سنتی', ['french-press', 'aeropress', 'cold-brew', 'turkish', 'phin']],
  ];

  function card(app, m) {
    const mine = app.state.profile.method === m.id;
    const roasts = (m.roastAffinity || []).map((r) => UI.label('roastLevel', r).split(' (')[0]).join('، ');
    return `<article class="card device">
      <div class="device-art">${CL.Art.device(m.icon, 'تصویر ' + m.fa)}</div>
      <div class="row-between"><h3 style="margin:0">${esc(m.fa)}</h3>${mine ? '<span class="badge badge-ok">روش من</span>' : ''}</div>
      <div class="lab-label">${esc(m.en)}</div>
      <p class="small">${esc(m.description)}</p>
      <dl class="kv small"><dt>معمولاً برجسته می‌کند</dt><dd>${esc(m.emphasizes)}</dd><dt>برشت رایج</dt><dd>${esc(m.roastTendency)}</dd><dt>سرو رایج</dt><dd>${esc(m.serving)}</dd><dt>تجهیزات پایه</dt><dd>${esc(m.equipment)}</dd>
        <dt>در پیشنهادها</dt><dd>${esc(roasts ? 'وقتی منبع روشی ذکر نکرده، دسته‌های با برشت ' + roasts + ' کمی امتیاز بیشتری می‌گیرند (قاعدهٔ عمومی).' : '—')}</dd></dl>
      ${mine ? '' : `<button class="btn btn-sm" data-action="eq-set" data-id="${m.id}">این روش من است</button>`}</article>`;
  }

  function render(app) {
    const k = app.data.knowledge;
    const byId = {}; k.methods.forEach((m) => { byId[m.id] = m; });
    return `${UI.pageHead('Equipment & Brewing', 'تجهیزات و روش‌های دم‌آوری', 'دسته‌بندی بر اساس کاربرد، نه مدل دستگاه. پیش‌فرض برنامه اسپرسوساز نیمه‌اتوماتیک خانگی است. گرایش‌ها کلی‌اند و تضمین طعم نیستند.')}
      <div class="banner banner-info"><span class="icon">ℹ</span><div class="small">این برنامه پارامترهای تخصصی عصاره‌گیری (دوز، زمان، فشار، دما) را لازم ندارد. انتخاب روش فقط در رتبه‌بندی پیشنهادها اثر می‌گذارد.</div></div>
      ${GROUPS.map(([title, ids]) => `<section style="margin-top:20px"><h2>${esc(title)}</h2><div class="grid grid-3">${ids.filter((id) => byId[id]).map((id) => card(app, byId[id])).join('')}</div></section>`).join('')}
      <section class="card" style="margin-top:20px"><h2>سبک‌های سرو</h2><div class="grid grid-3">${k.servings.map((s) => `<div><h3 class="small">${esc(s.fa)}</h3><p class="small muted">${esc(s.description)}</p></div>`).join('')}</div></section>`;
  }

  const actions = {
    'eq-set'(app, el) { app.setProfile(CL.TasteProfile.setField(app.state.profile, 'method', el.dataset.id)); app.toast('روش دم‌آوری شما: ' + UI.methodName(el.dataset.id), 'ok'); },
  };
  CL.registerView('equipment', { render, actions });
})(window);
