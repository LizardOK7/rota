/* Food: the nutrient wheel, the best-foods sheet, and everything you've saved. */
(() => {
  const { $, esc, icon, n0, n1, field } = UI, { show, by, get } = Nutri; let tab = 'plan', span = 'day';
  const SHORT = { protein: 'Pro', fibre: 'Fib', ala: 'ALA', lc: 'Ω3', a: 'A', c: 'C', d: 'D', e: 'E', k: 'K', b1: 'B1', b2: 'B2', b3: 'B3', b5: 'B5', b6: 'B6', fol: 'Fol', b12: 'B12', cho: 'Cho', ca: 'Ca', fe: 'Fe', mg: 'Mg', ph: 'P', pot: 'K+', zn: 'Zn', cu: 'Cu', mn: 'Mn', se: 'Se' };
  const prof = () => Store.get('profile') || {}, ringOld = {};

  /* Average of the last 7 full days that have food, or one day */
  function data() {
    const T0 = UI.today(), d = Main.date;
    if (span === 'day') return { list: Store.on('food', d), days: 1 };
    const days = Array.from({ length: 7 }, (_, i) => UI.shift(T0, -i - 1)).filter(x => Store.on('food', x).length);
    return { list: days.flatMap(x => Store.on('food', x)), days: days.length || 1, none: !days.length };
  }
  function stats(t) {
    const { list, days, none } = data(), p = prof();
    const v = {}; Nutri.L.forEach(n => { const s = Nutri.total(list, n.k), g = Nutri.goal(n.k, p, t); v[n.k] = { v: s.v / days, known: s.known, goal: g, pc: g ? s.v / days / g * 100 : null }; });
    const all = list.reduce((s, r) => s + (r.kcal || 0), 0), full = list.filter(r => Object.keys(r.n || {}).filter(k => by[k] && 'vm'.includes(by[k].group)).length >= 12).reduce((s, r) => s + (r.kcal || 0), 0);
    return { v, list, days, none, cover: all ? full / all : 0 };
  }

  function wheel(s) {
    const W = Nutri.wheel, C = 190, a = i => (i + .5) / W.length * Math.PI * 2 - Math.PI / 2, at = (i, r) => [C + r * Math.cos(a(i)), C + r * Math.sin(a(i))].map(x => x.toFixed(1));
    const cls = { o: 'p', v: 'c', m: 'f' }, done = W.filter(n => s.v[n.k].pc >= 99.5).length;
    return `<div class="dial nwheel"><svg viewBox="0 0 380 380" aria-hidden="true">${W.map((n, i) => { const [x, y] = at(i, 74), [u, w] = at(i, 154), [lx, ly] = at(i, 176), pc = Math.min(100, s.v[n.k].pc || 0), old = ringOld[n.k] || 0; ringOld[n.k] = pc;
      return `<g class="petal ${cls[n.group]} ${pc >= 99.5 ? 'full' : ''}" data-act="nutrient" data-v="${n.k}"><path class="hit-area" d="M${at(i, 62)}L${at(i, 188)}"/><path class="bed" d="M${x} ${y}L${u} ${w}"/><path class="val" pathLength="100" d="M${x} ${y}L${u} ${w}" stroke-dasharray="${old} 200" data-pc="${pc.toFixed(1)}" style="opacity:${old || pc > 1 ? 1 : 0}"/><text x="${lx}" y="${+ly + 4.5}">${SHORT[n.k]}</text></g>`; }).join('')}</svg>
      <div class="mid"><strong data-k="nut" data-n="${done}">${done}</strong><span>${T('of {0} reached', W.length)}</span></div></div>`;
  }

  /* Good everyday sources of a nutrient that suit this person, one from each food group first */
  const LIVER = /liver/i;
  function sources(k, count = 3) {
    const p = prof(), preg = (p.conditions || []).includes('pregnant');
    const l = Foods.core().filter(f => !'YA'.includes(f.cat) && !/x/.test(f.flags) && !(LIVER.test(f.en) && (preg || k !== 'none')) && !(preg && k === 'caf') && Foods.suits(f, p)).map(f => [get({ n: f.n }, k), f]).filter(x => x[0] > 0).map(([v, f]) => [v * f.serve / 100, f]).sort((a, b) => b[0] - a[0]);
    const seen = new Set(), out = []; for (const x of l) { const g = 'HX'.includes(x[1].cat) ? 'H' : 'NS'.includes(x[1].cat) ? 'N' : x[1].cat; if (!seen.has(g)) { seen.add(g); out.push(x); } if (out.length === count) break; } return out;
  }
  const chip = ([v, f], k, goal) => `<button class="src" data-act="show-food" data-id="${f.id}">${icon(f.cat, 'cat')}<span><b>${esc(f.name)}</b><small>${T('{0} {1} in {2} g', show(v), by[k].unit, n1(f.serve))}</small></span>${goal ? `<em>${Math.round(v / goal * 100)}%</em>` : ''}</button>`;

  function nutrients(t) {
    if (t.mode === 'none') return `<div class="page"><div class="why"><p>${t.reason === 'missing' ? Targets.WHY.missing : T('Daily nutrient goals aren’t shown with your settings. Under Best foods you can still see which foods are rich in what.')}</p></div></div>`;
    const s = stats(t), ready = Foods.state === 'ready', logged = s.list.length;
    const gaps = logged && ready && s.cover > .5 ? Nutri.wheel.filter(n => s.v[n.k].pc < 70 && s.v[n.k].known > .6).sort((a, b) => s.v[a.k].pc - s.v[b.k].pc).slice(0, 3) : [];
    const line = n => { const x = s.v[n.k], over = n.group === 'x' && x.pc > 100; return `<button class="nl ${over ? 'over' : ''}" data-act="nutrient" data-v="${n.k}"><span>${n.name}</span><b>${logged && x.known === 0 ? T('Unknown') : `${x.known < .8 && logged ? T('at least ') : ''}${show(x.v)}`}${x.goal ? `<i> / ${show(x.goal)}` : '<i>'} ${n.unit}</i></b><div class="bar"><div style="width:${Math.min(100, x.pc || 0)}%"></div></div></button>`; };
    const group = (g, title, note = '') => `<section class="ng g-${g}"><h2>${title}</h2>${note}${Nutri.L.filter(n => n.group === g).map(line).join('')}</section>`;
    return `<div class="today"><div class="field-top">${Nature.scene()}<header class="date"><div><h1>${T('Nutrients')}</h1><p>${span === 'day' ? `${UI.dayName(Main.date)}, ${UI.fmt(Main.date, { day: 'numeric', month: 'long' })}` : s.none ? T('No food logged in the last 7 days') : `${T('Average of {0} logged {1} this past week', s.days, T(s.days === 1 ? 'day' : 'days'))}`}</p></div></header>
      <div class="seg-ctl on-field" data-slide="nspan" role="group" aria-label="${T('Period')}"><button data-act="nspan" data-v="day" aria-pressed="${span === 'day'}">${T('One day')}</button><button data-act="nspan" data-v="week" aria-pressed="${span === 'week'}">${T('7-day average')}</button></div>
      ${wheel(s)}<p class="wkey"><span class="p">${T('Protein, fibre and omega-3')}</span><span class="c">${T('Vitamins')}</span><span class="f">${T('Minerals')}</span></p></div>
      <div class="log">${Nature.shore()}${tabs()}${!logged ? `<div class="empty"><p>${T('Add a food from the search and its vitamins and minerals fill in here.')}</p><button class="btn main" data-act="log">${T('Add food')}</button></div>` : s.cover < .95 ? `<p class="care">${T('Vitamins and minerals are known for {0}% of the energy you logged. Quick adds and some labels leave them out, so real totals may be higher.', Math.round(s.cover * 100))}</p>` : ''}
      ${gaps.length ? `<section class="gaps"><h2>${T('Worth adding')}</h2>${gaps.map(n => `<div class="gap-row"><h3>${n.name} <span>${T('{0}% of your goal', Math.round(s.v[n.k].pc))}</span></h3><div class="srcs">${sources(n.k).map(x => chip(x, n.k, s.v[n.k].goal)).join('')}</div></div>`).join('')}${span === 'day' ? `<p class="note">${T('One low day doesn’t matter. The 7-day average says more.')}</p>` : ''}</section>` : ''}
      <div class="cols"><div>${group('o', T('Protein, fibre and omega-3'))}${group('m', T('Minerals'))}<p class="note">${['f', 'mv', 'ev'].every(x => Foods.allows(prof(), x)) ? T('Iodine isn’t in the USDA data. Iodised salt, fish, dairy and eggs are the main sources.') : T('Iodine isn’t in the USDA data. Fish, dairy and eggs are the usual sources, so check that your salt is iodised or your plant drink has iodine added.')}</p></div><div>${group('v', T('Vitamins'))}${group('x', T('Keep an eye on'))}${group('i', T('For information'))}</div></div>
      <details><summary>${T('Where the goals come from')}</summary><p>${T('Vitamins and minerals use the US and Canadian Dietary Reference Intakes for your age and sex. EPA, DHA and caffeine use EFSA figures. Your own country may set slightly different numbers. {0}', (prof().conditions || []).includes('pregnant') ? T('Needs change during pregnancy and breastfeeding, and these goals don’t include that. Follow your midwife or doctor.') : '')}</p><p>${T('Food values are from USDA Standard Reference 28. Cooking, season and soil change real food, so treat them as good estimates.')}</p></details></div></div>`;
  }

  /* One nutrient: what it does, where yours came from, and what would help */
  function nutrientSheet(k) {
    const n = by[k], t = Main.targetsFor(Main.date), p = prof(), s = stats(t), x = s.v[k], on = t.mode === 'full';
    const m = new Map(); s.list.forEach(r => { const v = get(r, k); if (v) m.set(Foods.label(r), (m.get(Foods.label(r)) || 0) + v / s.days); });
    const from = [...m].sort((a, b) => b[1] - a[1]).slice(0, 5), top = from[0]?.[1] || 1, src = Foods.state === 'ready' && 'vmo'.includes(n.group) ? sources(k, 5) : [];
    UI.sheet(n.name, `${on && s.list.length ? `<div class="answer small"><strong>${show(x.v)}</strong><span>${n.unit}</span>${x.goal ? `<small>${T('{0}% of {1} {2} {3}', Math.round(x.pc), n.group === 'x' ? T('the daily limit of') : '', show(x.goal), n.unit)}</small>` : ''}</div>` : ''}
      <p>${n.role}</p><p class="tipline">${icon('leaf', 'go')}<span>${Nutri.advice(n, prof()).tip}</span></p>${Nutri.advice(n, prof()).care ? `<p class="care">${n.care}</p>` : ''}
      ${from.length ? `<h3>${span === 'day' ? T('Where it came from') : T('Where it came from, per day')}</h3>${from.map(([a, v]) => `<div class="fromrow"><span>${esc(a)}</span><b>${show(v)} ${n.unit}</b><div class="bar"><div style="width:${v / top * 100}%"></div></div></div>`).join('')}` : ''}
      ${src.length ? `<h3>${T('Good sources for you, per serving')}</h3><div class="srcs">${src.map(y => chip(y, k, on ? x.goal : 0)).join('')}</div>` : ''}
      ${'vmo'.includes(n.group) ? `<div class="btns"><button class="btn quiet edge" data-act="best-for" data-v="${k}">${T('See every food ranked')}</button></div>` : ''}`);
    Eat.reset({ mode: 'log', meal: Log.mealNow() }); Eat.begin(() => { if ($('#sheet h2')?.textContent !== n.name) nutrientSheet(k); });
  }

  /* ---------- best foods sheet ---------- */
  const B = { k: 'protein', per: 'serve', cat: '', q: '', fit: true, sort: 'v', up: false, n: 40, pick: [] };
  const COLS = [['kcal', 'kcal', T('Energy')], ['protein', 'g', T('Protein')], ['fibre', 'g', T('Fibre')], ['fat', 'g', T('Fat')], ['carbs', 'g', T('Carbs')]];
  function rows() {
    const p = prof(), q = Foods.plain(B.q.trim());
    const l = Foods.core().filter(f => (!B.cat || f.cat === B.cat) && (!q || (f.hay + f.desc).includes(q)) && (!B.fit || Foods.suits(f, p))).map(f => { const m = B.per === 'serve' ? f.serve / 100 : B.per === 'kcal' ? (f.n.kcal > 4 ? 100 / f.n.kcal : NaN) : 1, x = get({ n: f.n }, B.k); return { f, m, v: x === undefined ? null : x * m }; }).filter(r => !Number.isNaN(r.m) && (B.cat || q || B.per !== 'kcal' || !'Y'.includes(r.f.cat)));
    const key = r => B.sort === 'name' ? r.f.name : B.sort === 'v' ? r.v : r.f.n[B.sort] == null ? null : r.f.n[B.sort] * r.m;
    return l.sort((a, b) => { const x = key(a), y = key(b); if (x === null) return 1; if (y === null) return -1; const c = typeof x === 'string' ? x.localeCompare(y, LOC) : x - y; return B.up ? c : -c; });
  }
  function table() {
    const t = Main.targetsFor(UI.today()), H = Log.hidden(), n = by[B.k], g = t.mode === 'full' ? Nutri.goal(B.k, prof(), t) : null, all = rows(), top = Math.max(...all.map(r => r.v || 0), .0001), cols = H ? COLS.filter(c => c[0] !== 'kcal') : COLS;
    const th = (k, l, c = '') => `<th class="${c}" aria-sort="${B.sort === k ? (B.up ? 'ascending' : 'descending') : 'none'}"><button data-act="bsort" data-v="${k}">${l}</button></th>`;
    return `${all.length ? `<table class="best"><thead><tr><th class="ck"><span class="vh">${T('Compare')}</span></th>${th('name', T('Food'), 'name')}${th('v', n.unit)}${g ? `<th>${T('Goal')}</th>` : ''}${cols.filter(c => c[0] !== B.k).map(c => th(c[0], c[2], 'wide')).join('')}</tr></thead><tbody>${all.slice(0, B.n).map(({ f, m, v }) => `<tr><td class="ck"><label><input type="checkbox" data-pick="${f.id}" ${B.pick.includes(f.id) ? 'checked' : ''} aria-label="${T('Compare {0}', esc(f.name))}"><i>${icon('check')}</i></label></td>
      <td class="name"><button data-act="show-food" data-id="${f.id}">${icon(f.cat, 'cat')}<span><b>${esc(f.name)}</b><small>${B.per === 'serve' ? `${n1(f.serve)} g` : B.per === 'kcal' ? `${n0(m * 100)} g` : Foods.CATS[f.cat]}</small></span></button><div class="bar"><div style="width:${(v || 0) / top * 100}%"></div></div></td>
      <td class="num">${v === null ? `<small>${T('Unknown')}</small>` : show(v)}</td>${g ? `<td class="num pc">${v === null ? '' : Math.round(v / g * 100) + '%'}</td>` : ''}${cols.filter(c => c[0] !== B.k).map(c => `<td class="num wide">${f.n[c[0]] == null ? '' : show(f.n[c[0]] * m)}</td>`).join('')}</tr>`).join('')}</tbody></table>${all.length > B.n ? `<button class="btn quiet edge more-btn" data-act="bmore">${T('Show {0} more of {1}', Math.min(60, all.length - B.n), all.length)}</button>` : ''}` : `<div class="empty"><p>${T('No food fits these filters. Try another group, or turn off “Only foods that suit me”.')}</p></div>`}`;
  }
  function best() {
    if (Foods.state !== 'ready') return `<div class="page">${head(T('Best foods'))}<div class="skeleton">${'<i></i>'.repeat(8)}</div></div>`;
    const n = by[B.k], opt = g => Nutri.L.filter(x => x.group === g).map(x => `<option value="${x.k}" ${x.k === B.k ? 'selected' : ''}>${x.name}</option>`).join('');
    const p = prof(), limits = (p.diet && p.diet !== 'any') || (p.allergies || []).length || p.dislikes;
    return `<div class="page">${head(T('Best foods'))}<div class="bestbar"><label class="field" for="b-k"><span>${T('Rich in')}</span><span class="box"><select id="b-k"><optgroup label="${T('Protein, fibre and omega-3')}">${opt('o')}</optgroup><optgroup label="${T('Vitamins')}">${opt('v')}</optgroup><optgroup label="${T('Minerals')}">${opt('m')}</optgroup><optgroup label="${T('Keep an eye on')}">${opt('x')}</optgroup></select></span></label>
      <label class="field" for="b-cat"><span>${T('Food group')}</span><span class="box"><select id="b-cat"><option value="">${T('All groups')}</option>${Object.entries(Foods.CATS).map(([k, l]) => `<option value="${k}" ${k === B.cat ? 'selected' : ''}>${l}</option>`).join('')}</select></span></label>
      <label class="field" for="b-q"><span>${T('Find')}</span><span class="box"><input id="b-q" type="search" value="${esc(B.q)}" placeholder="${T('Any food')}" autocomplete="off"></span></label></div>
      <div class="seg-ctl" data-slide="bper" role="group" aria-label="${T('Amount')}">${[['serve', T('Per serving')], ['100', T('Per 100 g')], ['kcal', T('Per 100 kcal')]].filter(x => !(Log.hidden() && x[0] === 'kcal')).map(([v, l]) => `<button data-act="bper" data-v="${v}" aria-pressed="${v === B.per}">${l}</button>`).join('')}</div>
      ${limits ? `<label class="switch"><input type="checkbox" id="b-fit" ${B.fit ? 'checked' : ''}><i></i><span><b>${T('Only foods that suit me')}</b><small>${T('Uses your diet, allergies and dislikes. Always check labels')}</small></span></label>` : ''}
      <p class="tipline">${icon('leaf', 'go')}<span>${Nutri.advice(n, p).tip}</span></p>${Nutri.advice(n, p).care ? `<p class="care">${n.care}</p>` : ''}<div id="b-t">${table()}</div>
      <p class="note">${T('{0} everyday foods from USDA Standard Reference 28. Servings are typical portions chosen for this app. Raw liver, fish and similar are listed cooked where possible.', n0(Foods.core().length))}</p></div>
      <div class="savebar ${B.pick.length > 1 ? 'on' : ''}" id="cmpbar" ${B.pick.length > 1 ? '' : 'inert'}><button class="btn quiet" data-act="bclear">${T('Clear')}</button><button class="btn main" data-act="compare">${icon('compare')}${T('Compare')} <span id="cmpn">${B.pick.length}</span> ${T('foods')}</button></div>`;
  }
  function compare() {
    const fs = B.pick.map(Foods.find), H = Log.hidden(), keys = [...(H ? [] : [['kcal', T('Energy'), 'kcal']]), ['carbs', T('Carbs'), 'g'], ['fat', T('Fat'), 'g'], ...Nutri.L.filter(n => n.group !== 'i' || n.k === 'sugar').map(n => [n.k, n.name, n.unit, n.group])];
    const m = f => B.per === 'serve' ? f.serve / 100 : B.per === 'kcal' ? 100 / f.n.kcal : 1;
    UI.sheet(T('Compare foods'), `<p class="lead">${B.per === 'serve' ? T('For one serving of each') : B.per === 'kcal' ? T('For 100 kcal of each') : T('For 100 g of each')}</p><table class="cmp"><thead><tr><th></th>${fs.map(f => `<th>${icon(f.cat, 'go')}<br>${esc(f.name)}<small>${n0(m(f) * 100)} g</small></th>`).join('')}</tr></thead><tbody>${keys.map(([k, l, u, g]) => { const v = fs.map(f => { const x = get({ n: f.n }, k); return x === undefined ? null : x * m(f); }), mx = Math.max(...v.map(x => x || 0)); return `<tr><th scope="row">${l}<small>${u}</small></th>${v.map(x => `<td class="${x !== null && x === mx && mx > 0 && 'vmo'.includes(g || '-') ? 'win' : ''}">${x === null ? `<small>${T('Unknown')}</small>` : show(x)}<div class="bar"><div style="width:${mx ? (x || 0) / mx * 100 : 0}%"></div></div></td>`).join('')}</tr>`; }).join('')}</tbody></table>`);
  }

  /* ---------- saved things ---------- */
  function mine() {
    const H = Log.hidden(), k = v => H || v == null ? '' : `<em>${n0(v)}</em>`, R = Store.all('recipe'), M = Store.all('meal'), F = Store.all('myfood'), S = Store.all('fav').map(f => Foods.find(f.food)).filter(Boolean);
    const row = (r, ic, sub, v) => `<button class="row" data-act="mine-edit" data-id="${esc(r.id)}" data-f="${esc(r.id)}">${icon(ic, 'cat')}<span><b>${esc(r.name)}</b><small>${esc(sub)}</small></span>${k(v)}</button>`;
    const none = t => `<p class="lead">${t}</p>`;
    return `<div class="page">${head(T('My foods'))}<div class="pair"><section><header class="head"><h2>${T('Recipes')}</h2><button class="btn quiet" data-act="recipe-new">${icon('plus')}${T('New')}</button></header>${R.map(r => { const f = Foods.find(r.id); return row(r, 'recipe', `${T('{0} servings, {1} ingredients', n1(r.servings), r.items.length)}`, f.n.kcal == null ? null : f.n.kcal * f.serve / 100); }).join('') || none(T('Build a recipe from its ingredients and log it by the serving.'))}</section>
      <section><h2>${T('Saved meals')}</h2>${M.map(m => row(m, 'dinner', m.items.map(Foods.label).join(', '), m.items.reduce((s, x) => s + (x.kcal || 0), 0))).join('') || none(T('On Today, open the menu beside a meal and choose “Save as a meal”.'))}</section>
      <section><header class="head"><h2>${T('Your own foods')}</h2><button class="btn quiet" data-act="mine-new">${icon('plus')}${T('New')}</button></header>${F.map(f => row(f, 'Y', [f.brand, f.barcode && T('has barcode'), T('per 100 g')].filter(Boolean).join(', '), f.n.kcal)).join('') || none(T('Foods you add from a label or a barcode appear here.'))}</section>
      <section><h2>${T('Starred')}</h2>${S.map(f => `<button class="row" data-act="show-food" data-id="${esc(f.id)}">${icon(f.cat, 'cat')}<span><b>${esc(f.name)}</b><small>${T('per 100 g')}</small></span>${k(f.n.kcal)}</button>`).join('') || none(T('Open a food and tap its star to keep it close.'))}</section></div></div>`;
  }

  const tabs = () => `<div class="ftabs" data-slide="ftabs" role="group" aria-label="${T('Food section')}">${[['plan', 'plan', T('Plan')], ['recipes', 'recipe', T('Recipes')], ['shop', 'shop', T('Shopping')], ['nutrients', 'leaf', T('Nutrients')], ['best', 'best', T('Best foods')], ['mine', 'star', T('My foods')]].map(([v, i, l]) => `<button class="${['plan', 'recipes', 'shop'].includes(v) ? '' : 'adv'}" data-act="ftab" data-v="${v}" aria-pressed="${v === tab}">${icon(i, v === tab ? 'go' : '')}<span>${l}</span></button>`).join('')}</div>`;
  const head = t => `<header class="page-top"><h1>${t}</h1></header>${tabs()}`;

  Views.food = () => Kitchen.pages[tab] ? `<div class="page kitchen">${head({ plan: T('Meal plan'), recipes: T('Recipes'), shop: T('Shopping list') }[tab])}${Foods.state === 'ready' ? Kitchen.pages[tab]() : `<div class="skeleton">${'<i></i>'.repeat(8)}</div>`}</div>` : tab === 'best' ? best() : tab === 'mine' ? mine() : nutrients(Main.targetsFor(Main.date)).replace('<div class="page"><div class="why">', `<div class="page">${head(T('Nutrients'))}<div class="why">`);
  Views.food.after = root => {
    if (Foods.state === 'idle' || Foods.state === 'failed') Foods.load().then(ok => ok && Main.view === 'food' && Main.draw());
    const go = () => root.querySelectorAll('.petal .val').forEach((p, i) => { p.style.transitionDelay = i * 14 + 'ms'; p.style.strokeDasharray = `${p.dataset.pc} 200`; p.style.opacity = p.dataset.pc > 1 ? 1 : 0; });
    root.offsetWidth; requestAnimationFrame(go); setTimeout(go, 80);
    const bar = $('.ftabs', root), cur = bar && bar.querySelector('[aria-pressed=true]'); if (cur) bar.scrollLeft = cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2;
    if (Kitchen.pages[tab]) return Foods.state === 'ready' && Kitchen.after(root, tab);
    const T0 = $('#b-t', root); if (!T0) return; const re = () => { T0.innerHTML = table(); };
    $('#b-k', root).onchange = e => { B.k = e.target.value; B.sort = 'v'; B.up = false; B.n = 40; Main.draw(); };
    $('#b-cat', root).onchange = e => { B.cat = e.target.value; B.n = 40; re(); }; $('#b-q', root).oninput = e => { B.q = e.target.value; B.n = 40; re(); };
    const fit = $('#b-fit', root); if (fit) fit.onchange = e => { B.fit = e.target.checked; re(); };
    T0.onchange = e => { const id = e.target.dataset.pick; if (!id) return; if (e.target.checked) { if (B.pick.length === 3) { e.target.checked = false; return UI.toast(T('You can compare three foods at a time')); } B.pick.push(id); } else B.pick = B.pick.filter(x => x !== id); const b = $('#cmpbar'); b.classList.toggle('on', B.pick.length > 1); b.inert = B.pick.length < 2; $('#cmpn').textContent = B.pick.length; };
  };
  Object.assign(Act, {
    ftab: b => { tab = b.dataset.v; Main.swap(); }, nspan: b => { span = b.dataset.v; Main.draw(); }, nutrient: b => nutrientSheet(b.dataset.v),
    bper: b => { B.per = b.dataset.v; Main.draw(); }, bmore: () => { B.n += 60; $('#b-t').innerHTML = table(); }, bsort: b => { const v = b.dataset.v; if (B.sort === v) B.up = !B.up; else { B.sort = v; B.up = v === 'name'; } $('#b-t').innerHTML = table(); },
    bclear: () => { B.pick = []; Main.draw(); }, compare, 'best-for': b => { B.k = b.dataset.v; B.sort = 'v'; B.up = false; B.cat = ''; B.q = ''; tab = 'best'; UI.close(); Main.view === 'food' ? setTimeout(Main.swap, 180) : Main.go('food'); },
    'open-tab': b => { tab = b.dataset.v; UI.close(); Main.view === 'food' ? setTimeout(Main.swap, UI.$('#sheet').open ? 180 : 0) : Main.go('food'); },
    'open-nutrients': () => { tab = 'nutrients'; span = 'day'; Main.go('food'); }
  });
  /* Small summary for the Today screen */
  Views.food.brief = (d, t) => {
    const list = Store.on('food', d); if (t.mode !== 'full' || !list.some(r => Object.keys(r.n || {}).length > 8)) return '';
    const p = prof(), W = Nutri.wheel, v = W.map(n => Math.min(100, Nutri.total(list, n.k).v / Nutri.goal(n.k, p, t) * 100));
    return `<button class="nbrief adv" data-act="open-nutrients"><span class="spark" aria-hidden="true">${W.map((n, i) => `<i class="${{ o: 'p', v: 'c', m: 'f' }[n.group]}" style="--v:${v[i].toFixed(0)}%"></i>`).join('')}</span><span><b>${T('{0} of {1} nutrients reached', v.filter(x => x >= 99.5).length, W.length)}</b><small>${T('See what’s low and what would help')}</small></span>${icon('right')}</button>`;
  };
})();
