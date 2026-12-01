/* Coffee Lab — quick (10) and advanced (22) taste quiz with back / skip / review / partial completion. */
(function (root) {
  'use strict';
  const CL = root.CL; const U = CL.Util; const UI = CL.UI; const esc = U.escapeHtml; const Q = CL.Quiz;

  function current(app, mode) {
    let qz = app.ui.quiz;
    if (!qz || qz.mode !== mode) {
      const draft = app.state.quizDraft;
      qz = (draft && draft.mode === mode) ? { mode, index: draft.index || 0, answers: Object.assign({}, draft.answers), review: false, result: null }
        : { mode, index: 0, answers: {}, review: false, result: null };
      app.ui.quiz = qz;
    }
    return qz;
  }

  function saveDraft(app, qz) {
    app.update((s) => { s.quizDraft = { mode: qz.mode, index: qz.index, answers: qz.answers, at: U.nowISO() }; }, { render: false });
  }

  function chooser(app, tabs) {
    if (app.ui.quiz && app.ui.quiz.result) app.ui.quiz = null; // finished run: next visit starts fresh
    const draft = app.state.quizDraft;
    const runs = (app.state.profile.meta.quizRuns || []).slice().reverse();
    return `${UI.pageHead('Taste Quiz', 'آزمون ذائقه', 'سؤال‌های کوتاه با مقایسه‌های آشنا. هر سؤال را می‌توانید رد کنید یا بعداً تغییر دهید. نتایج فقط پیشنهاد اولیه‌اند و همه قابل ویرایش‌اند.')}
      ${tabs('quiz')}
      ${draft ? `<div class="banner banner-info"><span class="icon">↺</span><div>یک آزمون ${draft.mode === 'quick' ? 'سریع' : 'پیشرفته'} نیمه‌تمام دارید (${U.faNum(Object.keys(draft.answers || {}).length)} پاسخ). <a href="#/discover/quiz/${esc(draft.mode)}">ادامه دهید</a></div></div>` : ''}
      <div class="grid grid-2" style="margin-top:16px">
        <a class="card" href="#/discover/quiz/quick" style="text-decoration:none;color:inherit"><div class="eyebrow">۱۰ سؤال · حدود ۲ دقیقه</div><h2>آزمون سریع</h2><p class="muted">مهم‌ترین تصمیم‌ها: شکلاتی یا میوه‌ای، سبک یا سنگین، تلخی، شیرینی، سرو، کافئین و موقعیت.</p><span class="btn btn-primary">شروع</span></a>
        <a class="card" href="#/discover/quiz/advanced" style="text-decoration:none;color:inherit"><div class="eyebrow">۲۲ سؤال · حدود ۵ دقیقه</div><h2>آزمون پیشرفته</h2><p class="muted">همان ۱۰ سؤال به‌علاوهٔ نوع میوه، ادویه، دودی، خاکی، گیاهی، چای‌مانند، پس‌طعم، گسی، نرمی، شفافیت، فرآوری تجربی و روش دم‌آوری.</p><span class="btn">شروع</span></a>
      </div>
      ${runs.length ? `<section class="card" style="margin-top:16px"><h3>آزمون‌های قبلی</h3><ul class="small">${runs.map((r) => `<li>${r.mode === 'quick' ? 'سریع' : 'پیشرفته'} — ${U.faNum(r.answered)} از ${U.faNum(r.total)} پاسخ، کامل بودن ${U.faPercent(r.score)} — ${esc(U.faDate(r.at))}</li>`).join('')}</ul></section>` : ''}`;
  }

  function questionView(app, qz, qs) {
    const q = qs[qz.index];
    const a = qz.answers[q.id];
    const pct = Math.round(100 * qz.index / qs.length);
    return `<div class="card quiz-card">
      <div class="row-between"><span class="eyebrow">سؤال ${U.faNum(qz.index + 1)} از ${U.faNum(qs.length)} · ${qz.mode === 'quick' ? 'آزمون سریع' : 'آزمون پیشرفته'}</span><button class="link-btn small" data-action="quiz-review">مرور پاسخ‌ها</button></div>
      <div class="quiz-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${qs.length}" aria-valuenow="${qz.index}" aria-label="پیشرفت آزمون"><span style="width:${pct}%"></span></div>
      <h2 id="qtitle">${esc(q.text)}</h2>${q.hint ? `<p class="muted">${esc(q.hint)}</p>` : ''}
      <div class="quiz-options" role="group" aria-labelledby="qtitle">${q.options.map((o) => `<button type="button" class="quiz-option" data-action="quiz-answer" data-q="${esc(q.id)}" data-o="${esc(o.id)}" aria-pressed="${a === o.id}"><strong>${esc(o.label)}</strong>${o.example ? `<span>${esc(o.example)}</span>` : ''}</button>`).join('')}</div>
      <div class="row-between">
        <button class="btn" data-action="quiz-back" ${qz.index === 0 ? 'disabled' : ''}>→ قبلی</button>
        <div class="row"><button class="btn btn-ghost" data-action="quiz-skip">رد کردن</button>
        <button class="btn btn-primary" data-action="quiz-next">${qz.index === qs.length - 1 ? 'مرور و پایان' : 'بعدی ←'}</button></div>
      </div>
      ${a === 'skip' ? '<p class="tiny muted" style="margin-top:8px">این سؤال رد شده است.</p>' : ''}
    </div>`;
  }

  function reviewView(app, qz, qs) {
    const comp = Q.completeness(qs, qz.answers);
    return `<div class="card quiz-card"><h2>مرور پاسخ‌ها</h2>
      ${UI.meter('کامل بودن / قدرت تعیین پروفایل', comp.score, { conf: true })}
      <p class="small muted">${U.faNum(comp.answered)} از ${U.faNum(comp.total)} سؤال پاسخ داده شد؛ ${U.faNum(comp.constraining)} پاسخ ترجیح مشخصی ایجاد می‌کند. می‌توانید با پاسخ‌های ناقص هم ادامه دهید.</p>
      <table class="data"><tbody>${qs.map((q, i) => { const a = qz.answers[q.id]; const o = q.options.find((x) => x.id === a); return `<tr><td>${U.faNum(i + 1)}. ${esc(q.text)}</td><td>${o ? esc(o.label) : `<span class="muted">${a === 'skip' ? 'رد شد' : 'بی‌پاسخ'}</span>`}</td><td><button class="link-btn small" data-action="quiz-goto" data-i="${i}">تغییر</button></td></tr>`; }).join('')}</tbody></table>
      <div class="row" style="margin-top:14px"><button class="btn btn-primary" data-action="quiz-finish">ثبت در پروفایل</button><button class="btn" data-action="quiz-goto" data-i="0">بازگشت به سؤال‌ها</button><button class="btn btn-ghost" data-action="quiz-discard">کنار گذاشتن این آزمون</button></div>
      <p class="tiny muted">انتخاب‌هایی که قبلاً دستی در پروفایل تنظیم کرده‌اید بدون اجازهٔ شما بازنویسی نمی‌شوند.</p></div>`;
  }

  function resultView(app, qz) {
    const r = qz.result;
    const name = (x) => x.kind === 'family' ? UI.familyName(x.id) : x.kind === 'sensory' ? UI.attrName(x.id) : (UI.label('dims', x.kind) || x.kind);
    return `<div class="card quiz-card"><div class="eyebrow">نتیجهٔ آزمون</div><h2>پروفایل اولیهٔ شما ساخته شد</h2>
      ${UI.meter('کامل بودن', r.completeness.score, { conf: true })}
      <p class="small">${U.faNum(r.applied.length)} مورد از آزمون در پروفایل ثبت شد (با برچسب «از آزمون»). این‌ها استنباط‌اند، نه حقیقت قطعی؛ هر کدام را می‌توانید ویرایش کنید.</p>
      ${r.applied.length ? `<div class="chips">${r.applied.map((x) => `<span class="badge badge-info">${esc(name(x))}</span>`).join('')}</div>` : ''}
      ${r.skippedManual.length ? `<div class="banner banner-warn" style="margin-top:12px"><span class="icon">✋</span><div><b>${U.faNum(r.skippedManual.length)} مورد را دستی تنظیم کرده بودید و دست نخورد:</b> ${r.skippedManual.map((x) => esc(name(x))).join('، ')}.
        <div class="row" style="margin-top:8px"><button class="btn btn-sm" data-action="quiz-override">نتایج آزمون روی این موارد هم اعمال شود</button></div></div></div>` : ''}
      <div class="row" style="margin-top:16px"><a class="btn btn-primary" href="#/discover">دیدن پیشنهادها</a><a class="btn" href="#/discover/profile">بازبینی و ویرایش پروفایل</a>${qz.mode === 'quick' ? '<a class="btn btn-ghost" href="#/discover/quiz/advanced">ادامه با آزمون پیشرفته</a>' : ''}</div></div>`;
  }

  function render(app, params, tabs) {
    const mode = params[1];
    if (mode !== 'quick' && mode !== 'advanced') return chooser(app, tabs);
    const qz = current(app, mode);
    const qs = Q.questionsFor(app.data.knowledge, mode);
    let body;
    if (qz.result) body = resultView(app, qz);
    else if (qz.review || qz.index >= qs.length) body = reviewView(app, qz, qs);
    else body = questionView(app, qz, qs);
    return `${UI.pageHead('Taste Quiz', mode === 'quick' ? 'آزمون سریع' : 'آزمون پیشرفته', '')}${tabs('quiz')}${body}`;
  }

  function finish(app, override) {
    const qz = app.ui.quiz;
    const qs = Q.questionsFor(app.data.knowledge, qz.mode);
    // When overriding, re-apply on the profile as it was before the first finish (snapshot) so nothing is lost.
    const base = override && qz.baseProfile ? qz.baseProfile : app.state.profile;
    if (!override) qz.baseProfile = U.deepClone(app.state.profile);
    const res = Q.finishRun(base, qz.mode, qs, qz.answers, { overrideManual: !!override });
    if (override) res.skippedManual = [];
    qz.result = res;
    app.update((s) => { s.profile = res.profile; s.quizDraft = null; });
    app.toast('پروفایل به‌روز شد', 'ok');
  }

  const actions = {
    'quiz-answer'(app, el) {
      const qz = app.ui.quiz; const qs = Q.questionsFor(app.data.knowledge, qz.mode);
      qz.answers[el.dataset.q] = el.dataset.o;
      if (qz.index < qs.length) qz.index += 1;
      if (qz.index >= qs.length) qz.review = true;
      saveDraft(app, qz); app.render();
    },
    'quiz-skip'(app) {
      const qz = app.ui.quiz; const qs = Q.questionsFor(app.data.knowledge, qz.mode);
      const q = qs[qz.index]; if (!qz.answers[q.id]) qz.answers[q.id] = 'skip';
      qz.index += 1; if (qz.index >= qs.length) qz.review = true;
      saveDraft(app, qz); app.render();
    },
    'quiz-next'(app) {
      const qz = app.ui.quiz; const qs = Q.questionsFor(app.data.knowledge, qz.mode);
      qz.index += 1; if (qz.index >= qs.length) qz.review = true;
      saveDraft(app, qz); app.render();
    },
    'quiz-back'(app) { const qz = app.ui.quiz; qz.index = Math.max(0, qz.index - 1); qz.review = false; app.render(); },
    'quiz-review'(app) { app.ui.quiz.review = true; app.render(); },
    'quiz-goto'(app, el) { const qz = app.ui.quiz; qz.index = Number(el.dataset.i) || 0; qz.review = false; app.render(); },
    'quiz-finish'(app) { finish(app, false); },
    'quiz-override'(app) { finish(app, true); },
    async 'quiz-discard'(app) {
      if (!(await app.confirm('کنار گذاشتن آزمون', '<p>پاسخ‌های این آزمون پاک شود؟ پروفایل فعلی شما تغییری نمی‌کند.</p>', 'کنار بگذار', true))) return;
      app.ui.quiz = null; app.update((s) => { s.quizDraft = null; }, { render: false }); app.go('discover/quiz');
    },
  };

  CL.DiscoverParts = CL.DiscoverParts || {};
  CL.DiscoverParts.quiz = { render, actions };
})(window);
