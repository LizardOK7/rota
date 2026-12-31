/* The workout player. It keeps its place on this device, so a phone call or a closed tab never loses a set. */
var Player = (() => {
  const { $, esc, icon } = UI, get = Moves.get;
  let S = null, tick = null, lock = null, audio = null, asked = false;
  const session = () => S || (S = Store.local.get('session')), keep = s => { S = s; Store.local.set('session', s); }, save = () => Store.local.set('session', S), drop = () => { S = null; Store.local.set('session', null); };
  const box = () => { let d = $('#player'); if (!d) { d = document.createElement('dialog'); d.id = 'player'; d.setAttribute('aria-label', T('Workout')); d.addEventListener('cancel', e => { e.preventDefault(); leave(); }); document.body.append(d); } return d; };
  const cur = () => S.steps[S.p], mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function start(w) {
    const steps = w.warm.map(x => ({ t: 'w', id: x.id, secs: x.secs }));
    w.items.forEach((it, i) => { for (let k = 1; k <= it.sets; k++) steps.push({ t: 's', i, id: it.id, k, n: it.sets, v: it.v, rest: it.rest }); });
    w.cool.forEach(x => steps.push({ t: 'c', id: x.id, secs: x.secs }));
    S = { day: w.day, name: w.name, mob: !!w.mob, light: w.light, date: UI.today(), at: UI.time(), start: Date.now(), away: 0, steps, p: 0, mode: 'do', done: [] }; save(); open();
  }
  const resume = () => { if (!session()) return; if (S.left) { S.away += Date.now() - S.left; delete S.left; } S.clock = null; if (S.mode === 'hold') S.mode = 'do'; save(); open(); };
  function open() { const d = box(); if (!d.open) d.showModal(); document.body.style.overflow = 'hidden'; wake(); draw(); clearInterval(tick); tick = setInterval(time, 200); }
  function shut() { clearInterval(tick); lock?.release?.(); lock = null; document.body.style.overflow = ''; const d = $('#player'); if (d) { if (d.contains($('#toast'))) document.body.append($('#toast')); d.close(); } Main.draw(); }
  function leave() { S.left = Date.now(); if (S.clock) S.clock = null; if (S.mode === 'hold') S.mode = 'do'; save(); shut(); UI.toast(T('Paused. Continue from Today or Train.')); }
  async function wake() { try { lock = lock || await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => lock = null); } catch {} }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#player')?.open) wake(); });
  const quiet = () => Train.state()?.quiet;
  function beep(f = 700, len = .12) { if (quiet()) return; try { audio = audio || new AudioContext(); audio.resume?.(); const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.frequency.value = f; o.connect(g).connect(audio.destination); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.start(t); o.stop(t + len + .05); } catch {} }
  const buzz = p => { try { navigator.vibrate?.(p); } catch {} };

  /* ---------- drawing ---------- */
  const ring = (id, inner) => `<div class="pring" id="${id}"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="r0" cx="100" cy="100" r="88"/><circle class="r1" cx="100" cy="100" r="88" pathLength="100" stroke-dasharray="0 100"/></svg><div>${inner}</div></div>`;
  function bar() {
    if (S.mob) S.steps.forEach((s, i) => s.i = i); const ex = [...new Set(S.steps.filter(s => S.mob || s.t === 's').map(s => s.i))], c = cur(), now = S.mob || c?.t === 's' ? c?.i : c?.t === 'w' ? -1 : 99;
    return `<header class="pbar"><button class="round" data-p="leave" aria-label="${T('Pause and leave')}">${icon('close')}</button><div class="psegs" role="img" aria-label="${T('Exercise {0} of {1}', Math.min(ex.length, Math.max(1, ex.indexOf(now) + 1)), ex.length)}">${ex.map(i => { const l = S.steps.filter(s => s.i === i), d = l.filter(s => s.ok).length; return `<i style="--v:${d / l.length * 100}%" class="${i === now ? 'on' : ''}"></i>`; }).join('')}</div><button class="round" data-p="quiet" aria-pressed="${!!quiet()}" aria-label="${T('Sound')}">${icon(quiet() ? 'mute' : 'sound')}</button></header>`;
  }
  const fig = m => `<div class="pfig">${Figure.live(m)}</div>`;
  const stepper = (v, m, id = 'v') => `<div class="pstep"><button class="round" data-p="less" aria-label="${T('Less')}">${icon('minus')}</button><strong id="p-${id}">${v}</strong><button class="round" data-p="more" aria-label="${T('More')}">${icon('plus')}</button><span>${m.type === 'h' ? T('seconds') : v === 1 ? T('rep') : T('reps')}${m.side ? `, ${T('each side')}` : ''}</span></div>`;
  const nextStep = () => S.steps.slice(S.p + 1).find(s => !s.ok);
  function draw() {
    const d = box(), c = cur(), toast = $('#toast'), had = d.contains(toast); if (had) document.body.append(toast);
    if (S.mode === 'end') return summary(d); if (!c) return finish();
    const m = get(c.id), say = S.mode === 'rest' ? T('Rest') : m.name; let body;
    if (S.mode === 'rest') {
      const l = S.done[S.done.length - 1], lm = get(l.m), nx = nextStep(), nm = nx && get(nx.id);
      body = `<div class="pmain">${ring('p-ring', `<strong id="p-time" role="timer"></strong><span>${T('Rest')}</span><button class="btn ghost" data-p="add15">+15 s</button>`)}
        <div class="pask"><p><b>${T('You did')}</b></p>${stepper(l.v, lm)}<fieldset class="left"><legend>${lm.type === 'h' ? T('How much longer could you have held?') : T('How many more could you have done?')}</legend><div>${(lm.type === 'h' ? [[0, T('No longer')], [1, T('A bit')], [3, T('A lot')]] : [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4+']]).map(([v, t]) => `<button data-p="left" data-v="${v}" aria-pressed="${l.left === v}">${t}</button>`).join('')}</div></fieldset></div></div>
        <footer class="pfoot">${nx ? `<p>${T('Next')}: <b>${esc(nm.name)}</b>${nx.t === 's' ? `, ${T('set {0} of {1}', nx.k, nx.n)}` : ''}</p>` : ''}<button class="btn sun" data-p="skiprest">${T('Continue')}</button></footer>`;
    } else if (c.t !== 's') {
      const total = c.secs, side = m.side ? `<span id="p-side">${T('First side')}</span>` : '';
      body = `<div class="pmain">${fig(m)}<p class="pkind">${c.t === 'w' ? T('Warm-up') : T('Stretch')}</p><h2>${esc(m.name)}</h2><p class="pcue">${esc(m.how[0])}</p><div class="pcount"><strong id="p-time" role="timer">${mm(total)}</strong>${side}</div></div>
        <footer class="pfoot"><button class="btn ghost" data-p="next">${T('Skip')}</button><button class="btn sun" data-p="go">${S.clock ? T('Pause') : T('Start')}</button></footer>`;
    } else {
      const hold = m.type === 'h';
      body = `<div class="pmain">${fig(m)}<p class="pkind">${T('Set {0} of {1}', c.k, c.n)}${S.light ? `, ${T('Lighter week').toLowerCase()}` : ''}</p><h2>${esc(m.name)}</h2><button class="link pcue" data-p="how">${T('How to do it')}</button>${S.mode === 'hold' ? `<div class="pcount big"><strong id="p-time" role="timer"></strong><span id="p-side">${m.side ? (S.half ? T('Other side') : T('First side')) : T('Goal: {0} seconds', c.v)}</span></div>` : stepper(c.v, m)}</div>
        <footer class="pfoot">${S.mode === 'hold' ? `<button class="btn sun wide" data-p="stop">${T('Stop')}</button>` : `<div class="pmini"><button class="link" data-p="swap">${icon('swap')}${T('Swap')}</button><button class="link" data-p="skipex">${icon('right')}${T('Skip exercise')}</button></div>${hold ? `<button class="btn sun wide" data-p="hold">${T('Start the hold')}</button><button class="link" data-p="done">${T('I timed it myself')}</button>` : `<button class="btn sun wide" data-p="done">${icon('check')}${T('Set done')}</button>`}`}</footer>`;
    }
    d.innerHTML = `<div class="pin" data-mode="${S.mode}">${Nature.scene()}${bar()}${body}</div><p class="sr" aria-live="polite">${esc(say)}</p>`; if (had) d.append(toast);
    if (S.mode !== 'rest') Figure.play(); time();
  }
  /* Clocks run from real time, so they stay right even if the screen goes dark */
  let lastBeep = null;
  function time() {
    if (!S || !$('#player')?.open) return; const el = $('#p-time'); if (!el) return; const now = Date.now(), c = cur();
    if (S.mode === 'rest') { const left = Math.max(0, (S.until - now) / 1000); el.textContent = mm(Math.ceil(left)); const r = $('#p-ring .r1'); if (r) r.setAttribute('stroke-dasharray', `${(left / S.restLen * 100).toFixed(2)} 100`); count(left); if (left <= 0) { beep(990, .3); buzz(200); after(); } return; }
    if (S.mode === 'hold') { const t = (now - S.clock) / 1000; if (t < 0) { el.textContent = Math.ceil(-t); el.classList.add('pre'); count(-t); return; } if (el.classList.contains('pre')) { el.classList.remove('pre'); beep(880, .25); buzz(80); } el.textContent = Math.floor(t); const s = Math.floor(t); if (s === c.v && lastBeep !== 'goal') { lastBeep = 'goal'; beep(990, .3); buzz([90, 60, 90]); } if (s > c.v) el.classList.add('over'); return; }
    if (c && c.t !== 's' && S.clock) { const m = get(c.id), left = Math.max(0, c.secs - (now - S.clock) / 1000); el.textContent = mm(Math.ceil(left)); count(left); if (left <= 0) { beep(880, .25); buzz(120); if (m.side && !S.half) { S.half = true; S.clock = Date.now() + 2000; $('#p-side').textContent = T('Other side'); save(); } else next(true); } }
  }
  function count(left) { const n = Math.ceil(left); if (n <= 3 && n > 0 && lastBeep !== n) { lastBeep = n; beep(620, .08); } else if (n > 3) lastBeep = null; }

  /* ---------- moving on ---------- */
  function next(run) { const c = cur(); if (c) c.ok = true; S.half = false; S.clock = null; S.mode = 'do'; S.p++; while (cur()?.ok) S.p++; const n = cur(); if (n && n.t !== 's' && run) S.clock = Date.now() + 1500; save(); draw(); $('#player').scrollTop = 0; }
  function record(v) {
    const c = cur(); c.ok = true; S.done.push({ m: c.id, v }); S.clock = null; S.half = false; const nx = nextStep(); S.restLen = nx && nx.t === 's' ? c.rest : 20; S.until = Date.now() + S.restLen * 1000; S.mode = 'rest'; lastBeep = null; save(); draw();
    /* Later sets of the same exercise follow what was just managed */
    S.steps.forEach(s => { if (s.i === c.i && !s.ok && s.v > v) s.v = Math.max(1, v); }); save();
  }
  function after() { S.mode = 'do'; S.p++; while (cur()?.ok) S.p++; save(); draw(); }
  function swap() {
    const c = cur(), m = get(c.id), PAIR = { push: ['press', 'dip'], press: ['push', 'dip'], dip: ['push', 'press'], pull: ['row'], row: ['pull'], squat: ['hinge'], hinge: ['squat'], calf: ['squat'], core: ['lsit'], lsit: ['core'], hand: ['press'], planche: ['push'], lever: ['pull', 'core'], mu: ['pull', 'dip'] };
    const ok = x => Train.allowed(x) && !S.steps.some(s => s.t === 's' && s.i !== c.i && s.id === x.id), l = Moves.path(m.path).list.filter(x => x.id !== m.id && Math.abs(x.level - m.level) <= 3 && ok(x)), more = (PAIR[m.path] || []).map(p => Train.current(p)).filter(x => x && ok(x));
    UI.sheet(T('Swap exercise'), `<p class="lead">${T('This changes today’s workout only.')}</p>${[...l, ...more].map(x => `<button class="row ex" data-to="${x.id}">${TrainUI.thumb(x)}<span><b>${esc(x.name)}</b><small>${x.path !== m.path ? esc(Moves.path(x.path).name) : x.level < m.level ? T('Easier') : T('Harder')}</small></span></button>`).join('') || `<p>${T('There’s nothing similar for your equipment. You can skip this one.')}</p>`}`);
    $('#sheet').querySelectorAll('[data-to]').forEach(b => b.onclick = () => { const x = get(b.dataset.to), t = Train.target(x, S.light); S.steps.forEach(s => { if (s.i === c.i && !s.ok) Object.assign(s, { id: x.id, v: t.v, rest: Train.rest(x) }); }); save(); UI.close(); draw(); });
  }
  async function finish() {
    if (S.mob) {
      const m = Math.max(1, Math.round((Date.now() - S.start - (S.away || 0)) / 6e4)), s = S; drop(); shut(); if (!s.ran) return UI.toast(T('Nothing was logged, so nothing was saved.'));
      const e = await Store.put({ kind: 'activity', date: s.date, at: s.at, minutes: m, type: 'mobility', effort: 'easy' }); return UI.toast(T('{0} done, {1} min of mobility', s.name, m), T('Undo'), () => Store.remove(e.id));
    }
    if (!S.done.length) { drop(); shut(); return UI.toast(T('Nothing was logged, so nothing was saved.')); }
    S.ended = S.ended || Date.now(); S.res = null; const r = await Train.finish(S); S.res = r; S.mode = 'end'; Store.local.set('session', null); draw(); Nature.leaves(16);
  }
  function summary(d) {
    const r = S.res, A = TrainUI.amount, line = (m, b, s) => `<li>${TrainUI.thumb(m)}<span><b>${esc(b)}</b><small>${esc(s)}</small></span></li>`;
    d.innerHTML = `<div class="pin pend" data-mode="end">${Nature.scene()}<div class="pmain"><h2>${T('Well done')}</h2><p class="pbig"><span><strong>${r.minutes}</strong> min</span><span><strong>${r.sets}</strong> ${T('sets')}</span></p>
      <ul class="plist">${r.up.map(x => line(x.n, T('New step: {0}', x.n.name), T('You’ve outgrown {0}', x.m.name.toLowerCase()))).join('')}${r.records.map(x => line(x.m, x.old ? T('Record: {0}', A(x.m, x.v)) : T('First result: {0}', A(x.m, x.v)), x.m.name + (x.old ? `, ${T('was {0}', A(x.m, x.old))}` : ''))).join('')}${r.locked.map(x => line(x.m, T('Ready for more'), T('{0} opens at: {1}', x.n.name, x.miss.map(TrainUI.needText).join(` ${T('and')} `)))).join('')}${r.top.map(x => line(x.m, T('Top of the path'), T('Slow each rep down or wear a backpack to keep getting stronger.'))).join('')}${r.back.map(x => line(x.n, T('One step back: {0}', x.n.name), T('Build it up here, then try again.'))).join('')}</ul>
      ${!r.up.length && !r.records.length && !r.locked.length && !r.top.length && !r.back.length ? `<p class="pcue">${S.light ? T('A lighter one in the bag. Your body does its building now.') : T('Every set counts. Your next targets are ready.')}</p>` : ''}</div><footer class="pfoot"><button class="btn sun wide" data-p="end">${T('Done')}</button></footer></div>`;
  }
  const P = {
    leave, quiet: async () => { const s = Train.state(); await Store.put({ ...(s || { id: 'train', kind: 'train' }), quiet: !quiet() }); draw(); beep(); },
    go: () => { const c = cur(); if (S.clock) { c.secs = Math.max(1, Math.round(c.secs - (Date.now() - S.clock) / 1000)); S.clock = null; } else { S.clock = Date.now(); S.ran = true; } beep(500, .01); save(); draw(); },
    next: () => next(!!S.clock), done: () => { beep(500, .01); record(cur().v); },
    hold: () => { S.mode = 'hold'; S.half = false; S.first = null; S.clock = Date.now() + 3000; lastBeep = null; beep(500, .01); save(); draw(); },
    stop: () => { const t = Math.round((Date.now() - S.clock) / 1000), m = get(cur().id); if (t < 1) { S.mode = 'do'; S.clock = null; save(); return draw(); } if (m.side && !S.half) { S.first = t; S.half = true; S.clock = Date.now() + 4000; lastBeep = null; save(); return draw(); } record(m.side ? Math.min(S.first, t) : t); },
    less: () => nudge(-1), more: () => nudge(1),
    left: b => { const l = S.done[S.done.length - 1], v = +b.dataset.v; if (l.left === v) delete l.left; else l.left = v; save(); $('#player').querySelectorAll('[data-p=left]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.v === l.left)); },
    add15: () => { S.until += 15000; S.restLen = Math.max(S.restLen, (S.until - Date.now()) / 1000); save(); time(); }, skiprest: after, how: () => TrainUI.moveSheet(cur().id),
    swap, skipex: () => { const c = cur(); S.steps = S.steps.filter(s => s.i !== c.i || s.ok); while (cur()?.ok) S.p++; save(); draw(); },
    end: () => { S = null; shut(); }
  };
  function nudge(n) { const o = S.mode === 'rest' ? S.done[S.done.length - 1] : cur(), m = get(o.m || o.id); o.v = Math.max(S.mode === 'rest' ? 0 : 1, o.v + n * (m.type === 'h' && o.v + n >= 20 ? 5 : 1)); save(); $('#p-v').textContent = o.v; }
  document.addEventListener('click', e => { const b = e.target.closest('#player [data-p]'); if (b && S) P[b.dataset.p]?.(b); });
  return { start, resume, session, drop, keep };
})();
