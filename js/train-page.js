/* Train: today's workout, the skill tree, the exercise library and history. */
var TrainUI = (() => {
  const { $, esc, icon, n0 } = UI, prof = () => Store.get('profile') || {};
  let tab = 'plan', pickDay = null, F = { path: '', q: '', mine: false };
  const NAMES = { fullA: T('Full body A'), fullB: T('Full body B'), fullC: T('Full body C'), upperA: T('Upper body A'), upperB: T('Upper body B'), lowerA: T('Lower body A'), lowerB: T('Lower body B'), push: T('Push'), pull: T('Pull'), legs: T('Legs') };
  const EQUIP = { bar: T('Pull-up bar'), dip: T('Dip bars'), low: T('Sturdy table or low bar') };
  const MUSCLES = { ch: T('Chest'), sh: T('Shoulders'), tr: T('Triceps'), la: T('Back muscles'), bi: T('Biceps'), co: T('Core'), gl: T('Glutes'), qu: T('Front of thighs'), ha: T('Back of thighs'), ca: T('Calves'), fo: T('Forearms'), hi: T('Hip flexors') };
  const JOINTS = [['wr', T('Wrists')], ['el', T('Elbows')], ['sh', T('Shoulders')], ['ba', T('Lower back')], ['kn', T('Knees')], ['an', T('Ankles')]];
  const DOW = [1, 2, 3, 4, 5, 6, 0].map(d => [String(d), UI.cap(new Date(2024, 0, 7 + d).toLocaleDateString(LOC, { weekday: 'short' }).replace('.', ''))]);
  const amount = (m, v) => m.type === 'h' ? `${v} s` : String(v);
  const sets = (m, n, v) => `${n} × ${amount(m, v)}${m.side ? ` ${T('each side')}` : ''}`;
  const range = m => `${m.lo}–${m.hi} ${m.type === 'h' ? T('seconds') : T('reps')}${m.side ? `, ${T('each side')}` : ''}`;
  const WHY = { new: T('First time, find your level'), up: T('A little more than last time'), same: T('Same as last time'), back: T('Eased after a break'), light: T('Lighter week') };
  const needText = x => `${x.m.name.toLowerCase()} ${x.m.type === 'h' ? '' : '× '}${amount(x.m, x.n)}`;
  const thumb = m => `<span class="fthumb">${Figure.still(m)}</span>`;

  /* ---------- plan ---------- */
  function plan() {
    const s = Train.state(), ses = Player.session();
    if (!s) return `<section class="thero big">${Nature.scene()}<div class="tfig">${Figure.live(Moves.get('pushup'))}</div><h2>${T('Get strong with your own bodyweight')}</h2><p>${T('From a wall push-up to a handstand. Answer a few questions and Rota builds your week, then adjusts it after every workout.')}</p><button class="btn sun" data-act="tr-setup">${T('Build my plan')}</button></section>
      <section class="prose3"><div><h3>${T('It moves with you')}</h3><p>${T('Reps go up when you have some left, and exercises change when you’ve outgrown them.')}</p></div><div><h3>${T('No equipment needed')}</h3><p>${T('A pull-up bar opens more exercises, but every plan works without one.')}</p></div><div><h3>${T('Lighter weeks included')}</h3><p>${T('After five weeks in a row comes an easier one, so joints and tendons keep up.')}</p></div></section>`;
    const next = Train.nextDay(), split = Train.SPLIT[s.days], day = pickDay ?? next, w = Train.build(day), when = Train.when(), wk = Train.weeks(), today = UI.today(), mon = Train.monday(today), done = Store.on('workout', today).length, isToday = when === today;
    const line = ses ? T('You have a workout in progress') : day !== next ? T('Later in your plan') : done ? T('Done for today. Next up') : isToday ? T('Today') : when ? T('Rest day. Next workout on {0}', UI.fmt(when, { weekday: 'long' })) : T('Next up');
    return `<section class="thero">${Nature.scene()}<p>${line}</p><h2>${ses ? NAMES[ses.name] || esc(ses.name) : NAMES[w.name]}</h2>${ses ? '' : `<p>${T('About {0} min, {1} exercises', w.minutes, w.items.length)}${w.light ? `. ${T('Lighter week')}` : ''}</p>`}
        <div class="btns">${ses ? `<button class="btn sun" data-act="tr-resume">${T('Continue')}</button><button class="btn ghost" data-act="tr-drop">${T('Discard')}</button>` : `<button class="btn sun" data-act="tr-start" data-v="${day}">${icon('bolt')}${isToday && !done || day !== next ? T('Start workout') : T('Start now anyway')}</button>`}</div></section>
      <div class="tcols"><div><section><header class="head"><h2>${T('What you’ll do')}</h2></header>${w.items.map(i => { const m = Moves.get(i.id); return `<button class="row ex" data-act="move" data-v="${m.id}">${thumb(m)}<span><b>${esc(m.name)}</b><small>${sets(m, i.sets, i.v)}. ${i.skill ? T('Skill practice, while you’re fresh') : WHY[i.why]}</small></span>${icon('right')}</button>`; }).join('')}
        <details><summary>${T('Warm-up and stretches')}</summary><p>${T('Before: {0}.', w.warm.map(x => Moves.get(x.id).name.toLowerCase()).join(', '))}${w.cool.length ? ` ${T('After: {0}.', w.cool.map(x => Moves.get(x.id).name.toLowerCase()).join(', '))}` : ''}</p></details></section></div>
      <div><section><h2>${T('This week')}</h2><div class="tweek">${Array.from({ length: 7 }, (_, i) => { const d = UI.shift(mon, i), did = Store.on('workout', d).length, pl = Train.isDay(d); return `<span class="${did ? 'did' : pl ? 'plan' : ''} ${d === today ? 'now' : ''}"><small>${UI.fmt(d, { weekday: 'narrow' })}</small><i>${did ? icon('check') : ''}</i></span>`; }).join('')}</div>
        <p class="lead">${wk.light ? T('This is your lighter week: fewer sets and easier targets. You should feel fresh at the end.') : wk.run > 1 ? T('Week {0} in a row. After five, the next one is lighter.', wk.run) : T('Miss a day? The plan simply waits for you.')}${wk.light ? ` <button class="link" data-act="tr-full" data-v="${wk.week}">${T('Train normally anyway')}</button>` : ''}</p></section>
      <section><h2>${T('Your plan')}</h2><div class="chips">${split.map((k, i) => `<button data-act="tr-day" data-v="${i}" aria-pressed="${i === day}">${NAMES[k]}</button>`).join('')}</div>
        ${(s.skills || []).length ? `<p class="lead tlead">${T('Skills you’re working towards: {0}.', s.skills.map(k => Moves.path(k).name.toLowerCase()).join(', '))}</p>` : ''}
        <div class="btns"><button class="btn quiet edge" data-act="tr-setup">${icon('edit')}${T('Change the plan')}</button><button class="btn quiet edge" data-act="tr-test">${T('Test my level')}</button></div></section><section><h2>${T('Short routines')}</h2>${Recovery.ROUT.map(r => `<button class="row" data-act="routine" data-v="${r.id}"><span><b>${r.name}</b><small>${r.hint}</small></span>${icon('right')}</button>`).join('')}</section></div></div>`;
  }

  /* ---------- the skill tree ---------- */
  const TREE = { calf: [174, 452, 32, 446], squat: [176, 420, 34, 384], push: [182, 370, 30, 304], dip: [184, 316, 34, 218], press: [186, 262, 44, 146], hand: [188, 214, 98, 62], planche: [189, 190, 158, 26], core: [206, 452, 348, 440], hinge: [204, 420, 346, 384], row: [198, 370, 350, 304], pull: [196, 316, 346, 218], lsit: [194, 262, 322, 138], lever: [192, 214, 284, 62], mu: [191, 190, 224, 26] };
  function tree() {
    let b = '', n = '', l = '';
    Object.entries(TREE).forEach(([p, [x0, y0, x1, y1]]) => {
      const P = Moves.path(p), c = P.list, cur = Train.current(p), lv = cur ? cur.level : -1, cx = x0 + (x1 - x0) * .35, cy = y0 - (y0 - y1) * .15 - 14, at = t => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1], left = x1 < 190, top = y1 < 40;
      const pts = c.map((m, i) => at(.36 + .64 * (c.length === 1 ? 1 : i / (c.length - 1))));
      b += `<path class="branch" d="M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}"/>`;
      n += `<g class="twig" data-act="path" data-v="${p}" aria-hidden="true"><path class="hit" d="M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}"/>${pts.map(([x, y], i) => `<circle class="bud ${i < lv ? 'done' : i === lv ? 'here' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === lv ? 7.5 : 5.2}"/>`).join('')}<text x="${(top ? x1 + (left ? -10 : 10) : left ? Math.max(4, x1 - 24) : Math.min(376, x1 + 24)).toFixed(0)}" y="${y1 - (top ? 11 : 15)}" text-anchor="${top ? (left ? 'end' : 'start') : left ? 'start' : 'end'}">${esc(P.name)}</text></g>`;
    });
    return `<div class="treebox"><svg viewBox="0 -8 380 508" aria-hidden="true"><path class="hill" d="M0 474C80 452 130 458 190 462s120-8 190 10v28H0z"/><path class="trunk" d="M176 474C184 400 184 300 187 170h6C196 300 196 400 206 474z"/>${b}${n}</svg></div>`;
  }
  function skills() {
    const st = Train.state();
    return `<div class="tcols"><div>${tree()}<p class="tkey"><span class="k1">${T('Mastered')}</span><span class="k2">${T('You’re here')}</span><span class="k3">${T('Ahead')}</span></p></div><div>${st ? '' : `<p class="care">${T('Build a plan first, and the tree fills in from your own level.')}</p>`}
      ${Moves.paths.filter(p => p.id !== 'mob').map(p => { const m = Train.current(p.id), first = p.list[0], miss = m ? [] : Train.missing(first); return `<button class="row ex" data-act="path" data-v="${p.id}">${thumb(m || first)}<span><b>${esc(p.name)}</b><small>${m ? T('Step {0} of {1}, {2}', m.level + 1, p.list.length, m.name.toLowerCase()) : miss.length ? T('Opens at: {0}', miss.map(needText).join(` ${T('and')} `)) : first.equip && !Train.gear().has(first.equip) ? T('Needs: {0}', EQUIP[first.equip].toLowerCase()) : T('Paused, it loads a joint you’re resting')}</small></span>${icon('right')}</button>`; }).join('')}</div></div>`;
  }
  let here = null;
  function pathSheet(id) {
    here = () => pathSheet(id); const p = Moves.path(id), cur = Train.current(id), lv = cur ? cur.level : -1, g = Train.gear();
    UI.sheet(p.name, `<p class="lead">${id === 'mob' ? T('Used for warm-ups and stretches. Do any of them whenever you like.') : T('Finish every set at the top of the range with at least one rep or a few seconds to spare, and the next step opens.')}</p><ol class="trail">${p.list.map((m, i) => { const miss = Train.missing(m), eq = m.equip && !g.has(m.equip), st = id === 'mob' ? '' : i < lv ? 'done' : i === lv ? 'here' : 'lock', prev = p.list[i - 1];
      const req = i <= lv || id === 'mob' ? range(m) : [prev ? T('After {0} of the step before', sets(prev, 3, prev.hi)) : '', ...miss.filter(x => x.m !== prev || x.n > prev.hi).map(x => T('needs {0}', needText(x))), eq ? T('needs {0}', EQUIP[m.equip].toLowerCase()) : ''].filter(Boolean).join(', ');
      return `<li class="${st}"><i class="stone">${st === 'done' ? icon('check') : ''}</i><button class="row ex" data-act="move" data-v="${m.id}">${thumb(m)}<span><b>${esc(m.name)}</b><small>${st === 'here' ? `<em>${T('You’re here')}.</em> ` : ''}${UI.cap(req)}</small></span></button></li>`; }).join('')}</ol>`);
  }

  /* ---------- one exercise ---------- */
  function moveSheet(id, back) {
    const m = Moves.get(id), p = Moves.path(m.path), ez = p.list[m.level - 1], hd = p.list[m.level + 1], mob = m.path === 'mob', h = Train.history(id), b = Train.best(id), cur = Train.current(m.path), miss = Train.missing(m), adv = ['planche', 'lever', 'mu'].includes(m.path) || m.id === 'onepu';
    const free = m.equip && !Train.gear().has(m.equip) ? { pull: 'packrow', dip: 'chairdip', row: 'packrow', core: 'vup', lever: 'packrow', mu: 'diapu' }[m.path] : null, self = () => moveSheet(id, back);
    UI.sheet(m.name, `<div class="stage">${Nature.scene()}${Figure.live(m)}</div>
      <ul class="tags"><li>${range(m)}</li>${m.equip ? `<li>${EQUIP[m.equip]}</li>` : `<li>${T('No equipment')}</li>`}${m.muscles.filter(Boolean).slice(0, 4).map(x => `<li class="q">${MUSCLES[x]}</li>`).join('')}</ul>
      ${miss.length && !(cur && cur.level >= m.level) ? `<p class="care">${T('Best saved until you can do: {0}.', miss.map(needText).join(` ${T('and')} `))}</p>` : ''}
      <ol class="method">${m.how.map(x => `<li>${esc(x)}</li>`).join('')}</ol><h3>${T('Common mistake')}</h3><p class="lead">${esc(m.wrong)}</p>
      ${adv ? `<p class="note">${T('Straight-arm and one-arm strength loads tendons that adapt more slowly than muscles. Stop at sharp pain in elbows, wrists or shoulders.')}</p>` : ''}
      ${h.length ? `<h3>${T('Your progress')}</h3>${spark(m, h)}<p class="lead">${T('Best set: {0}', amount(m, b) + (m.type === 'h' ? '' : ` ${T('reps')}`))}</p>` : ''}
      ${mob ? '' : `<div class="pairs">${ez ? `<button class="row ex" data-move="${ez.id}">${thumb(ez)}<span><small>${T('Easier')}</small><b>${esc(ez.name)}</b></span></button>` : ''}${hd ? `<button class="row ex" data-move="${hd.id}">${thumb(hd)}<span><small>${T('Harder')}</small><b>${esc(hd.name)}</b></span></button>` : ''}${free ? `<button class="row ex" data-move="${free}">${thumb(Moves.get(free))}<span><small>${T('Without equipment')}</small><b>${esc(Moves.get(free).name)}</b></span></button>` : ''}</div>
      ${!Train.state() || cur?.id === m.id ? '' : `<button class="btn quiet edge wide" data-act="tr-level" data-v="${m.id}">${T('Train at this step')}</button>`}`}`, null, back);
    $('#sheet').querySelectorAll('[data-move]').forEach(e => e.onclick = () => { UI.turn(1); moveSheet(e.dataset.move, self); }); Figure.play();
  }
  /* Best set in each workout, as a small line */
  function spark(m, h) {
    const v = h.slice(-16).map(x => Math.max(...x.sets.map(y => y.v))), mx = Math.max(m.hi, ...v), W = 320, H = 90, x = i => v.length === 1 ? W / 2 : 8 + i / (v.length - 1) * (W - 16), y = a => H - 8 - a / mx * (H - 22);
    return `<svg class="chart spark2" viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('Best set in your last {0} workouts, from {1} to {2}', v.length, v[0], v[v.length - 1])}"><path class="goal" d="M0 ${y(m.hi)}H${W}"/><path class="trend" d="${v.map((a, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(a).toFixed(1)}`).join('')}"/>${v.map((a, i) => `<circle class="end" cx="${x(i).toFixed(1)}" cy="${y(a).toFixed(1)}" r="3.5"/>`).join('')}</svg><p class="key"><span>${T('Best set')}</span><span class="k-goal">${T('Top of the range')}</span></p>`;
  }

  /* ---------- library and history ---------- */
  const rows = () => { const q = Foods.plain(F.q), g = Train.gear(); return Moves.paths.filter(p => !F.path || p.id === F.path).map(p => { const l = p.list.filter(m => (!q || Foods.plain(m.hay).includes(q)) && (!F.mine || !m.equip || g.has(m.equip))); return l.length ? `<section><h2>${esc(p.name)}</h2><div class="mgrid">${l.map(m => `<button class="row ex" data-act="move" data-v="${m.id}">${thumb(m)}<span><b>${esc(m.name)}</b><small>${m.equip ? EQUIP[m.equip] : T('No equipment')}</small></span></button>`).join('')}</div></section>` : ''; }).join('') || `<div class="empty"><p>${T('No exercise matches. Try a shorter word.')}</p></div>`; };
  const library = () => `<div class="find"><label class="box" for="m-q">${icon('search')}<input id="m-q" type="search" placeholder="${T('Search exercises')}" value="${esc(F.q)}" autocomplete="off" aria-label="${T('Search exercises')}"></label></div><div class="ifilters mf"><label class="box"><select id="m-p" aria-label="${T('Kind of exercise')}"><option value="">${T('All kinds')}</option>${Moves.paths.map(p => `<option value="${p.id}" ${F.path === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><label class="pill"><input type="checkbox" id="m-e" ${F.mine ? 'checked' : ''}><span>${icon('home')}${T('Only what I can do at home')}</span></label></div><div id="m-out">${rows()}</div>`;
  function historyTab() {
    const l = Train.logs().reverse(); if (!l.length) return `<div class="empty"><p>${T('Finished workouts and your records show up here.')}</p><button class="btn main" data-act="tr-tab" data-v="plan">${T('Go to my plan')}</button></div>`;
    const ids = [...new Set(l.flatMap(w => w.sets.map(s => s.m)))].map(Moves.get).filter(m => m && m.path !== 'mob').map(m => ({ m, b: Train.best(m.id) })).sort((a, b) => b.m.level - a.m.level), from = UI.shift(Train.monday(UI.today()), -21), lately = l.filter(w => w.date >= from);
    return `<div class="tcols"><div><section><h2>${T('Workouts')}</h2><p class="figure"><strong>${lately.length}</strong> ${T('in the last four weeks')}<span>${T('{0} in total, {1} min', n0(l.length), n0(l.reduce((s, w) => s + (w.minutes || 0), 0)))}</span></p>${l.slice(0, 40).map(w => `<button class="row" data-act="tr-past" data-id="${esc(w.id)}"><span><b>${esc(NAMES[w.name] || T('Workout'))}</b><small>${UI.cap(UI.fmt(w.date, { weekday: 'long', day: 'numeric', month: 'long' }))}, ${T('{0} sets', w.sets.length)}</small></span><em>${n0(w.minutes)} min</em></button>`).join('')}</section></div>
      <div><section><h2>${T('Personal records')}</h2>${ids.map(({ m, b }) => `<button class="row ex" data-act="move" data-v="${m.id}">${thumb(m)}<span><b>${esc(m.name)}</b></span><em>${amount(m, b)}</em></button>`).join('')}</section></div></div>`;
  }
  function past(id) {
    const w = Store.get(id); if (!w) return; const g = []; w.sets.forEach(s => { const l = g[g.length - 1]; l && l.m === s.m ? l.v.push(s) : g.push({ m: s.m, v: [s] }); });
    UI.sheet(NAMES[w.name] || T('Workout'), `<p class="lead">${UI.cap(UI.fmt(w.date, { weekday: 'long', day: 'numeric', month: 'long' }))}, ${n0(w.minutes)} min${w.light ? `, ${T('Lighter week').toLowerCase()}` : ''}</p>${g.map(x => { const m = Moves.get(x.m); return m ? `<div class="row ex still">${thumb(m)}<span><b>${esc(m.name)}</b><small>${x.v.map(s => amount(m, s.v)).join(', ')}${m.side ? ` ${T('each side')}` : ''}</small></span></div>` : ''; }).join('')}<footer><button class="btn quiet edge" data-act="tr-del" data-id="${esc(id)}">${icon('trash')}${T('Delete workout')}</button></footer>`);
  }

  /* ---------- setup ---------- */
  let D = null;
  const STEPS = [T('Your week'), T('Your home and body'), T('Something to aim for')];
  function setup(i = 0) {
    const s = Train.state() || {}, p = prof(); if (!D) D = { days: s.days || Math.max(2, Math.min(6, p.days || 3)), minutes: s.minutes || 35, weekdays: s.weekdays || null, equipment: (p.equipment || []).slice(), sore: (s.sore || []).slice(), skills: (s.skills || []).slice() };
    if (!D.weekdays || D.weekdays.length !== D.days) D.weekdays = Train.DAYS[D.days].slice();
    const C = UI.choices, body = [() => `<fieldset><legend>${T('Workouts a week')}</legend>${C('t-days', [2, 3, 4, 5, 6].map(n => [String(n), String(n)]), String(D.days))}<small>${T('Two or three is plenty to get strong. Pick what you can keep up in a busy week.')}</small></fieldset>
        <fieldset><legend>${T('Which days?')}</legend>${C('t-wd', DOW, D.weekdays, true)}</fieldset>
        <fieldset><legend>${T('Time for each')}</legend>${C('t-min', [['20', T('20 min'), T('The essentials')], ['35', T('35 min'), T('A full workout')], ['50', T('50 min'), T('More sets, longer rests')]], String(D.minutes))}</fieldset>`,
      () => `<fieldset><legend>${T('What do you have at home?')}</legend>${C('t-eq', [['bar', EQUIP.bar], ['dip', EQUIP.dip], ['low', EQUIP.low], ['rings', T('Rings')]], D.equipment, true)}<small>${T('Leave everything off if you have none. A chair and a wall are enough to start.')}</small></fieldset>
        <fieldset><legend>${T('Anything sore or injured right now?')}</legend>${C('t-sore', JOINTS, D.sore, true)}<small>${T('Rota leaves out exercises that load it. If pain is strong, swollen or lasts more than two weeks, see a doctor or physiotherapist.')}</small></fieldset>
        ${(p.conditions || []).includes('pregnant') ? `<p class="care">${T('While you’re pregnant or have recently given birth, check with your midwife or doctor before you start, and skip exercises that feel wrong.')}</p>` : ''}<p class="note">${T('Check with a doctor first if you have heart problems, chest pain, dizziness when you exert yourself or uncontrolled high blood pressure.')}</p>`,
      () => `<fieldset><legend>${T('Skills you’d love to learn')}</legend>${C('t-sk', Train.SKILLS.map(k => { const m = Moves.path(k).list[0]; return [k, Moves.path(k).name, Object.keys(m.needs).length ? T('Opens at: {0}', Object.entries(m.needs).map(([id, n]) => needText({ m: Moves.get(id), n })).join(` ${T('and')} `)) : T('Open from the start')]; }), D.skills, true)}<small>${T('Optional, one or two works best. The basic exercises lead up to them.')}</small></fieldset>`];
    UI.sheet(STEPS[i], `<form id="tform">${body[i]()}<footer><button class="btn main">${i < 2 ? T('Next') : Train.state() ? T('Save the plan') : T('Next: find your level')}</button></footer></form>`, null, i ? () => { read(i); setup(i - 1); } : null);
    const f = $('#tform'); f.onchange = e => { if (e.target.name === 't-days') { read(i); D.days = +e.target.value; D.weekdays = null; const y = $('#sheet').scrollTop; setup(i); $('#sheet').scrollTop = y; f.isConnected; } };
    f.onsubmit = async e => { e.preventDefault(); read(i); if (i === 0 && D.weekdays.length !== D.days) return UI.toast(T('Choose {0} days', D.days)); UI.turn(1); if (i < 2) return setup(i + 1); const old = Train.state(); await save(); if (old) { UI.close(); UI.toast(T('Plan saved')); } else test(); };
  }
  function read(i) { const f = $('#tform'); if (!f) return; const all = n => [...f.querySelectorAll(`[name="${n}"]:checked`)].map(e => e.value); if (i === 0) { D.days = +all('t-days')[0] || D.days; D.weekdays = all('t-wd'); D.minutes = +all('t-min')[0] || 35; } if (i === 1) { const mine = ['bar', 'dip', 'low', 'rings']; D.equipment = [...D.equipment.filter(x => !mine.includes(x)), ...all('t-eq')]; D.sore = all('t-sore'); } if (i === 2) D.skills = all('t-sk'); }
  async function save() {
    const s = Train.state(), p = prof(); await Store.put({ levels: {}, best: {}, since: UI.today(), ...(s || {}), id: 'train', kind: 'train', days: D.days, minutes: D.minutes, weekdays: D.weekdays, sore: D.sore, skills: D.skills });
    if (Store.get('profile')) await Store.put({ ...p, equipment: D.equipment, days: D.days }); D = null; pickDay = null;
  }

  /* ---------- finding your level ---------- */
  function test() {
    const g = Train.gear(), s = Train.state(), list = Train.TESTS.filter(([id, , e]) => (!e || g.has(e)) && Train.allowed(Moves.get(id)));
    UI.sheet(T('Find your level'), `<p class="lead">${T('How many good ones can you do in a row? Guess if you like, or warm up and try. Leave blank what you haven’t tried, and you start from the first step there.')}</p><form id="tests">${list.map(([id, k]) => { const m = Moves.get(id); return `<div class="testrow"><button type="button" class="fbtn" data-see="${id}" aria-label="${T('Show {0}', esc(m.name))}">${Figure.still(m)}</button><label for="t-${id}"><b>${esc(m.name)}</b><small>${k === 'h' ? T('seconds') : m.side ? T('reps on your weaker side') : T('reps')}</small></label><span class="box"><input id="t-${id}" name="${id}" inputmode="numeric" maxlength="3" autocomplete="off" value="${s?.best?.[id] || ''}" placeholder="0"></span></div>`; }).join('')}<footer><button class="btn main">${T('Set my level')}</button></footer></form>`);
    const f = $('#tests'); f.querySelectorAll('[data-see]').forEach(b => b.onclick = () => { const v = Object.fromEntries(new FormData(f)); UI.turn(1); moveSheet(b.dataset.see, () => { test(); Object.entries(v).forEach(([k, x]) => { const e = $('#t-' + k); if (e) e.value = x; }); }); });
    f.onsubmit = async e => { e.preventDefault(); const v = {}; for (const [k, x] of new FormData(f)) { const n = UI.read(x); if (n === null) continue; if (!(n >= 0 && n <= 600)) return UI.invalid('t-' + k, T('Enter a number, or leave it blank.')); v[k] = Math.round(n); }
      const r = Train.place(v), old = Train.state(); await Store.put({ ...old, levels: { ...(old.levels || {}), ...r.levels }, best: { ...(old.best || {}), ...r.best } }); UI.close(); tab = 'plan'; Main.view === 'train' ? Main.draw() : Main.go('train'); UI.toast(T('Your plan is ready')); };
  }

  /* ---------- page ---------- */
  const TABS = [['plan', 'plan', T('Workout')], ['skills', 'leaf', T('Skill tree')], ['library', 'search', T('Exercises')], ['history', 'progress', T('History')]];
  Views.train = () => `<div class="page train"><header class="page-top"><h1>${T('Train')}</h1></header><div class="ftabs" data-slide="ttabs" role="group" aria-label="${T('Training section')}">${TABS.map(([v, i, l]) => `<button class="${['skills', 'history'].includes(v) ? 'adv' : ''}" data-act="tr-tab" data-v="${v}" aria-pressed="${v === tab}">${icon(i, v === tab ? 'go' : '')}<span>${l}</span></button>`).join('')}</div>${{ plan, skills, library, history: historyTab }[tab]()}</div>`;
  Views.train.after = root => {
    Figure.play(); const q = $('#m-q', root); if (!q) return; const re = () => { $('#m-out').innerHTML = rows(); };
    q.oninput = () => { F.q = q.value.trim(); re(); }; $('#m-p', root).onchange = e => { F.path = e.target.value; re(); }; $('#m-e', root).onchange = e => { F.mine = e.target.checked; re(); };
  };
  /* The training card on Today */
  function card(d) {
    if (d !== UI.today()) return ''; const s = Train.state(), ses = Player.session();
    if (ses) return `<button class="row ex tcard" data-act="tr-resume">${thumb(Moves.get('pushup'))}<span><b>${NAMES[ses.name] || esc(ses.name)}</b><small>${T('You have a workout in progress')}</small></span><span class="go-t">${T('Continue')}</span></button>`;
    if (!s) return `<button class="row ex tcard" data-act="go" data-v="train">${thumb(Moves.get('pushup'))}<span><b>${T('Build a training plan')}</b><small>${T('Bodyweight strength at home, from your level')}</small></span>${icon('right')}</button>`;
    if (!Train.isDay(d) || Store.on('workout', d).length) return ''; const w = Train.build(Train.nextDay());
    return `<button class="row ex tcard" data-act="go" data-v="train">${thumb(Moves.get(w.items[0]?.id || 'pushup'))}<span><b>${NAMES[w.name]}</b><small>${T('Planned for today, about {0} min', w.minutes)}</small></span>${icon('right')}</button>`;
  }

  Object.assign(Act, {
    'tr-tab': b => { tab = b.dataset.v; Main.view === 'train' ? Main.swap() : Main.go('train'); }, 'tr-setup': () => { D = null; setup(0); }, 'tr-test': test,
    'tr-day': b => { pickDay = +b.dataset.v; Main.draw(); }, 'tr-start': b => { const w = Train.build(+b.dataset.v); pickDay = null; Player.start(w); }, 'tr-resume': () => Player.resume(),
    'tr-drop': () => { const s = Player.session(); Player.drop(); Main.draw(); UI.toast(T('Workout discarded'), T('Undo'), () => { Player.keep(s); Main.draw(); }); },
    'tr-full': async b => { await Store.put({ ...Train.state(), skipLight: b.dataset.v }); }, 'tr-past': b => past(b.dataset.id),
    'tr-del': async b => { const undo = await Train.remove(b.dataset.id); UI.close(); UI.toast(T('Workout deleted'), T('Undo'), undo); },
    'tr-level': async b => { const m = Moves.get(b.dataset.v), old = Train.state(); await Train.setLevel(m); UI.close(); UI.toast(T('{0} is now in your plan', m.name), T('Undo'), () => Store.put(old)); },
    path: b => pathSheet(b.dataset.v), move: b => { const o = $('#sheet').open; if (o) UI.turn(1); moveSheet(b.dataset.v, o ? here : null); }
  });
  return { NAMES, EQUIP, JOINTS, amount, sets, range, needText, thumb, card, moveSheet, OPT_LOW: EQUIP.low };
})();
