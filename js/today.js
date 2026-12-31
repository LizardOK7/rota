/* Today: the 24-hour dial, then the day's log. */
(() => {
  const { esc, icon, n0, n1, U } = UI;
  const C = 180, last = {};
  /* Noon sits at the top and midnight at the bottom, so the day arcs over like the sun. */
  const hour = t => { const [h, m] = t.split(':').map(Number); return h + m / 60; };
  const pt = (h, r) => { const a = (h - 12) * Math.PI / 12; return [C + r * Math.sin(a), C - r * Math.cos(a)].map(v => +v.toFixed(2)); };
  const arc = (a, b, r) => { const [x, y] = pt(a, r), [u, v] = pt(b, r); return `M${x} ${y}A${r} ${r} 0 ${((b - a + 24) % 24) > 12 ? 1 : 0} 1 ${u} ${v}`; };

  /* True once when a number has changed, so its icon moves in reply */
  const was = {}; const fresh = (k, v) => { const x = was[k] !== undefined && was[k] !== v; was[k] = v; return x; };

  const sum = (l, k) => l.reduce((s, r) => s + (r[k] || 0), 0);

  function dial(d, t, foods) {
    const waters = Store.on('water', d), moves = Store.on('activity', d), sleep = Store.on('sleep', d)[0];
    const full = t.mode === 'full', kcal = sum(foods, 'kcal');
    const parts = [['p', sum(foods, 'protein') * 4], ['c', sum(foods, 'carbs') * 4], ['f', sum(foods, 'fat') * 9]];
    const known = parts.reduce((s, x) => s + x[1], 0);
    parts.push(['u', Math.max(0, kcal - known)]);
    const all = parts.reduce((s, x) => s + x[1], 0) || 1, share = full ? Math.min(1, kcal / t.kcal) * 100 : 0;
    let from = 0;
    const ring = parts.map(([k, v]) => {
      const len = v / all * share, old = last[k] || [0, 0], s = `<circle class="seg ${k}" cx="180" cy="180" r="104" pathLength="100" data-to="${len.toFixed(2)},${from.toFixed(2)}" stroke-dasharray="${old[0]} 100" stroke-dashoffset="${-old[1]}" style="${len < .05 && old[0] < .05 ? 'opacity:0' : ''}"/>`;
      last[k] = [len.toFixed(2), from.toFixed(2)]; from += len; return s;
    }).join('');
    const ticks = Array.from({ length: 96 }, (_, i) => { const h = i / 4, big = i % 24 === 0, mid = i % 4 === 0, a = pt(h, 146), b = pt(h, big ? 158 : mid ? 153 : 149.5); return `<path class="${big ? 'big' : mid ? 'mid' : ''}" d="M${a}L${b}"/>`; }).join('');
    const names = [[12, '12'], [18, '18'], [0, '0'], [6, '6']].map(([h, l]) => { const [x, y] = pt(h, 169); return `<text x="${x}" y="${y + 4}">${l}</text>`; }).join('');
    const marks = [
      sleep ? `<path class="m-sleep" d="${arc(hour(sleep.bed), hour(sleep.wake), 132)}"><title>${T('Asleep {0} to {1}', esc(sleep.bed), esc(sleep.wake))}</title></path>` : '',
      ...moves.map(m => { const a = hour(m.at || '12:00'); return `<path class="m-move" d="${arc(a, a + Math.max(.3, Math.min(12, m.minutes / 60)), 132)}"><title>${T('{0}, {1} min', esc(Log.MOVES[m.type] || T('Movement')), n0(m.minutes))}</title></path>`; }),
      ...waters.map(w => { const [x, y] = pt(hour(w.at || '12:00'), 132); return `<circle class="m-water" cx="${x}" cy="${y}" r="3.5"/>`; }),
      ...foods.map(f => { const [x, y] = pt(hour(f.at || '12:00'), 132); return `<circle class="m-food" cx="${x}" cy="${y}" r="${full ? Math.max(4.5, Math.min(9.5, Math.sqrt((f.kcal || 100) / 9))).toFixed(1) : 6}"><title>${esc(Foods.label(f))}</title></circle>`; })
    ].join('');
    const isToday = d === UI.today();
    let hand = ''; if (isToday) { const h = hour(UI.time()); hand = `<g class="hand"><path d="M${pt(h, 120)}L${pt(h, 143)}"/></g>`; }
    const left = full ? t.kcal - kcal : 0;
    const mid = full
      ? `<strong data-k="left" data-n="${Math.abs(left)}">${n0(Math.abs(left))}</strong><span>${left >= 0 ? T('kcal left') : T('kcal over target')}</span><button class="eaten" data-act="go" data-v="targets" aria-label="${T('{0} of {1} eaten. Open targets', n0(kcal), n0(t.kcal))}">${T('{0} of {1} eaten', n0(kcal), n0(t.kcal))}</button>`
      : t.reason === 'missing' ? `<button class="btn sun" data-act="go" data-v="you">${T('Finish your profile')}</button><small>${T('to see your targets')}</small>`
      : `<strong data-k="meals" data-n="${foods.length}">${foods.length}</strong><span>${foods.length === 1 ? T('meal logged') : T('meals logged')}</span>`;
    const label = full ? `${T('{0} of {1} kilocalories eaten', n0(kcal), n0(t.kcal))}` : `${T('{0} meals logged', foods.length)}`;
    last.pond = share;
    return `<div class="dial"><svg viewBox="0 0 360 360" role="img" aria-label="${label}">
      <g class="rings">${[84, 72, 60, 48].map(r => `<circle cx="180" cy="180" r="${r}"/>`).join('')}</g>
      <g class="ticks">${ticks}</g>${Nature.pond(share, last.pond || 0)}<g class="names">${names}</g><circle class="track" cx="180" cy="180" r="104"/>
      <g transform="rotate(-90 180 180)">${ring}</g>${marks}${hand}</svg><div class="mid">${mid}</div></div>`;
  }

  function macros(t, foods) {
    if (t.mode !== 'full') return '';
    return `<ul class="macros adv">${[['p', T('Protein'), 'protein'], ['c', T('Carbs'), 'carbs'], ['f', T('Fat'), 'fat']].map(([c, l, k]) => {
      const v = sum(foods, k), pc = Math.min(100, v / t[k] * 100), old = last['m' + k] || 0; last['m' + k] = pc;
      return `<li class="${c}"><span>${l}</span><b><i data-k="${k}" data-n="${Math.round(v)}">${n0(v)}</i> / ${n0(t[k])} g</b><div class="bar"><div style="width:${old}%" data-w="${pc}"></div></div></li>`; }).join('')}</ul>`;
  }

  const isActive = () => new Set([...Store.all('food'), ...Store.all('activity'), ...Store.all('habitlog'), ...Store.all('water'), ...Store.all('sleep')].map(r => r.date));

  function week(d, active) {
    const mon = UI.shift(d, -((UI.day(d).getDay() + 6) % 7)), now = UI.today();
    return `<div class="week"><button class="round" data-act="day" data-d="${UI.shift(d, -7)}" aria-label="${T('Previous week')}">${icon('left')}</button>
      ${Array.from({ length: 7 }, (_, i) => { const x = UI.shift(mon, i), f = x > now;
        return `<button class="day ${active.has(x) ? 'has' : ''} ${x === now ? 'now' : ''}" data-act="day" data-d="${x}" ${f ? 'disabled' : ''} ${x === d ? 'aria-current="date"' : ''} aria-label="${UI.fmt(x, { weekday: 'long', day: 'numeric', month: 'long' })}${active.has(x) ? T(', has entries') : ''}"><span>${UI.fmt(x, { weekday: 'narrow' })}</span><b>${UI.day(x).getDate()}</b></button>`; }).join('')}
      <button class="round" data-act="day" data-d="${UI.shift(d, 7) > now ? now : UI.shift(d, 7)}" ${d === now ? 'disabled' : ''} aria-label="${T('Next week')}">${icon('right')}</button></div>`;
  }

  /* One suggestion, chosen by plain rules from what's been logged. */
  const PROTEIN = [
    [T('cooked lentils'), ''], [T('tofu'), 's'], [T('edamame beans'), 's'], [T('chickpeas'), ''], [T('plain skyr or Greek yoghurt'), 'mv'], [T('cottage cheese'), 'mv'], [T('eggs'), 'ev'], [T('salmon'), 'f'], [T('tinned tuna'), 'f'], [T('chicken breast'), 'M']];
  const proteinIdeas = p => PROTEIN.filter(([n, fl]) => Foods.allows(p, fl, n)).slice(-3).map(x => x[0]);
  function suggestion(d, t, foods, p) {
    if (d !== UI.today()) return null;
    const h = new Date().getHours(), drunk = sum(Store.on('water', d), 'ml');
    const done = Store.local.get('hint') || {}, ok = k => done[k] !== d;
    const list = [];
    const lastBackup = Store.local.get('backupAt') || Store.local.get('startedAt') || Date.now();
    if (Store.size > 25 && Date.now() - lastBackup > 14 * 864e5) list.push(['backup', T('Your last backup is more than two weeks old. Your data lives only on this device, so save a fresh copy.'), T('Back up'), 'backup']);
    const tr = Calc.trend(Store.all('weight')).pop();
    if (t.mode === 'full' && tr && p.weightKg && Math.abs(tr.trend - p.weightKg) >= 1.5 && UI.shift(tr.date, 7) >= d)
      list.push(['reweigh', `${T('Your weight trend is now {0}, but your targets still use {1}.', U.weight(tr.trend), U.weight(p.weightKg))}`, T('Review targets'), 'reweigh']);
    if (t.mode === 'full' && h >= 15 && foods.length) {
      const gap = t.protein - sum(foods, 'protein'), ideas = proteinIdeas(p);
      if (gap > 25 && ideas.length) list.push(['protein', `${T('You have about {0} g of protein left today. {1} would help close it.', n0(gap), ideas.join(', ').replace(/, ([^,]*)$/, ` ${T('or')} $1`).replace(/^./, c => c.toUpperCase()))}`, T('Add food'), 'log', 'food']);
    }
    if (h >= 9 && drunk < t.waterMl * Math.min(1, (h - 7) / 14) * .6) list.push(['water', `${T('You’re at {0} of water so far. A glass now would help you catch up.', U.volume(drunk))}`, T('Add a glass'), 'glass']);
    if (h < 12 && !Store.on('sleep', d).length) list.push(['sleep', T('How long did you sleep? It takes a few seconds to add while you still remember.'), T('Add sleep'), 'log', 'sleep']);
    const w = Store.all('weight').map(x => x.date).sort().pop();
    if (t.mode === 'full' && (!w || UI.shift(w, 7) <= d)) list.push(['weigh', T('It’s been a week since your last weigh-in. Once or twice a week is plenty to see the trend.'), T('Add weight'), 'log', 'weight']);
    return list.find(x => ok(x[0])) || null;
  }

  function meals(d, foods, full) {
    const now = d === UI.today() ? Log.mealNow() : '', yd = UI.shift(d, -1), before = Store.on('food', yd);
    return `<section class="meals"><h2>${T('Food')}</h2>${Log.MEALS.map(([k, l]) => {
      const list = foods.filter(f => (f.meal || 'snack') === k).sort((a, b) => (a.at || '') < (b.at || '') ? -1 : 1);
      const rep = !list.length && before.some(f => (f.meal || 'snack') === k);
      return `<div class="meal ${k === now ? 'now-meal' : ''}" data-f="m-${k}"><header><h3>${icon(k)}${l}</h3>${full && list.length ? `<span>${n0(sum(list, 'kcal'))} kcal</span>` : ''} <button class="round adv" data-act="meal-menu" data-meal="${k}" aria-label="${T('More for {0}', l.toLowerCase())}">${icon('more')}</button><button class="addb" data-act="log" data-kind="food" data-meal="${k}" aria-label="${T('Add to {0}', l.toLowerCase())}">${icon('plus')}${T('Add')}</button></header>${rep ? `<div class="meal-more"><button class="btn quiet" data-act="repeat" data-meal="${k}">${icon('copy')}${T('Same as yesterday')}</button></div>` : !list.length && k === now && !Kitchen.planned(d, k).length ? `<div class="meal-more"><button class="btn quiet" data-act="ideas" data-meal="${k}">${icon('recipe')}${T('Give me ideas')}</button></div>` : ''}
        ${Kitchen.planned(d, k).map(x => Kitchen.ghost(x, full)).join('')}${list.map(f => `<button class="row" data-act="edit" data-id="${esc(f.id)}" data-f="${esc(f.id)}"><span><b>${esc(Foods.label(f))}</b>${full && (f.protein != null || f.carbs != null || f.fat != null) ? `<small>${[[T('Protein'), f.protein], [T('carbs'), f.carbs], [T('fat'), f.fat]].map(([n, v]) => `${n} ${v == null ? T('unknown') : n0(v) + ' g'}`).join(', ')}</small>` : full ? `<small>${T('Protein, carbs and fat unknown')}</small>` : ''}</span>${full ? `<em>${f.kcal == null ? T('Unknown') : n0(f.kcal)}</em>` : `<em>${esc(f.at || '')}</em>`}</button>`).join('')}</div>`; }).join('')}${Views.food.brief(d, Main.targetsFor(d))}</section>`;
  }

  function waterBox(d, t) {
    const ml = sum(Store.on('water', d), 'ml'), pc = Math.min(100, ml / t.waterMl * 100), old = last.water ?? 0; last.water = pc; const moved = fresh('water', ml);
    return `<section class="water" data-f="water"><h2>${icon('water', moved ? 'go' : '')}${T('Water')}</h2><div class="tank"><div class="fill" style="--h:${old}%" data-h="${pc}"><svg viewBox="0 0 400 12" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6c33-8 67-8 100 0s67 8 100 0 67-8 100 0 67 8 100 0v6H0z"/></svg></div>
      <p><strong>${U.volume(ml)}</strong><span>${T('of {0}', U.volume(t.waterMl))}</span></p>
      <button class="round" data-act="unglass" aria-label="${T('Remove the last drink')}" ${ml ? '' : 'disabled'}>${icon('minus')}</button><button class="addb" data-act="glass" aria-label="${T('Add a glass, {0}', U.volume(glass()))}">${icon('plus')}${U.volume(glass())}</button></div></section>`;
  }
  const glass = () => Store.get('settings')?.glassMl || 250;

  function movement(d, p) {
    const list = Store.on('activity', d), mon = UI.shift(d, -((UI.day(d).getDay() + 6) % 7));
    const wk = Array.from({ length: 7 }, (_, i) => UI.shift(mon, i)), acts = Store.all('activity').filter(a => wk.includes(a.date));
    const days = new Set(acts.map(a => a.date)).size, mins = sum(acts, 'minutes'), plan = p.days || 3;
    return `<section data-f="move"><header class="head"><h2>${icon('activity', fresh('move', mins) ? 'go' : '')}${T('Movement')}</h2><button class="addb" data-act="log" data-kind="activity" aria-label="${T('Add movement')}">${icon('plus')}${T('Add')}</button></header>
      <p class="lead">${T('{0} of {1} active days this week{2}', days, plan, mins ? `${T(', {0} minutes in total', n0(mins))}` : '')}</p>
      <div class="pips" aria-hidden="true">${Array.from({ length: Math.max(plan, days) }, (_, i) => `<i class="${i < days ? 'on' : ''}"></i>`).join('')}</div>
      ${list.map(a => `<button class="row" data-act="edit" data-id="${esc(a.id)}"><span><b>${esc(Log.MOVES[a.type] || T('Movement'))}</b><small>${T('{0} at {1}', esc(({ easy: T('Easy'), moderate: T('Moderate'), hard: T('Hard') })[a.effort] || ''), esc(a.at))}</small></span><em>${n0(a.minutes)} min</em></button>`).join('')}</section>`;
  }
  function sleepBox(d) {
    const s = Store.on('sleep', d)[0], h = s && Calc.sleepHours(s.bed, s.wake);
    return `<section data-f="sleep"><header class="head"><h2>${icon('sleep', fresh('sleep', h || 0) ? 'go' : '')}${T('Sleep')}</h2>${s ? '' : `<button class="addb" data-act="log" data-kind="sleep" aria-label="${T('Add sleep')}">${icon('plus')}${T('Add')}</button>`}</header>
      ${s ? `<button class="row" data-act="edit" data-id="${esc(s.id)}"><span><b>${T('{0} h {1} min', Math.floor(h), Math.round(h % 1 * 60))}</b><small>${T('{0} to {1}', esc(s.bed), esc(s.wake))}</small></span></button>` : `<p class="lead">${T('Last night isn’t logged.')}</p>`}${d === UI.today() && Recovery.last() ? `<button class="link adv" data-act="caffeine">${icon('W')}${T('Last coffee today by {0}', Recovery.last())}</button>` : ''}</section>`;
  }

  const IDEAS = [T('Walk for 10 minutes'), T('Vegetables with two meals'), T('Stretch before bed'), T('No screens in bed'), T('Read 10 pages')];
  function habits(d) {
    const list = Store.all('habit').sort((a, b) => (a.order || 0) - (b.order || 0)), logs = new Set(Store.on('habitlog', d).map(l => l.habit));
    const done = list.filter(h => logs.has(h.id)).length;
    return `<section class="habits ${list.length ? '' : 'adv'}" data-f="habits"><header class="head"><h2>${icon('check', fresh('habits', done) ? 'go' : '')}${T('Habits')}</h2>${list.length ? `<span>${T('{0} of {1}', done, list.length)}</span>` : ''}<button class="addb" data-act="habits" aria-label="${T('Add or edit habits')}">${icon('plus')}${T('Add')}</button></header>
      ${list.length ? list.map(h => `<button class="tick" data-act="habit" data-f="${esc(h.id)}" data-id="${esc(h.id)}" aria-pressed="${logs.has(h.id)}" id="h-${esc(h.id)}"><i>${icon('check')}</i>${esc(T.known(h.name))}</button>`).join('')
      : `<p class="lead">${T('Pick one small thing to repeat every day.')}</p><div class="chips">${IDEAS.slice(0, 3).map(x => `<button data-act="newhabit" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`}</section>`;
  }

  Views.today = () => {
    const d = Main.date, p = Store.get('profile') || {}, t = Main.targetsFor(d), foods = Store.on('food', d), active = isActive();
    const s = Calc.streak(active, UI.today(), UI.shift), tip = suggestion(d, t, foods, p), full = t.mode === 'full', first = Guide.first(d);
    return `<div class="today"><div class="field-top">${Nature.scene()}<header class="date"><div><h1>${UI.dayName(d)}</h1><p>${UI.fmt(d, { day: 'numeric', month: 'long', weekday: UI.dayName(d) === UI.fmt(d, { weekday: 'long' }) ? undefined : 'long' })}</p></div>
      <div class="dright">${d !== UI.today() ? `<button class="btn ghost" data-act="day" data-d="${UI.today()}">${T('Go to today')}</button>` : ''}<button class="round" data-act="search" aria-label="${T('Search')}">${icon('search')}</button><button class="round" data-act="page-help" aria-label="${T('Help with this page')}">${icon('help')}</button></div></header>
      ${week(d, active)}<div class="wheelbox">${d === UI.today() && s > 1 ? `<button class="streak adv" data-act="streak"><b>${s}</b><span>${T('active days')}</span></button>` : ''}${dial(d, t, foods)}</div>${macros(t, foods)}</div>
      <div class="log">${Nature.shore()}${Guide.quick(d)}${first}${tip && (!first || tip[0] === 'backup') ? `<aside class="tip"><p>${esc(tip[1])}</p><div><button class="btn main" data-act="${tip[3]}" data-kind="${tip[4] || ''}">${tip[2]}</button><button class="btn quiet" data-act="dismiss" data-v="${tip[0]}">${T('Not today')}</button></div></aside>` : ''}
      <div class="cards">${Recovery.card(d)}${TrainUI.card(d)}</div><div class="cols"><div>${meals(d, foods, full)}</div><div>${waterBox(d, t)}${Extras.suppBox(d)}${habits(d)}${movement(d, p)}${sleepBox(d)}</div></div></div></div>`;
  };
  Views.today.after = root => {
    const go = () => {
      root.querySelectorAll('.seg').forEach(c => { const [l, f] = c.dataset.to.split(','); c.style.opacity = l > .05 ? 1 : 0; c.style.strokeDasharray = `${l} 100`; c.style.strokeDashoffset = -f; });
      root.querySelectorAll('[data-pond]').forEach(b => b.style.transform = `translateY(${b.dataset.pond}px)`);
      root.querySelectorAll('[data-w]').forEach(b => b.style.width = b.dataset.w + '%');
      root.querySelectorAll('[data-h]').forEach(b => b.style.setProperty('--h', b.dataset.h + '%'));
    };
    root.offsetWidth; requestAnimationFrame(go); setTimeout(go, 60);
  };

  function habitSheet() {
    const list = Store.all('habit').sort((a, b) => (a.order || 0) - (b.order || 0)), left = IDEAS.filter(i => !list.some(h => h.name === i));
    UI.sheet(T('Your habits'), `<form id="hform" novalidate class="inline">${UI.field(T('New habit'), 'h-name', `maxlength="60" placeholder="${T('Something small and clear')}"`)}<button class="btn main">${T('Add habit')}</button></form>
      ${left.length ? `<div class="chips">${left.map(x => `<button data-act="newhabit" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}
      <div class="list">${list.map(h => `<div class="row still"><span><b>${esc(T.known(h.name))}</b></span><button class="round" data-act="delhabit" data-id="${esc(h.id)}" aria-label="${T('Delete {0}', esc(T.known(h.name)))}">${icon('trash')}</button></div>`).join('')}</div>
      ${list.length ? `<p class="note">${T('Deleting a habit keeps the days you already ticked in your streak.')}</p>` : ''}`);
    UI.$('#hform').onsubmit = e => { e.preventDefault(); const v = UI.$('#h-name').value.trim(); if (!v) return UI.invalid('h-name', T('Give the habit a name.')); addHabit(v); };
  }
  async function addHabit(name) { await Store.put({ kind: 'habit', name, order: Date.now() }); if (UI.$('#sheet').open) habitSheet(); }

  Object.assign(Act, {
    day: b => Main.setDate(b.dataset.d),
    glass: () => Log.water(glass()),
    unglass: () => { const w = Store.on('water', Main.date).sort((a, b) => b.updatedAt - a.updatedAt)[0]; w && Store.remove(w.id); },
    habit: async b => {
      const id = `hl-${b.dataset.id}-${Main.date}`;
      if (Store.get(id)) await Store.remove(id);
      else { await Store.put({ id, kind: 'habitlog', date: Main.date, habit: b.dataset.id }); UI.$(`#h-${CSS.escape(b.dataset.id)}`)?.classList.add('just');
        const n = Store.all('habit').length; if (n > 1 && Store.on('habitlog', Main.date).filter(l => Store.get(l.habit)).length === n) { UI.toast(T('Every habit done today')); Nature.leaves(); } }
    },
    habits: habitSheet, newhabit: b => addHabit(b.dataset.v),
    delhabit: async b => { const old = await Store.remove(b.dataset.id); habitSheet(); UI.toast(T('Habit deleted'), T('Undo'), async () => { const { deleted, ...r } = old; await Store.put(r); if (UI.$('#sheet').open) habitSheet(); }); },
    dismiss: b => { Store.local.set('hint', { ...(Store.local.get('hint') || {}), [b.dataset.v]: UI.today() }); Main.draw(); },
    reweigh: async () => { const tr = Calc.trend(Store.all('weight')).pop(); Main.go('targets'); Targets.preset({ weightKg: Math.round(tr.trend * 10) / 10 }); },
    streak: () => UI.sheet(T('Active days'), `<p>${T('A day counts when you log anything at all: food, water, movement, sleep or a habit.')}</p><p>${T('One quiet day in any seven doesn’t break the run. Rest is part of the plan, so you never need to log something just to protect a number.')}</p>`)
  });
})();
