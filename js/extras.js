/* Supplements, achievements, search across the app, and export to a spreadsheet. */
var Extras = (() => {
  const { $, esc, icon, n0, n1 } = UI, today = () => UI.today();

  /* ---------- supplements ---------- */
  const WHEN = [['any', T('Any time')], ['morning', T('Morning')], ['food', T('With food')], ['evening', T('Evening')]];
  /* Notes appear when a name matches. They say what it's for and what to watch, never how much to take. */
  const KNOW = [
    [/kreatin|creatin/i, 's', T('Creatine'), T('One of the best-studied supplements for strength and short, hard efforts. Weight can rise a little at first from water. Ask a doctor first if you have kidney disease.')],
    [/d-?vitamin|vitamin d|d3/i, 'm', T('Vitamin D'), T('Useful if you’re low, which is common in northern winters. A blood test tells you. Very high doses over time are harmful.')],
    [/omega|fish oil|fiskolja|algolja|algae oil/i, 'm', T('Omega-3'), T('A sensible option if you rarely eat oily fish. Talk to your doctor if you take blood thinners.')],
    [/iron|järn/i, 's', T('Iron'), T('Works well for iron deficiency, but only take it if a blood test shows you need it. Keep it locked away from children, because an overdose is dangerous.')],
    [/b-?12/i, 's', T('Vitamin B12'), T('Necessary if you eat vegan, and sometimes after 50 or with certain medicines.')],
    [/magnesium/i, 'w', T('Magnesium'), T('Helps if you get too little. Evidence for better sleep or fewer cramps is weak. High doses upset the stomach.')],
    [/zin[ck]/i, 'w', T('Zinc'), T('Only helps testosterone or immunity if you’re short of it. Long-term high doses block copper.')],
    [/biotin/i, 'w', T('Biotin'), T('Rarely needed, and it can give false results in blood tests, including thyroid and heart tests. Tell whoever takes the test.')],
    [/ashwag/i, 'w', T('Ashwagandha'), T('Small studies suggest a little less stress. Rare liver injuries are reported, and it isn’t suitable in pregnancy, with thyroid disease or with several medicines.')],
    [/melaton/i, 'm', T('Melatonin'), T('Best for jet lag and a body clock that runs late, less so for ordinary poor sleep. Ask a doctor or pharmacist before regular use.')],
    [/folsyra|folic|folat/i, 's', T('Folic acid'), T('Recommended before and early in pregnancy, because it lowers the risk of certain birth defects.')],
    [/koffein|caffeine|pre-?workout|pwo/i, 's', T('Caffeine'), T('Improves performance, and costs sleep if you take it late. Count it together with coffee.')],
    [/protein/i, 's', T('Protein powder'), T('Just a handy food. It adds nothing if your meals already reach your protein target.')],
    [/multi/i, 'w', T('Multivitamin'), T('A backup for gaps, not a shortcut. Check that it doesn’t double up with your other supplements.')]];
  const LABEL = { s: T('Strong evidence'), m: T('Moderate evidence'), w: T('Weak evidence') }, badge = k => `<span class="ev ev-${k}">${LABEL[k]}</span>`;
  const note = n => KNOW.find(k => k[0].test(n)), supps = () => Store.all('supp').sort((a, b) => (a.order || 0) - (b.order || 0));
  function suppBox(d) {
    const l = supps(); if (!l.length) return ''; const on = new Set(Store.on('supplog', d).map(x => x.supp));
    return `<section class="habits" data-f="supps"><header class="head"><h2>${icon('pill')}${T('Supplements')}</h2><span>${T('{0} of {1}', l.filter(x => on.has(x.id)).length, l.length)}</span><button class="round" data-act="supps" aria-label="${T('Edit supplements')}">${icon('edit')}</button></header>${l.map(s => `<button class="tick" data-act="supp-tick" data-id="${esc(s.id)}" id="s-${esc(s.id)}" aria-pressed="${on.has(s.id)}"><i>${icon('check')}</i><span>${esc(s.name)}<small>${[s.dose && esc(s.dose), s.when && s.when !== 'any' && WHEN.find(w => w[0] === s.when)?.[1].toLowerCase()].filter(Boolean).join(', ')}</small></span></button>`).join('')}</section>`;
  }
  function suppSheet() {
    const l = supps(), from = UI.shift(today(), -29), log = Store.all('supplog').filter(x => x.date >= from);
    UI.sheet(T('Supplements'), `${l.map(s => { const k = note(s.name); return `<div class="supp"><div class="row still"><span><b>${esc(s.name)}</b><small>${[s.dose && esc(s.dose), WHEN.find(w => w[0] === s.when)?.[1].toLowerCase(), T('{0} of the last 30 days', log.filter(x => x.supp === s.id).length)].filter(Boolean).join(', ')}</small></span><button class="round" data-act="supp-del" data-id="${esc(s.id)}" aria-label="${T('Delete {0}', esc(s.name))}">${icon('trash')}</button></div>${k ? `<p>${badge(k[1])} ${k[3]}</p>` : ''}</div>`; }).join('')}
      <form id="sform" novalidate><h3>${T('Add a supplement')}</h3><div class="two">${UI.field(T('Name'), 'su-name', `maxlength="60" list="su-list"`)}${UI.field(T('Amount'), 'su-dose', 'maxlength="40"', '', '', T('As written on your label'))}</div><datalist id="su-list">${KNOW.map(k => `<option value="${k[2]}">`).join('')}</datalist><fieldset><legend>${T('When')}</legend>${UI.choices('su-when', WHEN, 'any')}</fieldset><footer><button class="btn main">${T('Add')}</button></footer></form><p class="note">${T('Rota doesn’t recommend doses. Follow the label, and check with a pharmacist if you take medicine, are pregnant or have a health condition.')}</p>`);
    $('#sform').onsubmit = async e => { e.preventDefault(); const name = $('#su-name').value.trim(); if (!name) return UI.invalid('su-name', T('Enter a name.')); await Store.put({ kind: 'supp', name, dose: $('#su-dose').value.trim(), when: $('[name=su-when]:checked').value, order: Date.now() }); suppSheet(); };
  }

  /* ---------- achievements ---------- */
  const best = id => Train.best(id), kinds = d => new Set(Store.on('food', d).flatMap(f => { const x = f.food && Foods.find?.(f.food); return x ? (x.items ? x.items.map(i => i.f) : [x]).filter(y => 'FBVLRUGPNS'.includes(y.cat)).map(y => y.id) : []; }));
  function plants() { let top = 0; const mon = Train.monday(today()); for (let w = 0; w < 8; w++) { const s = new Set(); for (let i = 0; i < 7; i++) kinds(UI.shift(mon, i - w * 7)).forEach(x => s.add(x)); top = Math.max(top, s.size); } return top; }
  const days = k => new Set(Store.all(k).map(x => x.date)).size, run = () => { const s = new Set(['food', 'activity', 'habitlog', 'water', 'sleep'].flatMap(k => Store.all(k).map(x => x.date))); return Calc.streak(s, today(), UI.shift); };
  /* None of these reward eating less or weighing less */
  const LIST = [
    ['seed', 'leaf', T('First seed'), T('Log your first meal'), () => Store.all('food').length, 1], ['week', 'today', T('A full week'), T('Log food on 7 days'), () => days('food'), 7], ['month', 'today', T('Well rooted'), T('Log food on 30 days'), () => days('food'), 30], ['hundred', 'today', T('Old oak'), T('Log food on 100 days'), () => days('food'), 100], ['run', 'bolt', T('In rhythm'), T('Reach 21 active days in a run'), run, 21],
    ['plants', 'V', T('Colourful week'), T('Eat 15 different plant foods in one week'), plants, 15], ['plants30', 'V', T('Whole garden'), T('Eat 30 different plant foods in one week'), plants, 30], ['cook', 'recipe', T('Home cook'), T('Eat 10 meals from recipes'), () => Store.all('food').filter(f => /^r:/.test(f.food || '')).length, 10], ['plan', 'plan', T('Planner'), T('Plan 10 meals ahead'), () => Store.all('plan').length, 10],
    ['w1', 'train', T('First workout'), T('Finish a workout'), () => Store.all('workout').length, 1], ['w12', 'train', T('A month of strength'), T('Finish 12 workouts'), () => Store.all('workout').length, 12], ['w50', 'train', T('Strong trunk'), T('Finish 50 workouts'), () => Store.all('workout').length, 50], ['push', 'activity', T('Ten clean push-ups'), T('Do 10 push-ups in one set'), () => best('pushup'), 10], ['pull', 'activity', T('Chin over the bar'), T('Do your first pull-up or chin-up'), () => Math.max(best('pullup'), best('chinup')), 1], ['hand', 'activity', T('Upside down'), T('Hold a wall handstand for 30 seconds'), () => best('wallhs'), 30], ['free', 'activity', T('Free balance'), T('Hold a free handstand for 10 seconds'), () => Math.max(best('freehs'), best('kickup')), 10], ['pistol', 'activity', T('One leg is enough'), T('Do a pistol squat on each side'), () => best('pistol'), 1],
    ['sleep', 'sleep', T('Sleeping well'), T('Sleep 7 hours or more on 14 nights'), () => Store.all('sleep').filter(s => Calc.sleepHours(s.bed, s.wake) >= 7).length, 14], ['check', 'leaf', T('Listening in'), T('Check in on 14 days'), () => Store.all('checkin').length, 14], ['breath', 'wind', T('Calm water'), T('Breathe slowly for 30 minutes in total'), () => Store.all('breath').reduce((s, b) => s + b.minutes, 0), 30], ['mob', 'activity', T('Supple as a birch'), T('Do 10 mobility sessions'), () => Store.all('activity').filter(a => a.type === 'mobility').length, 10], ['habit', 'check', T('It’s a habit'), T('Tick habits 50 times'), () => Store.all('habitlog').length, 50]];
  const state = () => LIST.map(([id, ic, name, how, f, n]) => { let v = 0; try { v = f() || 0; } catch {} return { id, ic, name, how, v: Math.min(v, n), n, got: v >= n }; });
  function awards() {
    const l = state(), g = l.filter(a => a.got).length, row = a => `<li class="${a.got ? 'got' : ''}"><span class="medal">${icon(a.ic)}</span><b>${a.name}</b><small>${a.how}</small>${a.got ? '' : `<i style="--v:${a.v / a.n * 100}%"></i><small>${n0(a.v)} / ${n0(a.n)}</small>`}</li>`;
    UI.sheet(T('Achievements'), `<p class="lead">${T('{0} of {1} earned. Nothing here rewards eating less or weighing less.', g, l.length)}</p><ul class="medals">${[...l.filter(a => a.got), ...l.filter(a => !a.got).sort((a, b) => b.v / b.n - a.v / a.n)].map(row).join('')}</ul>`);
  }
  /* Quietly notices new ones a moment after something was saved */
  let at; function notice() { clearTimeout(at); at = setTimeout(() => { if (document.hidden || $('#sheet').open || $('#player')?.open) return; const l = state().filter(a => a.got).map(a => a.id), old = Store.local.get('medals'); if (!old) return Store.local.set('medals', l); const n = l.filter(x => !old.includes(x)); if (!n.length) return; Store.local.set('medals', [...old, ...n]); const a = LIST.find(x => x[0] === n[0]); UI.toast(T('Achievement: {0}', a[2]), T('See it'), awards); Nature.leaves(8); }, 1200); }

  /* ---------- search ---------- */
  const PAGES = () => [[T('Help'), 'help', () => { UI.close(); Main.go('help'); }], [T('Text size and view'), 'text', () => Act['view-set']()], [T('Today'), 'today', () => Main.go('today')], [T('Meal plan'), 'plan', () => Act['open-tab']({ dataset: { v: 'plan' } })], [T('Recipes'), 'recipe', () => Act['open-tab']({ dataset: { v: 'recipes' } })], [T('Shopping list'), 'shop', () => Act['open-tab']({ dataset: { v: 'shop' } })], [T('Best foods for each nutrient'), 'best', () => Act['open-tab']({ dataset: { v: 'best' } })], [T('Workout'), 'train', () => { Act['tr-tab']({ dataset: { v: 'plan' } }); }], [T('Skill tree'), 'leaf', () => Act['tr-tab']({ dataset: { v: 'skills' } })], [T('Targets'), 'targets', () => Main.go('targets')], [T('Weight and weekly review'), 'progress', () => { ProgressTab('sum'); Main.go('progress'); Main.draw(); }], [T('Measurements and photos'), 'weight', () => { ProgressTab('body'); Main.go('progress'); Main.draw(); }], [T('Strength and muscle balance'), 'activity', () => { ProgressTab('strength'); Main.go('progress'); Main.draw(); }], [T('Recovery'), 'leaf', () => { ProgressTab('rec'); Main.go('progress'); Main.draw(); }], [T('Breathing'), 'wind', () => Act.breathe()], [T('Caffeine'), 'W', () => Act.caffeine()], [T('Supplements'), 'pill', suppSheet], [T('Achievements'), 'star', awards], [T('Hormones and food tips'), 'recipe', () => Main.go('learn')], [T('Back up'), 'down', () => Act.backup()], [T('Export to a spreadsheet'), 'copy', csvSheet], [T('Theme, language and units'), 'palette', () => Main.go('you')]];
  let hits = [];
  function search() {
    UI.sheet(T('Search'), `<div class="find"><label class="box" for="gs">${icon('search')}<input id="gs" type="search" placeholder="${T('Food, exercise, hormone or page')}" autocomplete="off" aria-label="${T('Search everything')}"></label></div><div id="gs-out" role="status"></div>`);
    const q = $('#gs'), out = $('#gs-out'); const go = () => {
      const s = Foods.plain(q.value.trim()), has = x => Foods.plain(x).includes(s), G = []; hits = [];
      const add = (t, l) => { if (l.length) G.push([t, l]); };
      if (!s) add(T('Go to'), PAGES().slice(3, 11).map(([n, i, f]) => [n, i, '', f]));
      else {
        add(T('Go to'), PAGES().filter(p => has(p[0])).slice(0, 4).map(([n, i, f]) => [n, i, '', f]));
        add(T('Help'), Guide.find(s, has).slice(0, 4)); add(T('Learn'), Learn.find(s).slice(0, 5)); add(T('Exercises'), Moves.list.filter(m => has(m.hay)).slice(0, 5).map(m => [m.name, 'train', Moves.path(m.path).name, () => TrainUI.moveSheet(m.id, search.again)]));
        const r = (Foods.book || []).filter(f => has(f.name)).slice(0, 4); add(T('Recipes'), r.map(f => [f.name, 'recipe', `${f.min} min`, () => Act['recipe-open']({ dataset: { id: f.id } })]));
        const f = Foods.state === 'ready' ? Foods.search(q.value.trim()).filter(x => !x.items).slice(0, 5) : []; add(T('Foods'), f.map(x => [x.name, x.cat || 'food', Log.hidden() ? '' : T('{0} kcal per 100 g', n0(x.n.kcal || 0)), () => { Eat.reset({ mode: 'log', meal: Log.mealNow() }); Eat.begin(() => Eat.detail(x)); }]));
      }
      out.innerHTML = G.map(([t, l]) => `<h3>${t}</h3>${l.map(([n, i, sm, fn]) => { hits.push(fn); return `<button class="row" data-act="hit" data-v="${hits.length - 1}">${icon(i, 'cat')}<span><b>${esc(n)}</b>${sm ? `<small>${esc(sm)}</small>` : ''}</span></button>`; }).join('')}`).join('') || `<p class="lead">${T('Nothing found. Try another word.')}</p>`;
    };
    q.oninput = go; q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); out.querySelector('.row')?.click(); } }; if (search.last) q.value = search.last; search.last = ''; go(); q.focus(); Foods.load().then(go);
  }
  search.again = () => search();

  /* ---------- spreadsheet export ---------- */
  const act = a => Log.MOVES[a.type] || a.type;
  const SETS = { food: [T('Food'), [T('Date'), T('Time'), T('Meal'), T('Food'), T('Grams'), 'kcal', T('Protein'), T('Carbs'), T('Fat')], () => Store.all('food').map(f => [f.date, f.at, Log.MEALS.find(m => m[0] === f.meal)?.[1], Foods.label(f), f.grams, f.kcal, f.protein, f.carbs, f.fat])], weight: [T('Weight'), [T('Date'), 'kg'], () => Store.all('weight').map(w => [w.date, w.kg])], measure: [T('Measurements'), [T('Date'), ...Body.PARTS.map(p => p[1] + ' (cm)')], () => Store.all('measure').map(m => [m.date, ...Body.PARTS.map(p => m[p[0]])])], sleep: [T('Sleep'), [T('Date'), T('Fell asleep'), T('Woke up'), T('Hours')], () => Store.all('sleep').map(s => [s.date, s.bed, s.wake, Math.round(Calc.sleepHours(s.bed, s.wake) * 100) / 100])], sets: [T('Workouts'), [T('Date'), T('Exercise'), T('Set number'), T('Reps or seconds'), T('Left in reserve')], () => Store.all('workout').flatMap(w => { const c = {}; return w.sets.map(s => [w.date, Moves.get(s.m)?.name || s.m, c[s.m] = (c[s.m] || 0) + 1, s.v, s.left]); })], activity: [T('Movement'), [T('Date'), T('Time'), T('Type'), T('Minutes')], () => Store.all('activity').map(a => [a.date, a.at, act(a), a.minutes])], water: [T('Water'), [T('Date'), T('Time'), 'ml'], () => Store.all('water').map(w => [w.date, w.at, w.ml])], check: [T('Recovery'), [T('Date'), T('Energy'), T('Muscle soreness'), T('Stress')], () => Store.all('checkin').map(c => [c.date, c.energy, c.sore, c.stress])] };
  /* Swedish Excel expects semicolons and decimal commas. Text that could run as a formula is made harmless. */
  function csv(k) {
    const [, head, f] = SETS[k], sv = LANG === 'sv', sep = sv ? ';' : ',', cell = v => { if (v == null) return ''; if (typeof v === 'number') return sv ? String(v).replace('.', ',') : String(v); let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /["\n;,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return '\ufeff' + [head, ...f().sort((a, b) => String(a[0]) < String(b[0]) ? -1 : String(a[0]) > String(b[0]) ? 1 : 0)].map(r => r.map(cell).join(sep)).join('\r\n');
  }
  function csvSheet() {
    UI.sheet(T('Export to a spreadsheet'), `<p>${T('Saves one table at a time as a CSV file that opens in Excel, Numbers and Google Sheets. This is for reading. To move your data, use Back up.')}</p>${Object.entries(SETS).map(([k, [n, , f]]) => { const c = f().length; return `<button class="row" data-act="csv" data-v="${k}" ${c ? '' : 'disabled'}><span><b>${n}</b><small>${T('{0} rows', n0(c))}</small></span>${icon('down')}</button>`; }).join('')}`);
  }

  Object.assign(Act, {
    supps: suppSheet, 'supp-tick': async b => { const id = `sl-${b.dataset.id}-${Main.date}`; Store.get(id) ? await Store.remove(id) : await Store.put({ id, kind: 'supplog', date: Main.date, supp: b.dataset.id }); },
    'supp-del': async b => { const old = await Store.remove(b.dataset.id); suppSheet(); UI.toast(T('Deleted'), T('Undo'), async () => { const { deleted, ...r } = old; await Store.put(r); if ($('#sheet').open) suppSheet(); }); },
    awards, search, hit: b => { const f = hits[+b.dataset.v]; search.last = $('#gs')?.value || ''; UI.turn(0); UI.close(); setTimeout(() => { search.last = ''; f(); }, UI.calm() ? 0 : 190); },
    'csv-open': csvSheet, csv: async b => { const k = b.dataset.v, slug = { food: 'food', weight: 'weight', measure: 'measurements', sleep: 'sleep', sets: 'workouts', activity: 'movement', water: 'water', check: 'recovery' }[k]; if (await UI.saveFile(`rota-${slug}-${today()}.csv`, csv(k), 'text/csv')) UI.toast(T('File saved')); }
  });
  return { suppBox, notice, awards, state, csv, search, badge, LABEL };
})();
