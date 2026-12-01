/* Coffee Lab — application shell: state, persistence, routing, event delegation, toasts, dialogs. */
(function (root) {
  'use strict';
  const CL = root.CL;
  const U = CL.Util;

  const NAV = [
    { route: 'dashboard', title: 'داشبورد', icon: 'dashboard', mobile: true },
    { route: 'discover', title: 'کشف و پیشنهاد', icon: 'discover', mobile: true },
    { route: 'blend', title: 'استودیو ترکیب', icon: 'blend', mobile: true },
    { route: 'encyclopedia', title: 'دانشنامهٔ حسی', icon: 'encyclopedia', mobile: true },
    { route: 'equipment', title: 'تجهیزات و دم‌آوری', icon: 'equipment' },
    { route: 'shopping', title: 'لیست خرید', icon: 'cart' },
    { route: 'collection', title: 'مجموعهٔ من', icon: 'collection' },
    { route: 'settings', title: 'تنظیمات و داده', icon: 'settings' },
  ];

  function storageAdapter() {
    try {
      const k = '__cl_probe__';
      root.localStorage.setItem(k, '1'); root.localStorage.removeItem(k);
      return { adapter: root.localStorage, persistent: true };
    } catch (e) { return { adapter: CL.Storage.memoryAdapter(), persistent: false }; }
  }

  const App = {
    state: null,
    data: null,
    ui: { route: 'dashboard', params: [], explorer: { search: '', showConflicts: false, limit: 24 }, blendDraft: null, blendDirty: false, quiz: null, ency: { tab: 'wheel', selected: null }, pendingUpdate: null },
    storage: null,
    persistent: true,
    views: {},
    _rankCache: null,

    init() {
      const bundle = root.COFFEE_LAB_DATA;
      const s = storageAdapter();
      this.storage = s.adapter; this.persistent = s.persistent;
      if (!bundle || !bundle.knowledge) { this.fatal('فایل دادهٔ برنامه (js/catalog-data.js) پیدا نشد یا خراب است. اسکریپت build را اجرا کنید.'); return; }
      const loaded = CL.Storage.load(this.storage, bundle.knowledge);
      this.state = loaded.state;
      this.bundle = bundle;
      this.rebuildData();
      this.renderShell();
      root.addEventListener('hashchange', () => this.route());
      document.addEventListener('click', (e) => this.onEvent(e, 'click'));
      document.addEventListener('change', (e) => this.onEvent(e, 'change'));
      document.addEventListener('input', (e) => this.onEvent(e, 'input'));
      document.addEventListener('submit', (e) => this.onEvent(e, 'submit'));
      document.addEventListener('keydown', (e) => this.onKey(e));
      root.addEventListener('beforeunload', (e) => { if (this.ui.blendDirty) { e.preventDefault(); e.returnValue = ''; } });
      this.route();
      if (loaded.error) this.toast(loaded.error, 'bad', 9000);
      if (loaded.notes && loaded.notes.length) this.toast(loaded.notes.join(' '), 'ok');
      if (!this.persistent) this.toast('حافظهٔ مرورگر در دسترس نیست؛ تغییرات فقط تا بستن صفحه می‌ماند. حتماً پشتیبان بگیرید.', 'bad', 10000);
      if (this.data.report.errors.length) console.warn('Coffee Lab data issues:', this.data.report.errors);
    },

    fatal(msg) {
      document.getElementById('app').innerHTML = `<div class="main"><div class="banner banner-bad"><span class="icon">⚠</span><div><h2>برنامه بارگذاری نشد</h2><p>${U.escapeHtml(msg)}</p></div></div></div>`;
    },

    rebuildData() {
      const d = CL.DataLoader.buildDataset(this.bundle, this.state);
      if (!d.ok) { this.fatal(d.fatal); return; }
      this.data = d;
      this._rankCache = null;
    },

    /** Mutate personal state and persist. mutator receives a draft clone and may return a new state. */
    update(mutator, opts) {
      const o = Object.assign({ save: true, render: true, rebuild: false }, opts || {});
      const draft = U.deepClone(this.state);
      const next = mutator(draft) || draft;
      this.state = next;
      this._rankCache = null;
      if (o.rebuild) this.rebuildData();
      if (o.save) {
        const r = CL.Storage.save(this.storage, this.state);
        if (!r.ok) this.toast(r.error, 'bad', 8000);
      }
      if (o.render) this.render();
      return this.state;
    },

    setProfile(profile, opts) { return this.update((s) => { s.profile = profile; }, opts); },

    /** Cached ranking for the current profile. */
    ranking() {
      if (!this._rankCache) this._rankCache = CL.Recommend.rank(this.data.products, this.state.profile, this.data.knowledge);
      return this._rankCache;
    },

    // ---------- routing ----------
    route() {
      const hash = (root.location.hash || '#/dashboard').replace(/^#\/?/, '');
      const parts = hash.split('/').map((p) => { try { return decodeURIComponent(p); } catch (e) { return p; } });
      const name = parts[0] || 'dashboard';
      const viewName = name === 'coffee' ? 'coffee' : name;
      if (this.ui.blendDirty && this.ui.route === 'blend' && viewName !== 'blend') {
        this.toast('ترکیب در حال ویرایش ذخیره نشده است؛ پیش‌نویس آن در استودیو ترکیب نگه داشته شد.', 'ok');
      }
      this.ui.route = this.views[viewName] ? viewName : 'dashboard';
      this.ui.params = parts.slice(1);
      if (viewName === 'coffee' && parts[1]) this.trackRecent(parts[1]);
      this.render();
      const main = document.getElementById('main');
      if (main) { main.focus({ preventScroll: true }); root.scrollTo(0, 0); }
    },

    go(path) { root.location.hash = '#/' + path; },

    trackRecent(id) {
      if (!this.data.productsById[id]) return;
      const recent = [id].concat((this.state.recent || []).filter((x) => x !== id)).slice(0, 12);
      this.state.recent = recent;
      CL.Storage.save(this.storage, this.state);
    },

    renderShell() {
      const nav = NAV.map((n) => `<a href="#/${n.route}" data-route="${n.route}">${CL.Art.icon(n.icon)}<span>${n.title}</span></a>`).join('');
      const mobile = NAV.filter((n) => n.mobile).map((n) => `<a href="#/${n.route}" data-route="${n.route}">${CL.Art.icon(n.icon)}<span>${n.title.split(' ')[0]}</span></a>`).join('')
        + `<button type="button" data-action="toggle-drawer" aria-expanded="false" aria-controls="drawer">${CL.Art.icon('more')}<span>بیشتر</span></button>`;
      const drawer = NAV.filter((n) => !n.mobile).map((n) => `<a href="#/${n.route}" data-route="${n.route}" data-action="close-drawer">${CL.Art.icon(n.icon)}${n.title}</a>`).join('');
      document.getElementById('app').innerHTML = `
        <a class="skip-link" href="#main">پرش به محتوا</a>
        <div class="app">
          <aside class="sidebar" aria-label="ناوبری اصلی">
            <a class="brand" href="#/dashboard">${CL.Art.brandMark()}<span><span class="brand-name">قهوه‌سنج</span><br><span class="brand-sub">آزمایشگاه شخصی قهوه</span></span></a>
            <nav class="nav">${nav}</nav>
            <div class="sidebar-foot">آفلاین · داده‌ها فقط روی همین مرورگر<br><span class="lab-label">COFFEE LAB · PERSONAL</span></div>
          </aside>
          <main class="main" id="main" tabindex="-1"><div id="view"></div></main>
        </div>
        <nav class="bottom-nav" aria-label="ناوبری موبایل">${mobile}</nav>
        <div class="mobile-drawer" id="drawer" hidden>${drawer}</div>
        <div class="toast-region" role="status" aria-live="polite" id="toasts"></div>
        <dialog id="dialog" aria-labelledby="dialog-title"></dialog>`;
    },

    render() {
      const view = this.views[this.ui.route];
      const el = document.getElementById('view');
      if (!el || !view) return;
      const active = this.ui.route === 'coffee' ? 'discover' : this.ui.route;
      document.querySelectorAll('[data-route]').forEach((a) => {
        if (a.dataset.route === active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      // preserve focus on re-render when possible
      const focused = document.activeElement;
      const focusKey = focused && focused.dataset && focused.dataset.focuskey;
      const selStart = focused && 'selectionStart' in focused ? focused.selectionStart : null;
      let html;
      try { html = view.render(this, this.ui.params); } catch (e) {
        console.error(e);
        html = `<div class="banner banner-bad"><span class="icon">⚠</span><div>خطا در نمایش این بخش: ${U.escapeHtml(e.message)}. داده‌های شما دست نخورده است.</div></div>`;
      }
      // keep the scroll position of independently scrolling regions (e.g. the filter panel) across re-renders
      const kept = {};
      el.querySelectorAll('[data-keep-scroll][id]').forEach((n) => { kept[n.id] = n.scrollTop; });
      el.innerHTML = `<div class="view">${html}</div>`;
      Object.keys(kept).forEach((id) => { const n = document.getElementById(id); if (n) n.scrollTop = kept[id]; });
      document.title = 'قهوه‌سنج — ' + ((NAV.find((n) => n.route === active) || {}).title || 'قهوه');
      if (view.afterRender) view.afterRender(this, el, this.ui.params);
      if (focusKey) {
        const again = el.querySelector(`[data-focuskey="${CSS.escape(focusKey)}"]`);
        if (again) { again.focus(); if (selStart !== null && again.setSelectionRange) { try { again.setSelectionRange(selStart, selStart); } catch (e) { /* ignore */ } } }
      }
    },

    // ---------- events ----------
    onEvent(e, type) {
      const t = e.target.closest('[data-action]');
      if (!t) return;
      const name = t.dataset.action;
      const on = t.dataset.on || (t.tagName === 'FORM' ? 'submit' : (['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName) ? (t.type === 'checkbox' || t.type === 'radio' || t.tagName === 'SELECT' || t.type === 'file' ? 'change' : 'input') : 'click'));
      if (on !== type) return;
      const view = this.views[this.ui.route];
      const handler = (view && view.actions && view.actions[name]) || this.globalActions[name];
      if (!handler) return;
      if (type === 'submit' || (type === 'click' && t.tagName === 'A' && t.getAttribute('href') === '#')) e.preventDefault();
      try { handler.call(this, this, t, e); } catch (err) { console.error(err); this.toast(err.message || 'خطای ناشناخته', 'bad'); }
    },

    onKey(e) {
      if (e.key === 'Escape') { const d = document.getElementById('drawer'); if (d && !d.hidden) this.globalActions['close-drawer'].call(this, this); }
    },

    globalActions: {
      'toggle-fav'(app, el) {
        const id = el.dataset.id;
        const on = app.state.favorites.includes(id);
        app.update((s) => { s.favorites = on ? s.favorites.filter((x) => x !== id) : s.favorites.concat([id]); });
        app.toast(on ? 'از علاقه‌مندی‌ها حذف شد' : 'به علاقه‌مندی‌ها اضافه شد', 'ok');
      },
      'add-to-blend'(app, el) {
        const p = app.data.productsById[el.dataset.id];
        if (!p) return;
        let draft = app.ui.blendDraft || CL.Blend.createBlend(p.forms.includes('roasted') ? 'roasted' : 'green');
        // An empty draft simply adopts the record's form; a non-empty one must stay single-form.
        if (!draft.components.length && !p.forms.includes(draft.form)) draft = Object.assign({}, draft, { form: p.forms[0] });
        const check = CL.Blend.canAdd(draft, p);
        if (!check.ok) { app.toast(check.reason + ' — ترکیب فعلی را در استودیو ببینید.', 'bad', 6000); return; }
        app.ui.blendDraft = CL.Blend.normalize(CL.Blend.addComponent(draft, p, 100 / (draft.components.length + 1)));
        app.ui.blendDirty = true;
        app.toast(`«${CL.UI.productName(p)}» به ترکیب در حال ساخت اضافه شد (سهم‌ها به نسبت مساوی تنظیم شد؛ در استودیو تغییر دهید).`, 'ok');
        app.render();
      },
      'toggle-shop'(app, el) {
        const id = el.dataset.id;
        const on = (app.state.shoppingList || []).includes(id);
        app.update((s) => { s.shoppingList = on ? s.shoppingList.filter((x) => x !== id) : (s.shoppingList || []).concat([id]); });
        app.toast(on ? 'از لیست خرید حذف شد' : 'به لیست خرید اضافه شد', 'ok');
      },
      'toggle-drawer'(app, el) {
        const d = document.getElementById('drawer');
        d.hidden = !d.hidden; el.setAttribute('aria-expanded', String(!d.hidden));
        if (!d.hidden) { const first = d.querySelector('a'); if (first) first.focus(); }
      },
      'close-drawer'() {
        const d = document.getElementById('drawer'); if (d) d.hidden = true;
        const b = document.querySelector('[data-action="toggle-drawer"]'); if (b) b.setAttribute('aria-expanded', 'false');
      },
      'dialog-close'() { const d = document.getElementById('dialog'); if (d.open) d.close(); },
      'go'(app, el) { app.go(el.dataset.to); },
    },

    // ---------- feedback ----------
    toast(msg, kind, ms) {
      const region = document.getElementById('toasts');
      if (!region) return;
      const t = document.createElement('div');
      t.className = 'toast ' + (kind === 'bad' ? 'toast-bad' : 'toast-ok');
      t.textContent = msg;
      region.appendChild(t);
      setTimeout(() => t.remove(), ms || 4200);
    },

    /** Promise-based confirm dialog. */
    confirm(title, bodyHtml, okText, danger) {
      return new Promise((resolve) => {
        const d = document.getElementById('dialog');
        d.innerHTML = `<form method="dialog"><div class="dialog-body"><h2 id="dialog-title">${U.escapeHtml(title)}</h2>${bodyHtml}</div>
          <div class="dialog-foot"><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" value="ok">${U.escapeHtml(okText || 'تأیید')}</button><button class="btn btn-ghost" value="cancel">انصراف</button></div></form>`;
        const onClose = () => { d.removeEventListener('close', onClose); resolve(d.returnValue === 'ok'); };
        d.addEventListener('close', onClose);
        d.returnValue = 'cancel';
        d.showModal();
      });
    },

    showDialog(title, bodyHtml) {
      const d = document.getElementById('dialog');
      d.innerHTML = `<div class="dialog-body"><h2 id="dialog-title">${U.escapeHtml(title)}</h2>${bodyHtml}</div><div class="dialog-foot"><button class="btn" data-action="dialog-close">بستن</button></div>`;
      d.showModal();
    },

    download(filename, obj) {
      const blob = new Blob([typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    },

    readFile(input) {
      return new Promise((resolve, reject) => {
        const f = input.files && input.files[0];
        if (!f) { reject(new Error('فایلی انتخاب نشد')); return; }
        if (f.size > 20 * 1024 * 1024) { reject(new Error('فایل بیش از ۲۰ مگابایت است')); return; }
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(new Error('خواندن فایل ناموفق بود'));
        r.readAsText(f, 'utf-8');
      });
    },
  };

  CL.App = App;
  CL.registerView = (name, view) => { App.views[name] = view; };
  document.addEventListener('DOMContentLoaded', () => App.init());
})(window);
