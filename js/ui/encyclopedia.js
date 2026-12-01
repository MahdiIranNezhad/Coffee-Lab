/* Coffee Lab — Sensory Encyclopedia with an original, navigable flavor wheel. */
(function (root) {
  'use strict';
  const CL = root.CL; const U = CL.Util; const UI = CL.UI; const esc = U.escapeHtml;
  const TABS = [['wheel', 'چرخ طعم'], ['families', 'خانواده‌های طعم'], ['attributes', 'ویژگی‌های حسی'], ['compare', 'تفاوت‌های مهم'], ['species', 'گونه‌ها'], ['process', 'فرآوری'], ['roast', 'سطح برشت'], ['glossary', 'واژه‌نامه']];

  function polar(cx, cy, r, a) { return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
  function arc(cx, cy, r0, r1, a0, a1) {
    const [x0, y0] = polar(cx, cy, r1, a0); const [x1, y1] = polar(cx, cy, r1, a1);
    const [x2, y2] = polar(cx, cy, r0, a1); const [x3, y3] = polar(cx, cy, r0, a0);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r1} ${r1} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} L${x2.toFixed(2)} ${y2.toFixed(2)} A${r0} ${r0} 0 ${large} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z`;
  }

  function textColor(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    const r = (n >> 16) & 255; const g = (n >> 8) & 255; const b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.5 ? '#f3e9dc' : '#160f0b';
  }

  function wheel(app) {
    const fams = app.data.knowledge.flavorFamilies;
    const sel = app.ui.ency.selected;
    const n = fams.length; const step = (Math.PI * 2) / n; const cx = 200; const cy = 200;
    const segs = fams.map((f, i) => {
      const a0 = -Math.PI / 2 + i * step; const a1 = a0 + step;
      const mid = (a0 + a1) / 2; const [tx, ty] = polar(cx, cy, 138, mid);
      let rot = (mid * 180) / Math.PI; if (rot > 90 || rot < -90) rot += 180;
      const st = app.state.profile.families[f.id].state;
      const mark = st === 'prefer' ? '♥ ' : st === 'must' ? '★ ' : st === 'avoid' ? '✕ ' : '';
      return `<path d="${arc(cx, cy, 70, 196, a0 + 0.004, a1 - 0.004)}" fill="${esc(f.color)}" class="${sel === f.id ? 'sel' : ''}" tabindex="0" role="button" aria-pressed="${sel === f.id}" aria-label="${esc(f.fa)}${mark ? '، در پروفایل: ' + esc(UI.label('states', st)) : ''}" data-action="ency-pick" data-id="${f.id}"></path>
        <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" font-size="11.5" text-anchor="middle" dominant-baseline="middle" style="fill:${textColor(f.color)}" transform="rotate(${rot.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})">${esc(mark + (f.short || f.fa))}</text>`;
    }).join('');
    return `<div class="wheel"><svg viewBox="0 0 400 400" role="group" aria-label="چرخ خانواده‌های طعم؛ برای توضیح، یک بخش را انتخاب کنید">${segs}
      <circle cx="200" cy="200" r="66" fill="#1c1511" stroke="rgba(243,233,220,.2)"/><text x="200" y="192" text-anchor="middle" font-size="15" style="fill:#efe3d0">چرخ طعم</text><text x="200" y="214" text-anchor="middle" font-size="10" style="fill:#9c8a77">${U.toFaDigits(n)} خانواده</text></svg></div>`;
  }

  function familyDetail(app, f) {
    if (!f) return `<div class="card"><h2>یک بخش از چرخ را انتخاب کنید</h2><p class="muted">با کلیک یا کلید Enter روی هر بخش، توضیح ساده، مثال‌های آشنا و تفاوت با طعم‌های نزدیک را می‌بینید و می‌توانید مستقیماً آن را به پروفایل خود اضافه کنید.</p>
      <p class="small">علامت‌ها روی چرخ: ♥ ترجیح، ★ الزامی، ✕ پرهیز.</p></div>`;
    const st = app.state.profile.families[f.id];
    const count = app.data.products.filter((p) => p.flavorFamilies.includes(f.id)).length;
    return `<article class="card"><div class="row"><span class="swatch" style="background:${esc(f.color)};width:18px;height:18px"></span><h2 style="margin:0">${esc(f.fa)}</h2><span class="lab-label">${esc(f.en)}</span></div>
      <p style="margin-top:10px">${esc(f.description)}</p>
      <h3 class="small">مثال‌های آشنا</h3><div class="chips">${f.examples.map((e) => `<span class="note-chip">${esc(e)}</span>`).join('')}</div>
      <div class="banner banner-info" style="margin-top:12px"><span class="icon">⇄</span><div class="small">${esc(f.clarification)}</div></div>
      <p class="tiny muted" style="margin-top:8px">توصیف‌های طعمی تشبیه‌اند و لزوماً به معنی افزودن آن ماده نیستند.</p>
      <h3 class="small" style="margin-top:12px">در پروفایل من ${UI.provenance(st.source)}</h3>${UI.stateSeg(f.fa, st.state, `data-action="ency-set-family" data-id="${f.id}"`)}
      <p class="small" style="margin-top:12px">${U.faNum(count)} دسته در کاتالوگ این طعم را در یادداشت‌های منبع دارند. <a href="#/discover" data-action="ency-search" data-q="${esc(f.fa)}">دیدن در کشف</a></p></article>`;
  }

  function tabBody(app) {
    const k = app.data.knowledge; const t = app.ui.ency.tab;
    if (t === 'wheel') return `<div class="wheel-wrap">${wheel(app)}${familyDetail(app, k.flavorFamilies.find((f) => f.id === app.ui.ency.selected))}</div>`;
    if (t === 'families') return `<div class="grid grid-auto">${k.flavorFamilies.map((f) => `<article class="card card-tight"><div class="row"><span class="swatch" style="background:${esc(f.color)}"></span><h3 style="margin:0">${esc(f.fa)}</h3><span class="lab-label">${esc(f.en)}</span></div>
      <p class="small">${esc(f.description)}</p><div class="chips">${f.examples.map((e) => `<span class="note-chip">${esc(e)}</span>`).join('')}</div><p class="tiny muted" style="margin-top:6px">${esc(f.clarification)}</p>
      ${UI.stateSeg(f.fa, app.state.profile.families[f.id].state, `data-action="ency-set-family" data-id="${f.id}"`)}</article>`).join('')}</div>`;
    if (t === 'attributes') return `<p class="small muted">مقیاس ۰ تا ۱۰: ۰ یعنی تقریباً حس نمی‌شود و ۱۰ یعنی بسیار شدید. محصولات معمولاً با <b>بازه</b> توصیف می‌شوند، نه یک عدد دقیق.</p>
      <div class="grid grid-auto">${k.sensoryAttributes.map((a) => `<article class="card card-tight"><h3>${esc(a.fa)} <span class="lab-label">${esc(a.en)}</span></h3><p class="small">${esc(a.description)}</p>
      <ul class="tiny muted"><li>${esc(a.scale.low)}</li><li>${esc(a.scale.mid)}</li><li>${esc(a.scale.high)}</li></ul>
      ${UI.stateSeg(a.fa, app.state.profile.sensory[a.id].state, `data-action="ency-set-sensory" data-id="${a.id}"`)}</article>`).join('')}</div>`;
    if (t === 'compare') return `<div class="grid grid-2">${k.comparisons.map((c) => `<article class="card"><h3>${esc(c.title)}</h3><p class="small">${esc(c.text)}</p></article>`).join('')}</div>`;
    if (t === 'species') return `<div class="grid grid-2">${k.species.map((s) => `<article class="card"><h3>${esc(s.fa)} <span class="lab-label">${esc(s.en)}</span></h3><dl class="kv small"><dt>کافئین</dt><dd>${esc(s.caffeine)}</dd><dt>گرایش طعمی</dt><dd>${esc(s.sensory)}</dd><dt>کاربرد رایج</dt><dd>${esc(s.uses)}</dd></dl><p class="tiny muted" style="margin-top:8px">${esc(s.note)}</p></article>`).join('')}</div>
      <p class="small muted" style="margin-top:12px">گونه به‌تنهایی طعم یا کیفیت را تضمین نمی‌کند.</p>`;
    if (t === 'process') return `<div class="grid grid-2">${k.processes.map((p) => `<article class="card"><h3>${esc(p.fa)} <span class="lab-label">${esc(p.en)}</span></h3><p class="small">${esc(p.description)}</p><p class="small"><b>گرایش رایج:</b> ${esc(p.tendencies)}</p></article>`).join('')}</div>
      <p class="small muted" style="margin-top:12px">این گرایش‌ها قانون قطعی نیستند؛ واریته، تولیدکننده، کنترل تخمیر، خشک کردن، برشت و دم‌آوری همه نتیجه را تغییر می‌دهند.</p>`;
    if (t === 'roast') return `<div class="stack">${k.roastLevels.map((r) => `<article class="card card-tight row"><span class="swatch" style="background:${esc(r.color)};width:40px;height:40px;border-radius:10px"></span><div style="flex:1;min-width:200px"><h3 style="margin:0">${esc(r.fa)} <span class="lab-label">${esc(r.en)}</span></h3><p class="small" style="margin:0">${esc(r.description)}</p></div></article>`).join('')}</div>
      <div class="banner banner-warn" style="margin-top:12px"><span class="icon">!</span><div class="small">${esc(k.roastNote)}</div></div>`;
    if (t === 'glossary') return `<dl class="kv">${k.glossary.map((g) => `<dt><b>${esc(g.term)}</b><br><span class="lab-label">${esc(g.en)}</span></dt><dd>${esc(g.text)}</dd>`).join('')}</dl>`;
    return '';
  }

  function render(app) {
    return `${UI.pageHead('Sensory Encyclopedia', 'دانشنامهٔ حسی', 'زبان طعم قهوه به زبان ساده: هر اصطلاح با مثال آشنا، و تفاوت اصطلاحاتی که معمولاً با هم اشتباه گرفته می‌شوند.')}
      <div class="tabs" role="tablist" aria-label="بخش‌های دانشنامه">${TABS.map(([id, n]) => `<button role="tab" aria-selected="${app.ui.ency.tab === id}" data-action="ency-tab" data-tab="${id}">${n}</button>`).join('')}</div>
      <div role="tabpanel">${tabBody(app)}</div>`;
  }

  function afterRender(app, el) {
    el.querySelectorAll('.wheel path[data-action]').forEach((p) => p.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); app.ui.ency.selected = p.dataset.id; app.render(); const again = document.querySelector(`.wheel path[data-id="${p.dataset.id}"]`); if (again) again.focus(); }
    }));
  }

  const actions = {
    'ency-tab'(app, el) { app.ui.ency.tab = el.dataset.tab; app.render(); },
    'ency-pick'(app, el) { app.ui.ency.selected = el.dataset.id; app.render(); },
    'ency-set-family'(app, el) { app.setProfile(CL.TasteProfile.setFamily(app.state.profile, el.dataset.id, el.dataset.value, 'manual')); app.toast('پروفایل به‌روز شد: ' + UI.familyName(el.dataset.id) + ' ← ' + UI.label('states', el.dataset.value), 'ok'); },
    'ency-set-sensory'(app, el) { app.setProfile(CL.TasteProfile.setSensory(app.state.profile, el.dataset.id, { state: el.dataset.value }, 'manual')); app.toast('پروفایل به‌روز شد؛ شدت هدف را در «پروفایل طعم» تنظیم کنید.', 'ok'); },
    'ency-search'(app, el, e) { e.preventDefault(); app.ui.explorer.search = el.dataset.q; app.go('discover'); },
  };

  CL.registerView('encyclopedia', { render, afterRender, actions });
})(window);
