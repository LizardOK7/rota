/* Starts the app, switches sections, and handles every click and shortcut. */
var Main = (() => {
  const { $, esc, icon, n0 } = UI;
  const NAV = [['today', T('Today')], ['food', T('Food')], ['train', T('Train')], ['targets', T('Targets')], ['progress', T('Progress')], ['learn', T('Learn')], ['you', T('More')], ['help', T('Help')]];
  let view = 'today', date = UI.today(), running = false, seenDay = UI.today();

  /* Past days keep the target they had at the time */
  function targetsFor(d) {
    const p = Store.get('profile') || {}, live = Calc.targets(p);
    if (live.mode === 'none') return live;
    const log = Store.all('target').filter(t => t.date <= d).sort((a, b) => a.date < b.date ? 1 : -1)[0];
    return d < UI.today() && log && log.mode === 'full' ? { ...log } : live;
  }

  async function saveProfile(p, quiet) {
    const before = Calc.targets(Store.get('profile') || {}), clean = { ...p, id: 'profile', kind: 'profile' }, after = Calc.targets(clean);
    await Store.put(clean);
    if (after.mode === 'full') { const { kcal, protein, carbs, fat, fibre, waterMl } = after; await Store.put({ id: 'target-' + UI.today(), kind: 'target', date: UI.today(), mode: 'full', kcal, protein, carbs, fat, fibre, waterMl }); }
    if (quiet) return;
    const rows = before.mode === 'full' && after.mode === 'full' ? [[T('Energy'), 'kcal', 'kcal'], [T('Protein'), 'protein', 'g'], [T('Carbs'), 'carbs', 'g'], [T('Fat'), 'fat', 'g']].filter(([, k]) => before[k] !== after[k]) : [];
    const mode = before.mode !== after.mode;
    if (!rows.length && !mode) return UI.toast(T('Changes saved'));
    setTimeout(() => UI.sheet(T('Your targets changed'), `${mode ? `<p>${after.mode === 'full' ? `${T('Calories are on, at {0} kcal a day.', n0(after.kcal))}` : Targets.WHY[after.reason]}</p>` : `<table class="diff"><tbody>${rows.map(([l, k, u]) => `<tr><th scope="row">${l}</th><td>${n0(before[k])}</td><td aria-label="${T('now')}">${icon('right')}</td><td><b>${n0(after[k])}</b> ${u}</td></tr>`).join('')}</tbody></table>`}
      ${(after.notes || []).map(n => `<p class="care">${esc(n)}</p>`).join('')}<p class="note">${T('This applies from today. Earlier days and everything you’ve logged stay as they were.')}</p><footer><button class="btn main" data-act="close">${T('Done')}</button></footer>`), 230);
  }

  function shell() {
    $('#app').className = 'shell';
    const link = ([k, l]) => `<button class="${['targets', 'learn'].includes(k) ? 'adv' : ''}" data-act="go" data-v="${k}" id="nav-${k}">${icon(k === 'you' ? 'menu' : k)}<span>${l}</span></button>`;
    $('#app').innerHTML = `<nav aria-label="${T('Main')}" data-slide="nav"><div class="brand"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14"/><circle cx="16" cy="16" r="9"/><circle class="c" cx="16" cy="16" r="4"/></svg>Rota</div><button class="navfind" data-act="search">${icon('search')}<span>${T('Search')}</span></button>
      ${link(NAV[0])}${link(NAV[1])}${link(NAV[2])}${link(NAV[3])}<button class="add" data-act="log" aria-label="${T('Add an entry')}">${icon('plus')}<span>${T('Add')}</span></button>${link(NAV[4])}${link(NAV[5])}${link(NAV[6])}${link(NAV[7])}</nav><main id="main" tabindex="-1"></main>`;
  }
  function draw() {
    if (!running) return;
    const m = $('#main'), f = document.activeElement?.id, V = Views[view];
    m.innerHTML = V(); m.dataset.view = document.body.dataset.view = view;
    NAV.forEach(([k]) => { const b = $('#nav-' + k); (k === view || (k === 'you' && ['targets', 'learn', 'help'].includes(view) && innerWidth < 900)) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    V.after && V.after(m); Guide.dress(m, view); UI.count(m); UI.slide(document.querySelector('.shell'));
    if (f && document.activeElement === document.body) document.getElementById(f)?.focus({ preventScroll: true });
  }
  const swap = () => draw();
  function go(v, hash = true) {
    if (!Views[v]) v = 'today';
    if (v !== view) Targets.clear();
    const same = v === view; view = v;
    const run = () => { draw(); if (!same) { scrollTo(0, 0); $('#main').scrollTop = 0; } };
    const b = $('#nav-' + v); if (b && !same) { b.classList.remove('hit'); b.offsetWidth; b.classList.add('hit'); }
    run();
    if (hash && location.hash.slice(1) !== v) location.hash = v;
  }
  function setDate(d) { date = d > UI.today() ? UI.today() : d; if (view !== 'today') go('today'); else draw(); }
  const root = document.documentElement;
  function paint(skin, t, view, text) {
    if (view === 'simple') root.dataset.simple = ''; else delete root.dataset.simple;
    const z = text || (view === 'simple' ? 'l' : 'm'); if (z === 'm') delete root.dataset.text; else root.dataset.text = z;
    root.dataset.skin = skin || 'beetroot';
    if (t === 'light' || t === 'dark') { root.dataset.theme = t; root.dataset.own = 1; } else if (root.dataset.own) { delete root.dataset.theme; delete root.dataset.own; }
    if (Store.get('settings')?.motion === 'calm') root.dataset.calm = ''; else delete root.dataset.calm;
    Store.local.set('look', [skin, t, view, text]);
    const c = document.createElement('i'); c.style.color = 'var(--field)'; document.body.append(c); document.querySelector('meta[name=theme-color]').content = getComputedStyle(c).color; c.remove();
  }
  function theme() {
    const s = Store.get('settings'), l = Store.local.get('look') || [];
    /* A restored backup brings its language along */
    if (s?.lang && s.lang !== LANG && Store.local.get('lang') !== s.lang) { Store.local.set('lang', s.lang); return location.reload(); }
    paint(s ? s.skin : l[0], s ? s.theme : l[1], s ? s.view : l[2], s ? s.text : l[3]); }
  function look(skin, t) { const s = Store.get('settings') || {}; paint(skin || s.skin || root.dataset.skin, t || s.theme, s.view, s.text); Nature.repaint(); }
  /* Long-press shortcuts on the app icon open straight into a task */
  const TASK = { 'add-food': () => { go('today'); Log.open('food'); }, 'add-water': () => { go('today'); setDate(UI.today()); Log.water(Store.get('settings')?.glassMl || 250); }, workout: () => go('train') };
  const task = h => { const f = Object.hasOwn(TASK, h) && TASK[h]; if (f) { history.replaceState(null, '', '#today'); f(); } return !!f; };
  function start() { running = true; shell(); theme(); const h = location.hash.slice(1); view = Views[h] ? h : 'today'; draw(); task(h); setTimeout(() => Foods.load().then(() => view === 'food' && draw()), 400); }
  addEventListener('resize', () => running && UI.slide(document.querySelector('.shell')));

  addEventListener('hashchange', () => { const v = location.hash.slice(1); if (running && task(v)) return; if (running && v !== view && Views[v]) go(v, false); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const f = b.dataset.act === 'close' ? UI.close : b.dataset.act === 'go' ? () => go(b.dataset.v) : Act[b.dataset.act];
    f && f(b);
  });
  document.addEventListener('keydown', e => {
    if (running && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) { e.preventDefault(); return Extras.search(); }
    if (!running || e.ctrlKey || e.metaKey || e.altKey || $('#sheet').open || document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(), n = '1234567'.indexOf(k);
    if (k === 'n') { e.preventDefault(); Log.open('food'); } else if (k === 'w') Log.water(Store.get('settings')?.glassMl || 250); else if (k === 'm') { e.preventDefault(); Log.open('activity'); }
    else if (k === 'f') go('food'); else if (k === 'r') go('train'); else if (k === 'p') Act['open-tab']({ dataset: { v: 'plan' } }); else if (k === 't') setDate(UI.today()); else if (k === '/') { e.preventDefault(); Extras.search(); } else if (k === '?') Act.keys(); else if (n >= 0 && k) go(NAV[n][0]);
    else if (view === 'today' && k === 'arrowleft') setDate(UI.shift(date, -1)); else if (view === 'today' && k === 'arrowright') setDate(UI.shift(date, 1));
  });
  /* Move to the new day if the app was left open overnight */
  function tick() { const n = UI.today(); if (n !== seenDay) { if (date === seenDay) date = n; seenDay = n; } if (running && view === 'today' && !$('#sheet').open) draw(); }
  document.addEventListener('visibilitychange', () => !document.hidden && tick()); setInterval(tick, 300000);

  const self = { draw, swap, look, go, setDate, saveProfile, targetsFor, theme, start, installer: null, get date() { return date; }, get view() { return view; } };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); self.installer = e; });
  theme();
  (async () => {
    await Store.open(() => { if (view === 'targets' && running && $('#savebar.on')) return; draw(); if (running) Extras.notice(); });
    theme();
    Store.get('profile') ? start() : Onboarding.start();
    if ('serviceWorker' in navigator && !window.claude && /^https?:$/.test(location.protocol)) {
      try {
        const reg = await navigator.serviceWorker.register('sw.js'), had = !!navigator.serviceWorker.controller;
        /* An app that's left open for days still finds new versions */
        let asked = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 6 * 36e5) { asked = Date.now(); reg.update().catch(() => {}); } });
        reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => w.state === 'installed' && had && UI.toast(T('A new version is ready'), T('Reload'), () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload()); w.postMessage('go'); })); });
      } catch {}
    }
  })();
  return self;
})();
