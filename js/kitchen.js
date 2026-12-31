/* The kitchen: recipe book, meal ideas, week plan and shopping list. */
var Kitchen = (() => {
  const { $, esc, icon, n0, n1, field } = UI;
  const prof = () => Store.get('profile') || {}, set = () => Store.get('settings') || {}, hide = () => Log.hidden();
  const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'], L = { breakfast: 'b', lunch: 'l', dinner: 'd', snack: 's' }, SHARE = { breakfast: .25, lunch: .3, dinner: .35, snack: .1 };
  const mealName = m => Log.MEALS.find(x => x[0] === m)[1];
  const monday = d => UI.shift(d, -((UI.day(d).getDay() + 6) % 7));
  const people = () => set().people || 1;
  const save = x => Store.put({ units: 'metric', ...set(), id: 'settings', kind: 'settings', ...x });
  const per = (f, k, q = 1) => (f.n[k] || 0) * f.serve / 100 * q;

  /* ---------- a bowl drawn from what's in the recipe ---------- */
  const HUE = [['tomato', '#d8402f'], ['red pepper', '#d93a2b'], ['beet', '#8a1f4f'], ['carrot', '#ef7f2a'], ['red cabbage', '#7b3b86'], ['blueberr', '#4a4f9c'], ['raspberr', '#cf2f4a'], ['strawberr', '#d6324a'], ['cranberr', '#b3213a'], ['salmon', '#f58b66'], ['cod', '#f3ece0'], ['haddock', '#f3ece0'], ['broccoli', '#4c8c3a'], ['spinach', '#2c6b35'], ['kale', '#2f6a3a'], ['banana', '#f2d777'], ['mango', '#f5a623'], ['kiwi', '#7fae3c'], ['black bean', '#3b2d33'], ['kidney', '#7d2a2a'], ['red lentil', '#e2833f'], ['chickpea', '#dcb56d'], ['avocado', '#9db84a'], ['cucumber', '#8fbf6a'], ['aubergine', '#5a3461'], ['cocoa', '#4a2c20'], ['sweet potato', '#e6843a'], ['potato', '#ecd48f'], ['squash', '#f0a23a'], ['apple', '#c94a3f'], ['pak choi', '#8dbb62'], ['peas', '#7fb548'], ['edamame', '#7fb548'], ['green bean', '#5f9e3f'], ['mangetout', '#7fb548'], ['orange', '#f39a2d'], ['pineapple', '#f4cf4e'], ['prawn', '#f39a7f'], ['onion', '#e9d3dc'], ['cabbage', '#c5d99a'], ['courgette', '#8fb35a'], ['asparagus', '#6f9e45'], ['leek', '#b7cf86'], ['date', '#6a3a24']];
  const CATHUE = { F: '#e8a13a', B: '#7a3b8f', V: '#5f9e3f', L: '#2f7d3b', R: '#e39b4b', U: '#b08d6a', G: '#e7cf9a', C: '#b9824a', P: '#c79a5b', T: '#f0e4c8', N: '#b7793f', S: '#8a6d43', H: '#f08f6b', X: '#f3a48c', O: '#dfb07e', M: '#8e4a3a', E: '#f6c945', D: '#f8f4ea', K: '#f4d27a', J: '#d59a5a' };
  const hue = f => (HUE.find(h => (f.en || f.name).toLowerCase().includes(h[0])) || [0, CATHUE[f.cat] || '#c9a36b'])[1];
  const plates = {};
  function plate(f, cls = '') {
    if (!plates[f.id]) {
      let s = [...f.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
      const parts = (f.items || []).filter(i => !'YAW'.includes(i.f.cat)).sort((a, b) => b.g - a.g).slice(0, 7), base = parts[0] ? hue(parts[0].f) : '#d59a5a', tot = parts.reduce((a, i) => a + i.g, 0) || 1; let o = '';
      parts.slice(1).forEach((p, i) => { const many = Math.max(2, Math.min(7, Math.round(2 + p.g / tot * 14))), size = 5 + Math.sqrt(p.g / tot) * 13, c = hue(p.f);
        for (let j = 0; j < many; j++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * (31 - size * .45), x = 50 + r * Math.cos(a), y = 50 + r * Math.sin(a), k = size * (.7 + rnd() * .5); o += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(k * .56).toFixed(1)}" ry="${(k * .42).toFixed(1)}" transform="rotate(${Math.round(rnd() * 180)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${c}" stroke="#0000001f" stroke-width=".7"/>`; } });
      plates[f.id] = `<circle cx="50" cy="52" r="46" fill="#00000014"/><circle cx="50" cy="50" r="46" fill="#fdfbf6"/><circle cx="50" cy="50" r="46" fill="none" stroke="#00000014"/><circle cx="50" cy="50" r="37" fill="${base}"/>${o}<path d="M22 34a34 34 0 0 1 20-14" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/>`;
    }
    return `<svg class="plate ${cls}" viewBox="0 0 100 100" aria-hidden="true">${plates[f.id]}</svg>`;
  }

  /* ---------- choosing meals ---------- */
  const PANTRY = () => new Set(Store.all('pantry').map(x => x.food));
  const main = f => (f.items || []).filter(i => !'YA'.includes(i.f.cat));
  /* Raw and cooked, fresh and frozen versions count as the same thing in the cupboard */
  const stem = f => (f.en || f.name).toLowerCase().split(/[,(]/)[0].trim();
  function owned(have) { const st = new Set([...have].map(id => Foods.find(id)).filter(Boolean).map(stem)); return f => have.has(f.id) || st.has(stem(f)); }

  /* Scores a recipe for one meal and says why. Plain rules, no AI. */
  function score(f, c) {
    const best = c.kcal ? Math.round(Math.max(.5, Math.min(2.25, c.kcal / per(f, 'kcal'))) * 100) / 100 : 1, why = []; let s = 50;
    if (c.kcal) { const off = Math.abs(per(f, 'kcal', best) - c.kcal) / c.kcal; s += 35 * Math.max(0, 1 - off * 1.6) - Math.max(0, best - 1.5) * 30; if (off < .15 && c.left) why.push([3, `${T('Fits the {0} kcal set aside for this meal', n0(c.kcal))}`]); }
    const pr = per(f, 'protein', best); if (c.protein) { s += 22 * Math.min(1, pr / c.protein); if (pr >= c.protein * .95 && pr > 18) why.push([2, `${T('{0} g of protein', n0(pr))}`]); }
    if (c.gaps && c.gaps.length) { let g = 0, top = null; c.gaps.forEach(x => { const v = (Nutri.get({ n: f.n }, x.k) || 0) * f.serve / 100 * best / x.goal; g += Math.min(1, v / Math.max(.2, x.need)); if (v >= .25 && (!top || v > top[1])) top = [x.k, v]; }); s += 22 * g / c.gaps.length; if (top) why.push([2.5, `${T('{0}% of your daily {1}', Math.round(Math.min(1, top[1]) * 100), Nutri.by[top[0]].name.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase()))}`]); }
    if (c.has) { const m = main(f), h = m.filter(i => c.has(i.f)); s += 45 * h.length / m.length; if (h.length) why.push([4, h.length === m.length ? T('You have everything') : `${T('Uses your')} ${h.slice(0, 2).map(i => low1(i.f.name.split(',')[0])).join(` ${T('and')} `)}`]); }
    if (c.recent && c.recent[f.id]) s -= c.recent[f.id] * (c.meal === 'breakfast' ? 9 : 26);
    if (f.min <= 15) { s += 3; why.push([1, `${T('Ready in {0} minutes', f.min)}`]); }
    return { f, s, q: best, why: why.sort((a, b) => b[0] - a[0]).slice(0, 2).map(w => w[1]) };
  }
  const low1 = s => s.charAt(0).toLowerCase() + s.slice(1);
  const fits = (f, m, o = {}) => f.meals.includes(L[m]) && (!o.min || f.min <= o.min) && (!o.cost || f.cost <= o.cost) && Foods.suits(f, prof());

  /* target: the calories and protein of the place being filled, when it isn't for right now */
  function ideas(meal, o = {}, target = null) {
    const d = Main.date, t = Main.targetsFor(d), eaten = Store.on('food', d), sum = k => eaten.reduce((s, x) => s + (x[k] || 0), 0), c = { meal, recent: {} };
    Store.all('food').filter(e => e.food && e.food.startsWith('r:') && e.date >= UI.shift(d, -3)).forEach(e => c.recent[e.food] = (c.recent[e.food] || 0) + 1);
    if (target) Object.assign(c, target);
    else if (t.mode === 'full') {
      /* What's left of the day is shared between the meals that haven't been eaten yet */
      const open = MEALS.filter(m => m === meal || !eaten.some(e => (e.meal || 'snack') === m)), part = SHARE[meal] / open.reduce((s, m) => s + SHARE[m], 0);
      c.kcal = Math.max(120, Math.min(t.kcal * SHARE[meal] * 1.25, (t.kcal - sum('kcal')) * part)); c.left = true; c.protein = Math.max(8, (t.protein - sum('protein')) * part);
      const p = prof(); c.gaps = Nutri.wheel.map(n => { const goal = Nutri.goal(n.k, p, t); return { k: n.k, goal, need: 1 - Nutri.total(eaten, n.k).v / goal }; }).filter(x => x.need > .3 && x.k !== 'protein').sort((a, b) => b.need - a.need).slice(0, 8);
    }
    if (o.have) { const h = PANTRY(); if (h.size) c.has = owned(h); }
    return Foods.book.filter(f => fits(f, meal, o)).map(f => score(f, c)).sort((a, b) => b.s - a.s);
  }

  /* ---------- the plan ---------- */
  const plans = d => Store.on('plan', d).sort((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal));
  const food = x => Foods.find(x.food);
  const planned = (d, m) => Store.on('plan', d).filter(x => x.meal === m && !x.done);
  const total = (d, k) => plans(d).reduce((s, x) => { const f = food(x); return s + (f ? per(f, k, x.qty) : 0); }, 0);
  let week = monday(UI.today()), day = UI.today();
  const days = () => Array.from({ length: 7 }, (_, i) => UI.shift(week, i));
  const O = () => ({ slots: ['breakfast', 'lunch', 'dinner'], min: 45, wmin: 0, cost: 0, left: true, ...(Store.local.get('fill') || {}) });

  /* Fills empty places from today on. Keeps everything you chose yourself. */
  async function fill(o, from) {
    const t = Calc.targets(prof()), used = {}, add = []; let seed = Date.now() % 1000; const jig = () => (seed = (seed * 7919 + 13) % 10007) / 10007 * 9;
    const at = (d, m) => [...plans(d), ...add.filter(a => a.date === d)].filter(x => x.meal === m);
    days().forEach(d => plans(d).forEach(x => used[x.food] = (used[x.food] || 0) + 1));
    for (const d of days()) {
      if (d < from) continue; const wk = UI.day(d).getDay() % 6 !== 0;
      for (const m of MEALS) {
        if (!o.slots.includes(m) || at(d, m).length) continue;
        if (o.left && m === 'lunch') { const y = at(UI.shift(d, -1), 'dinner').find(x => { const f = food(x); return f && f.meals && f.meals.includes('l') && f.meals.includes('p') && Foods.suits(f, prof()); }); if (y) { add.push({ date: d, meal: m, food: y.food, qty: 1, left: true }); continue; } }
        const c = { meal: m, recent: used, kcal: t.mode === 'full' ? t.kcal * SHARE[m] / o.slots.reduce((s, x) => s + SHARE[x], 0) : 0, protein: t.mode === 'full' ? t.protein * SHARE[m] / o.slots.reduce((s, x) => s + SHARE[x], 0) : 0 };
        const next = o.left && m === 'dinner' && d !== days()[6] && o.slots.includes('lunch') && !at(UI.shift(d, 1), 'lunch').length;
        const l = Foods.book.filter(f => fits(f, m, { min: wk ? o.min : o.wmin, cost: o.cost })).map(f => { const r = score(f, c); r.s += jig() + (next && f.meals.includes('l') && f.meals.includes('p') ? 9 : 0); return r; }).sort((a, b) => b.s - a.s)[0];
        if (!l) continue; used[l.f.id] = (used[l.f.id] || 0) + 1; add.push({ date: d, meal: m, food: l.f.id, qty: 1 });
      }
      if (t.mode === 'full') size([...plans(d).filter(x => !x.done), ...add.filter(a => a.date === d)], add, t, plans(d).filter(x => x.done || x.fixed));
    }
    const made = []; for (const a of add) made.push(await Store.put({ ...a, kind: 'plan', name: Foods.find(a.food).name }));
    return made;
  }
  /* Scales the day's new meals together so the day lands on its target */
  function size(all, mine, t, fixed) {
    const list = all.filter(x => mine.includes(x)); if (!list.length) return; const kc = l => l.reduce((s, x) => s + per(food(x), 'kcal', x.qty), 0), k = Math.max(.6, Math.min(2.2, (t.kcal - kc(all.filter(x => !mine.includes(x)))) / kc(list)));
    list.forEach(x => x.qty = Math.round(x.qty * k * 100) / 100);
  }

  const platesOf = n => n === 1 ? T('1 plate') : T('{0} plates', n);
  const portion = q => q === 1 ? T('1 portion') : `${T('{0} portions', n1x(q))}`;
  const n1x = q => q.toLocaleString(LOC, { maximumFractionDigits: 2 });
  /* Meals planned before the diet or allergies changed */
  const wrong = f => Foods.misfit(f, prof()).map(t => `<small class="wrong">${esc(t)}</small>`).join('');
  const misfits = () => Store.all('plan').filter(x => !x.done && x.date >= UI.today()).filter(x => { const f = food(x); return f && Foods.misfit(f, prof()).length; });
  async function refit() {
    const bad = misfits(), used = {}; Store.all('plan').filter(x => x.date >= UI.shift(UI.today(), -3)).forEach(x => used[x.food] = (used[x.food] || 0) + 1);
    for (const x of bad) {
      const old = food(x), kcal = per(old, 'kcal', x.qty), l = Foods.book.filter(f => fits(f, x.meal)).map(f => score(f, { meal: x.meal, recent: used, kcal, protein: per(old, 'protein', x.qty) })).sort((a, b) => b.s - a.s)[0];
      if (!l) { await Store.remove(x.id); continue; }
      used[l.f.id] = (used[l.f.id] || 0) + 1; const { left, ...r } = x; await Store.put({ ...r, food: l.f.id, name: l.f.name, qty: Math.round(Math.max(.6, Math.min(2.2, kcal / per(l.f, 'kcal'))) * 100) / 100 });
    }
    UI.toast(bad.length === 1 ? T('1 meal replaced') : T('{0} meals replaced', bad.length), T('Undo'), async () => { for (const x of bad) await Store.put(x); });
  }
  function card(x) {
    const f = food(x); if (!f) return '';
    return `<button class="pcard ${x.done ? 'done' : ''}" draggable="true" data-plan="${esc(x.id)}" data-f="${esc(x.id)}" data-act="plan-open" data-id="${esc(x.id)}">${f.items ? plate(f) : icon(f.cat, 'cat')}<span><b>${esc(f.name)}</b><small>${[x.left ? T('Leftovers') : f.min ? `${f.min} min` : '', hide() ? portion(x.qty) : `${n0(per(f, 'kcal', x.qty))} kcal`].filter(Boolean).join(', ')}</small>${x.done ? '' : wrong(f)}</span>${x.done ? icon('check') : ''}</button>`;
  }
  function plan() {
    const T0 = Calc.targets(prof()), now = UI.today(), D = days(), any = D.some(d => plans(d).length), sum = d => total(d, 'kcal');
    if (!D.includes(day)) day = D.includes(now) ? now : D[0];
    const bar = d => T0.mode === 'full' && plans(d).length ? `<div class="daysum"><span>${T('{0} of {1} kcal', n0(sum(d)), n0(T0.kcal))}</span><div class="bar"><div style="width:${Math.min(100, sum(d) / T0.kcal * 100)}%"></div></div><span>${T('{0} of {1} g protein', n0(total(d, 'protein')), n0(T0.protein))}</span></div>` : '';
    return `<div class="weekbar"><button class="round" data-act="wk" data-v="-7" aria-label="${T('Previous week')}">${icon('left')}</button><h2>${week === monday(now) ? T('This week') : week === UI.shift(monday(now), 7) ? T('Next week') : `${T('{0} to {1}', UI.fmt(week, { day: 'numeric', month: 'short' }), UI.fmt(D[6], { day: 'numeric', month: 'short' }))}`}</h2><button class="round" data-act="wk" data-v="7" aria-label="${T('Next week')}">${icon('right')}</button></div>
      <div class="planacts"><button class="btn main" data-act="fill">${icon('wand')}${any ? T('Fill the gaps') : T('Plan my week')}</button>${any ? `<button class="btn quiet edge" data-act="prep">${icon('cook')}${T('Cooking plan')}</button><button class="btn quiet edge" data-act="open-tab" data-v="shop">${icon('shop')}${T('Shopping list')}</button>` : ''}</div>
      ${(n => n ? `<div class="care fit"><p>${n === 1 ? T('1 planned meal doesn’t fit your diet or allergies.') : T('{0} planned meals don’t fit your diet or allergies.', n)}</p><button class="btn main" data-act="plan-refit">${icon('swap')}${T('Replace')}</button></div>` : '')(misfits().length)}
      ${any ? '' : `<p class="lead">${T('Rota picks recipes that match your targets, your diet and the time you have. You can swap, move or remove anything.')}</p>`}
      <div class="dstrip" data-slide="dstrip" role="group" aria-label="${T('Day')}">${D.map(d => `<button data-act="pday" data-v="${d}" aria-pressed="${d === day}"><span>${UI.fmt(d, { weekday: 'short' })}</span><b>${UI.day(d).getDate()}</b><i style="--v:${T0.mode === 'full' ? Math.min(100, sum(d) / T0.kcal * 100) : plans(d).length * 25}%"></i></button>`).join('')}</div>
      <div class="wgrid">${D.map(d => `<section class="wday ${d === day ? 'on' : ''} ${d === now ? 'now' : ''}"><h3>${UI.fmt(d, { weekday: 'long' })} <span>${UI.day(d).getDate()}</span></h3>${bar(d)}${MEALS.map(m => `<div class="slot" data-drop="${d}|${m}"><h4>${icon(m)}${mealName(m)}<button class="addb" data-act="plan-add" data-d="${d}" data-meal="${m}" aria-label="${T('Plan {0} on {1}', mealName(m).toLowerCase(), UI.fmt(d, { weekday: 'long' }))}">${icon('plus')}<span>${T('Add')}</span></button></h4>${plans(d).filter(x => x.meal === m).map(card).join('')}</div>`).join('')}</section>`).join('')}</div>
      ${any ? `<button class="btn quiet" data-act="plan-clear">${icon('trash')}${T('Clear this week')}</button>` : ''}`;
  }

  function fillSheet() {
    const o = O(), C = UI.choices;
    UI.sheet(T('Plan my week'), `<form id="fillf" novalidate><fieldset><legend>${T('Meals to plan')}</legend>${C('fs', Log.MEALS, o.slots, true)}</fieldset>
      <fieldset><legend>${T('Longest cooking time on weekdays')}</legend>${C('fm', [['15', '15 min'], ['30', '30 min'], ['45', '45 min'], ['0', T('Any')]], String(o.min))}</fieldset>
      <fieldset><legend>${T('Longest cooking time at weekends')}</legend>${C('fw', [['30', '30 min'], ['60', '60 min'], ['0', T('Any')]], String(o.wmin))}</fieldset>
      <fieldset><legend>${T('Budget')}</legend>${C('fc', [['1', T('Low')], ['2', T('Medium')], ['0', T('Any')]], String(o.cost))}</fieldset>
      <label class="switch"><input type="checkbox" id="fl" ${o.left ? 'checked' : ''}><i></i><span><b>${T('Cook once, eat twice')}</b><small>${T('Dinner that keeps well becomes lunch the next day')}</small></span></label>
      <p class="note">${T('Only empty places from {0} on are filled. Plates are sized so each day lands on your target.', week > UI.today() ? T('Monday') : T('today'))}</p><footer><button class="btn main">${icon('wand')}${T('Fill my plan')}</button></footer></form>`);
    $('#fillf').onsubmit = async e => {
      e.preventDefault(); const v = n => +$(`[name=${n}]:checked`).value, slots = [...document.querySelectorAll('[name=fs]:checked')].map(x => x.value); if (!slots.length) return UI.toast(T('Choose at least one meal'));
      const o = { slots, min: v('fm'), wmin: v('fw'), cost: v('fc'), left: $('#fl').checked }; Store.local.set('fill', o); UI.close();
      const made = await fill(o, week > UI.today() ? week : UI.today()); 
      UI.toast(made.length ? `${T('{0} meals planned', made.length)}` : T('No empty places to fill, or nothing fits those limits'), made.length ? T('Undo') : null, async () => { for (const m of made) await Store.remove(m.id); });
    };
  }

  function openPlan(id) {
    const x = Store.get(id), f = x && food(x); if (!f) return; const past = x.date > UI.today();
    UI.sheet(f.name, `<div class="hero small">${f.items ? plate(f, 'big') : ''}</div><p class="lead">${mealName(x.meal)}, ${UI.fmt(x.date, { weekday: 'long', day: 'numeric', month: 'long' })}${x.left ? T('. Leftovers from the day before') : ''}</p>
      <div class="amount"><button type="button" class="round edge" data-act="plan-q" data-id="${esc(id)}" data-v="-1" aria-label="${T('Less')}">${icon('minus')}</button>${hide() ? `<strong>${portion(x.qty)}</strong>` : `<label class="kcalbox"><input id="plan-k" inputmode="numeric" autocomplete="off" value="${Math.round(per(f, 'kcal', x.qty))}" aria-label="${T('Calories on your plate')}"><span>${T('kcal on your plate')}</span></label>`}<button type="button" class="round edge" data-act="plan-q" data-id="${esc(id)}" data-v="1" aria-label="${T('More')}">${icon('plus')}</button></div>
      ${f.items ? (() => { const d = dish(f, x.qty); return `<h3>${T('What to use, for one plate')}</h3>${ings(d)}${hide() ? '' : `<p class="per">${T('With these amounts:')} <b>${n0(d.kcal)} kcal</b>${T(', {0} g protein, {1} g carbs and {2} g fat', n0(d.protein), n0(d.carbs), n0(d.fat))}</p>`}`; })() : `<p class="lead">${weigh(f.serve * x.qty)}</p>`}
      <div class="acts">${f.items ? `<button class="row" data-act="recipe-open" data-id="${f.id}" data-q="${x.qty}">${icon('recipe', 'cat')}<span><b>${T('Open the recipe')}</b></span></button>` : ''}${x.done || past ? '' : `<button class="row" data-act="plan-log" data-id="${esc(id)}">${icon('check', 'cat')}<span><b>${T('Eaten, add it to my day')}</b></span></button>`}
      <button class="row" data-act="plan-swap" data-id="${esc(id)}">${icon('swap', 'cat')}<span><b>${T('Swap for something else')}</b></span></button><button class="row" data-act="plan-move" data-id="${esc(id)}">${icon('right', 'cat')}<span><b>${T('Move to another day')}</b></span></button><button class="row" data-act="plan-del" data-id="${esc(id)}">${icon('trash', 'cat')}<span><b>${T('Remove from the plan')}</b></span></button></div>`);
    here = () => openPlan(id);
    const box = $('#plan-k'); if (box) { box.onfocus = () => box.select(); box.onchange = async () => { const v = UI.read(box.value); if (v >= 50 && v <= 3000) await Store.put({ ...x, qty: Math.round(v / per(f, 'kcal') * 1000) / 1000, fixed: true }); openPlan(id); }; }
  }
  /* Redraws the sheet you're on, so the next one can come back to it */
  const aim = m => { const t = Calc.targets(prof()); return t.mode === 'full' ? { kcal: t.kcal * SHARE[m], protein: t.protein * SHARE[m] } : {}; };
  let here = null;
  const nest = fn => { UI.turn(1); fn(); };

  /* A list of suggestions for one place in the plan, or for right now */
  function suggest(meal, title, pick, o = {}) {
    here = () => suggest(meal, title, pick, o); const mine = here;
    let q = '', F = { min: 0, cost: 0, have: false, ...(Store.local.get('ideas') || {}) };
    UI.sheet(title, `<div class="find"><label class="box" for="i-q">${icon('search')}<input id="i-q" type="search" placeholder="${T('Search recipes')}" autocomplete="off" aria-label="${T('Search recipes')}"></label></div>${filters(F)}<div id="i-out"></div>${o.any ? `<button class="btn quiet edge more-btn" data-act="any-food">${T('Choose any food instead')}</button>` : ''}`, null, o.back);
    const out = $('#i-out'), draw = () => {
      let l = q ? Foods.book.filter(f => (f.hay + ' ' + f.items.map(i => i.f.hay).join(' ')).includes(Foods.plain(q))).map(f => { const r = score(f, { meal, ...(o.target || {}) }), no = Foods.misfit(f, prof()); return no.length ? { ...r, s: r.s - 1e3, why: no, no: true } : r; }).sort((a, b) => !!a.no - !!b.no) : ideas(meal, F, o.target); if (o.not) l = l.filter(r => r.f.id !== o.not);
      out.innerHTML = l.slice(0, q ? 40 : 14).map(r => `<div class="fr"><button class="fr-main" data-i="${r.f.id}" data-q="${r.q}">${plate(r.f)}<span><b>${esc(r.f.name)}</b><small>${`${r.f.min} min`}, ${hide() ? portion(r.q) : `${n0(dish(r.f, r.q).kcal)} kcal`}</small><small class="amts">${esc(gist(dish(r.f, r.q)))}</small>${r.why.length && !hide() ? `<small class="why2">${r.why.map(esc).join('. ')}</small>` : ''}</span></button><button class="round" data-see="${r.f.id}" data-q="${r.q}" aria-label="${T('Open the recipe')}">${icon('right')}</button></div>`).join('') || `<div class="empty"><p>${F.have && !PANTRY().size ? T('Add what you have at home first, under Recipes.') : T('Nothing fits. Try a longer cooking time or another budget.')}</p></div>`;
    };
    $('#i-q').oninput = e => { q = e.target.value.trim(); draw(); };
    $('.ifilters').onchange = e => { const { name, value, checked } = e.target; if (name === 'have') F.have = checked; else F[name] = +value; Store.local.set('ideas', F); draw(); };
    out.onclick = e => { const b = e.target.closest('[data-i]'), s = e.target.closest('[data-see]'); if (b) pick(b.dataset.i, +b.dataset.q); else if (s) nest(() => recipe(s.dataset.see, mine, 1, +s.dataset.q)); };
    draw();
  }
  const filters = F => `<div class="ifilters"><label class="box"><select name="min" aria-label="${T('Cooking time')}">${[[0, T('Any time')], [15, T('Up to 15 min')], [30, T('Up to 30 min')], [45, T('Up to 45 min')]].map(([v, l]) => `<option value="${v}" ${v === F.min ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="box"><select name="cost" aria-label="${T('Budget')}">${[[0, T('Any budget')], [1, T('Low budget')], [2, T('Up to medium budget')]].map(([v, l]) => `<option value="${v}" ${v === F.cost ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="pill"><input type="checkbox" name="have" ${F.have ? 'checked' : ''}><span>${icon('home')}${T('Use what I have')}</span></label></div>`;

  async function logPlan(id) {
    const x = Store.get(id), f = food(x); const e = await Store.put({ ...served(f, x.qty), kind: 'food', date: x.date, meal: x.meal, at: UI.time() }); await Store.put({ ...x, done: true });
    UI.toast(`${T('Added {0}', f.name)}`, T('Undo'), async () => { await Store.remove(e.id); const { done, ...r } = Store.get(id) || x; await Store.put(r); });
  }
  const ghost = (x, full) => { const f = food(x), n = f ? f.name : x.name; return `<div class="ghost" data-f="${esc(x.id)}"><button class="row" data-act="plan-open" data-id="${esc(x.id)}">${f && f.items ? plate(f) : ''}<span><b>${esc(n)}</b><small>${T('Planned{0}', f && full ? `${T(', {0} kcal', n0(per(f, 'kcal', x.qty)))}` : '')}</small>${f ? wrong(f) : ''}</span></button>${f && x.date <= UI.today() ? `<button class="btn quiet edge" data-act="plan-log" data-id="${esc(x.id)}">${T('Eaten')}</button>` : ''}</div>`; };

  /* Which day to cook what, with leftovers already counted in */
  function prep() {
    const m = new Map(), from = UI.today() > week ? UI.today() : week;
    days().filter(d => d >= from).forEach(d => plans(d).filter(x => !x.done).forEach(x => { const f = food(x); if (!f || !f.items) return; const o = m.get(f.id); if (o && (UI.day(d) - UI.day(o.d)) / 864e5 <= 3) { o.q += x.qty; o.at.push([d, x.meal]); } else { const k = o ? f.id + d : f.id; m.set(k, { f, d, q: x.qty, at: [[d, x.meal]] }); } }));
    const by = {}; [...m.values()].forEach(o => (by[o.d] = by[o.d] || []).push(o));
    UI.sheet(T('Cooking plan'), Object.keys(by).sort().map(d => `<h3>${UI.cap(UI.fmt(d, { weekday: 'long', day: 'numeric', month: 'short' }))}</h3>${by[d].map(o => `<button class="row" data-act="recipe-open" data-id="${o.f.id}" data-s="${o.at.length * people()}" data-q="${o.q / o.at.length}">${plate(o.f)}<span><b>${esc(o.f.name)}</b><small>${T('Make {0}, {1} min', platesOf(o.at.length * people()), o.f.min)}${o.at.length > 1 ? `${T('. For')} ${o.at.map(a => `${T('{0} on {1}', mealName(a[1]).toLowerCase(), UI.fmt(a[0], { weekday: 'long' }))}`).join(` ${T('and')} `)}` : ''}</small></span></button>`).join('')}`).join('') + `<p class="note">${T('Cool leftovers within two hours, keep them in the fridge and eat them within three days. Reheat until steaming hot.')}</p>` || '');
    here = prep;
  }

  /* ---------- one recipe ---------- */
  const UNIT = { T: 'tbsp', t: 'tsp', d: 'dl', c: 'cloves', x: 'tins', s: 'slices', n: '' };
  const weigh = g => UI.U.imperial && g >= 15 ? `${n1x(Math.round(g / 28.35 * 10) / 10)} oz` : g >= 1000 ? `${n1x(Math.round(g / 10) / 100)} kg` : `${n1x(g < 5 ? Math.round(g * 10) / 10 : Math.round(g))} g`;
  const unitOf = i => { const m = i.amt && /^([\d.]+)(\w)$/.exec(i.amt); return m && m[2] !== 'x' ? { u: m[2], g: i.g / m[1] } : null; };
  /* Rounds to something you can measure: whole eggs, half onions, quarter spoons, five grams */
  const notch = (i, g) => { const c = unitOf(i); return c ? (c.u === 'n' ? (/^Egg,/.test(i.f.en) ? 1 : .5) : 's' === c.u ? (g / c.g < 1.3 ? .5 : 1) : c.u === 'c' ? .5 : .25) * c.g : g < 3 ? .1 : g < 15 ? 1 : 5; };
  const handy = (i, g) => { const s = notch(i, g); return Math.max(s, Math.round(g / s) * s); };
  function label(i, g) {
    const c = unitOf(i); if (!c) return weigh(g); const q = Math.round(g / c.g * 100) / 100;
    if (c.u === 'd') return UI.U.imperial ? `${n1x(Math.round(q / 2.366 * 4) / 4 || .25)} ${T('cups')}` : `${n1x(q)} dl${i.f.cat === 'D' || i.f.cat === 'Y' || /milk/i.test(i.f.en) ? '' : ` (${weigh(g)})`}`;
    const word = c.u === 'c' ? q <= 1 ? 'clove' : 'cloves' : c.u === 's' ? q <= 1 ? 'slice' : 'slices' : UNIT[c.u];
    return `${n1x(q)}${word ? ' ' + T(word) : ''}${'ns'.includes(c.u) ? ` (${weigh(g)})` : ''}`;
  }
  /* What to put out for a number of plates of a given size. Rounded amounts first, then the main
     ingredients absorb the difference, so the plate still lands on its calories. */
  function dish(f, q, plates = 1) {
    const k = q * plates / f.servings, want = per(f, 'kcal', q) * plates, L = f.items.map(i => ({ i, g: handy(i, i.g * k) })), kc = x => (x.i.f.n.kcal || 0) * x.g / 100;
    const flex = L.filter(x => !unitOf(x.i) && !'YALVU'.includes(x.i.f.cat) && x.g >= 20), sum = () => L.reduce((s, x) => s + kc(x), 0), room = flex.reduce((s, x) => s + kc(x), 0);
    if (room > 0) { const m = Math.max(.75, Math.min(1.3, 1 + (want - sum()) / room)); flex.forEach(x => x.g = handy(x.i, x.g * m)); }
    /* Still off? Move single ingredients one notch at a time, never far from the recipe */
    for (let t = 0; t < 12 && Math.abs(want - sum()) > want * .025; t++) {
      const off = want - sum(); let pick = null;
      L.forEach(x => { if ((x.i.f.n.kcal || 0) < 20 || 'YA'.includes(x.i.f.cat)) return; const s = notch(x.i, x.g) * Math.sign(off), g = x.g + s, base = x.i.g * k; if (g < s * .99 || g <= 0 || g < base * .6 || g > base * 1.6) return; const left = Math.abs(off - (x.i.f.n.kcal * s / 100)); if (left < Math.abs(off) - 1 && (!pick || left < pick.left)) pick = { x, g, left }; });
      if (!pick) break; pick.x.g = pick.g;
    }
    const tot = key => L.reduce((s, x) => s + (x.i.f.n[key] || 0) * x.g / 100, 0) / plates;
    return { list: L.map(x => ({ f: x.i.f, i: x.i, g: x.g, text: label(x.i, x.g) })), kcal: tot('kcal'), protein: tot('protein'), carbs: tot('carbs'), fat: tot('fat'), grams: L.reduce((s, x) => s + x.g, 0) / plates };
  }
  /* A diary line that matches those amounts exactly */
  function served(f, q) {
    if (!f.items) return Foods.entry(f, f.serve * q, 'portion', q);
    const d = dish(f, q), e = Foods.entry(f, d.grams, 'portion', q), n = {}; for (const k in f.n) if (!['kcal', 'protein', 'carbs', 'fat'].includes(k)) n[k] = +d.list.reduce((s, x) => s + (x.f.n[k] || 0) * x.g / 100, 0).toPrecision(4);
    return { ...e, kcal: Math.round(d.kcal), protein: Math.round(d.protein * 10) / 10, carbs: Math.round(d.carbs * 10) / 10, fat: Math.round(d.fat * 10) / 10, n };
  }
  /* The few ingredients that matter most, for a one-line summary */
  const gist = d => d.list.filter(x => !'Y'.includes(x.f.cat)).sort((a, b) => (b.f.n.kcal * b.g + b.g * 60) - (a.f.n.kcal * a.g + a.g * 60)).slice(0, 5).map(x => `${low1(short(x.f).split(',')[0])} ${x.text}`).join(', ');
  const ings = (d, has = () => false) => `<ul class="ings">${d.list.map(x => `<li class="${has(x.f) ? 'have' : ''}"><b>${x.text}</b><span>${esc(short(x.f))}</span></li>`).join('')}</ul>`;
  /* “Onion, raw” is just an onion on a shopping list */
  const short = f => f.name.replace(/, (raw|rå|rått|råa)$/, '');
  let R = null;
  const resize = () => { const y = $('#sheet').scrollTop; recipe(R.f.id, R.back); $('#sheet').scrollTop = y; };
  function recipe(id, back, s, q) {
    const f = Foods.find(id); if (!f || !f.items) return; { const old = R && R.f === f ? R : null; R = { f, back, s: s || old?.s || people(), q: q || old?.q || 1 }; } const D = dish(f, R.q, R.s); const T0 = Main.targetsFor(UI.today()), p = prof(), star = Store.get('fav-' + f.id), warn = Foods.misfit(f, p), has = owned(PANTRY());
    const top = T0.mode === 'full' ? Nutri.wheel.filter(n => n.k !== 'protein').map(n => [n, (Nutri.get({ n: f.n }, n.k) || 0) * D.grams / 100 / Nutri.goal(n.k, p, T0)]).sort((a, b) => b[1] - a[1]).slice(0, 4) : [];
    UI.sheet(f.name, `<div class="hero">${Nature.scene()}${plate(f, 'big')}</div><ul class="meta"><li>${icon('clock')}${f.min} min</li><li>${icon('shop')}${['', T('Low cost'), T('Medium cost'), T('Higher cost')][f.cost]}</li>${f.meals.includes('p') ? `<li>${icon('check')}${T('Keeps well')}</li>` : ''}</ul>
      ${warn.length ? `<p class="care"><b>${T('This doesn’t fit your profile.')}</b> ${esc(warn.join('. '))}.</p>` : ''}
      ${hide() ? '' : `<div class="answer small"><strong>${n0(D.kcal)}</strong><span>${T('kcal a plate')}</span></div><ul class="trio"><li class="p"><b>${n0(D.protein)} g</b>${T('protein')}</li><li class="c"><b>${n0(D.carbs)} g</b>${T('carbs')}</li><li class="f"><b>${n0(D.fat)} g</b>${T('fat')}</li></ul>${top.length ? `<p class="lead">${T('Rich in')} ${top.map(x => `${low1(x[0].name)} (${Math.round(x[1] * 100)}%)`).join(', ')}</p>` : ''}`}
      <h3>${T('Ingredients')}</h3><div class="sizer"><div class="stepper"><span>${T('Plates')}</span><button class="round" data-act="r-serv" data-v="-1" aria-label="${T('Fewer plates')}">${icon('minus')}</button><b>${R.s}</b><button class="round" data-act="r-serv" data-v="1" aria-label="${T('More plates')}">${icon('plus')}</button></div>
      <div class="stepper"><span>${T('Each plate')}</span><button class="round" data-act="r-size" data-v="-1" aria-label="${T('Smaller plates')}">${icon('minus')}</button><b>${hide() ? portion(R.q) : `${n0(D.kcal)} kcal`}</b><button class="round" data-act="r-size" data-v="1" aria-label="${T('Bigger plates')}">${icon('plus')}</button></div></div>
      ${ings(D, has)}
      ${p.diet === 'vegetarian' && f.items.some(i => /parmesan style/.test(i.f.en || '')) ? `<p class="note">${T('Choose a hard cheese marked as vegetarian. Real parmesan is made with animal rennet.')}</p>` : ''}${(p.allergies || []).length ? `<p class="note">${T('Rota goes by what these foods usually contain. Check the label on everything packaged, like stock cubes, sauces and spice mixes.')}</p>` : ''}
      <h3>${T('Method')}</h3><ol class="method">${f.steps.map(x => `<li>${say(x)}</li>`).join('')}</ol>
      <footer class="rfoot"><button class="btn quiet star ${star ? 'on' : ''}" data-act="r-star" aria-pressed="${!!star}" aria-label="${T('Star this recipe')}">${icon('star')}</button><button class="btn quiet edge" data-act="r-plan">${icon('plan')}${T('Plan')}</button><button class="btn quiet edge" data-act="r-log">${icon('plus')}${T('Log')}</button><button class="btn main" data-act="cook">${icon('cook')}${T('Cook')}</button></footer>`, null, back);
  }
  /* Fills in timer lengths, and scales the amounts a step mentions */
  const say = (x, bold) => { const k = R.q * R.s / R.f.servings; return esc(x).replace(/\[(\d+)\]/g, (_, m) => bold ? `<b>${minutes(m)}</b>` : minutes(m)).replace(/\{([\d.]+)\}( \S+)/g, (_, v, u) => { const n = v * k; return (/ (dl|kg)$/.test(u) ? n1x(Math.max(.25, Math.round(n * 4) / 4)) : / ml$/.test(u) ? n1x(Math.round(n / 25) * 25) : n1x(Math.max(1, Math.round(n)))) + u; }); };
  const minutes = m => +m === 1 ? T('1 minute') : `${T('{0} minutes', m)}`;

  /* ---------- cooking, one step at a time ---------- */
  let step = 0, timers = [], tick = null, lock = null;
  async function cook() {
    const f = R.f, x = f.steps[step], n = f.steps.length, times = [...x.matchAll(/\[(\d+)\]/g)].map(m => +m[1]);
    UI.sheet(f.name, `<div class="cook"><div class="river" role="img" aria-label="${T('Step {0} of {1}', step + 1, n)}">${f.steps.map((_, i) => `<i class="${i < step ? 'past' : i === step ? 'here' : ''}"></i>`).join('')}</div><p class="lead">${T('Step {0} of {1}', step + 1, n)}</p><p class="say">${say(x, true)}</p>
      ${times.length ? `<div class="btns">${times.map(t => `<button class="btn quiet edge" data-act="timer" data-v="${t}">${icon('clock')}${T('Start {0}', minutes(t))}</button>`).join('')}</div>` : ''}<div id="timers"></div>
      ${step === 0 ? `<details open><summary>${T('Get these out first')}</summary>${ings(dish(f, R.q, R.s))}</details>` : ''}
      <footer>${step ? `<button class="btn quiet edge" data-act="step" data-v="-1">${T('Back')}</button>` : ''}${step < n - 1 ? `<button class="btn main" data-act="step" data-v="1">${T('Next step')}</button>` : `<button class="btn main" data-act="cooked">${icon('check')}${T('Done')}</button>`}</footer></div>`, () => { lock?.release?.(); lock = null; });
    clocks(); try { if (!lock) lock = await navigator.wakeLock?.request('screen'); } catch {}
  }
  function clocks() {
    const b = $('#timers'), now = Date.now(); if (b) b.innerHTML = timers.map((t, i) => { const s = Math.max(0, Math.ceil((t.end - now) / 1000)); return `<div class="tm ${s ? '' : 'rang'}"><b>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b><span>${s ? `${T('Step {0}', t.step + 1)}` : T('Time’s up')}</span><button class="round" data-act="timer-x" data-v="${i}" aria-label="${T('Remove timer')}">${icon('close')}</button></div>`; }).join('');
    timers.forEach(t => { if (!t.rang && t.end <= now) { t.rang = true; chime(); navigator.vibrate?.([200, 100, 200]); UI.toast(T('Time’s up')); } });
    if (timers.some(t => !t.rang) && !tick) tick = setInterval(clocks, 500); if (!timers.some(t => !t.rang) && tick) { clearInterval(tick); tick = null; }
  }
  let audio = null;
  function chime() { try { audio = audio || new AudioContext(); [0, .35, .7].forEach((d, i) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = [660, 880, 990][i]; o.connect(g).connect(audio.destination); const t = audio.currentTime + d; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .9); o.start(t); o.stop(t + 1); }); } catch {} }

  /* ---------- recipe page ---------- */
  let B = { q: '', meal: '' };
  function recipes() {
    const now = Log.mealNow(), F = { min: 0, cost: 0, have: false, ...(Store.local.get('ideas') || {}) }, top = ideas(now, F).slice(0, 6), P = Store.all('pantry').map(x => Foods.find(x.food)).filter(Boolean);
    return `<section><h2>${{ breakfast: T('For breakfast now'), lunch: T('For lunch now'), dinner: T('For dinner now'), snack: T('For a snack now') }[now]}</h2>${filters(F)}<div class="deck">${top.map(r => `<button class="rcard" data-act="recipe-open" data-id="${r.f.id}" data-q="${r.q}">${plate(r.f)}<b>${esc(r.f.name)}</b><small>${T('{0} min{1}', r.f.min, hide() ? '' : `${T(', {0} kcal', n0(per(r.f, 'kcal', r.q)))}`)}</small>${r.why[0] && !hide() ? `<em>${esc(r.why[0])}</em>` : ''}</button>`).join('') || `<p class="lead">${T('Nothing fits those limits. Try a longer cooking time.')}</p>`}</div></section>
      <section><h2>${icon('home')}${T('What you have at home')}</h2><p class="lead">${T('Turn on “Use what I have” and recipes that use these come first. They’re also left off your shopping list.')}</p><div class="find"><label class="box" for="p-q">${icon('search')}<input id="p-q" type="search" placeholder="${T('Add an ingredient')}" autocomplete="off" aria-label="${T('Add an ingredient')}"></label></div><div id="p-hits" class="chips"></div><div class="chips have">${P.map(f => `<button data-act="pantry-del" data-id="${f.id}" aria-label="${T('Remove {0}', esc(f.name))}">${esc(f.name)}${icon('close')}</button>`).join('')}</div></section>
      <section><header class="head"><h2>${T('All recipes')}</h2><button class="btn quiet" data-act="recipe-new">${icon('plus')}${T('Add your own')}</button></header><div class="bestbar two"><label class="box" for="b-find">${icon('search')}<input id="b-find" type="search" value="${esc(B.q)}" placeholder="${T('Recipe or ingredient')}" autocomplete="off" aria-label="${T('Recipe or ingredient')}"></label><label class="box"><select id="b-meal" aria-label="${T('Meal')}"><option value="">${T('All meals')}</option>${Log.MEALS.map(([k, l]) => `<option value="${k}" ${k === B.meal ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div><div id="b-grid" class="rgrid">${grid()}</div></section>`;
  }
  function grid() {
    const q = Foods.plain(B.q.trim()), p = prof(); let l = Foods.book.filter(f => (!B.meal || f.meals.includes(L[B.meal])) && (!q || (f.hay + ' ' + f.items.map(i => i.f.hay).join(' ')).includes(q))); const all = l.length; l = l.filter(f => Foods.suits(f, p));
    return (l.map(f => `<button class="rcard" data-act="recipe-open" data-id="${f.id}">${plate(f)}<b>${esc(f.name)}</b>${wrong(f)}<small>${T('{0} min{1}', f.min, hide() ? '' : `${T(', {0} kcal', n0(per(f, 'kcal')))}`)}</small></button>`).join('') || `<p class="lead">${T('No recipe matches.')}</p>`) + (all > l.length ? `<p class="note">${T('{0} recipes are hidden because of your diet, allergies or dislikes.', all - l.length)}</p>` : '');
  }

  /* ---------- shopping ---------- */
  const AISLE = [[T('Fruit and vegetables'), 'FBVLRU'], [T('Meat and fish'), 'MOHX'], [T('Dairy and eggs'), 'DKE'], [T('Bread and grains'), 'CG'], [T('Beans, tofu and tins'), 'PT'], [T('Nuts and seeds'), 'NS'], [T('Other'), 'WZJ']];
  function items() {
    const from = UI.today() > week ? UI.today() : week, m = new Map(), add = (f, g, amt, k) => { const o = m.get(f.id) || { f, g: 0, n: 0, whole: true }; o.g += g; const u = amt && /^([\d.]+)([nx])$/.exec(amt); if (u) { o.n += u[1] * k; o.u = u[2]; } else o.whole = false; m.set(f.id, o); };
    days().filter(d => d >= from).forEach(d => plans(d).filter(x => !x.done).forEach(x => { const f = food(x); if (!f) return; const k = x.qty * people(); if (f.items) dish(f, x.qty, people()).list.forEach(y => add(y.f, y.g, y.i.amt, y.g / y.i.g)); else if (f.rec?.items) f.rec.items.forEach(i => { const y = Foods.find(i.food); y && add(y, i.grams * k / (f.rec.servings || 1), null, 1); }); else add(f, f.serve * k, null, 1); }));
    return [...m.values()];
  }
  const buy = o => { const w = o.g >= 1000 ? `${n1x(Math.ceil(o.g / 50) / 20)} kg` : o.g < 20 ? `${n1x(Math.ceil(o.g))} g` : `${n0(Math.ceil(o.g / 10) * 10)} g`; return o.whole && o.n ? `${n0(Math.ceil(o.n - .05))}${o.u === 'x' ? ` ${T(Math.ceil(o.n - .05) === 1 ? 'tin' : 'tins')}` : ''} (${w})` : w; };
  function shop() {
    const all = items(), has = owned(PANTRY()), got = new Set(Store.all('shop').filter(s => s.got && s.food && s.date === week).map(s => s.food)), own = Store.all('shop').filter(s => !s.food), need = all.filter(o => !has(o.f) && !'YA'.includes(o.f.cat)), basics = all.filter(o => !has(o.f) && 'YA'.includes(o.f.cat)), home = all.filter(o => has(o.f));
    const line = o => `<div class="sl ${got.has(o.f.id) ? 'got' : ''}" data-f="s-${o.f.id}"><button data-act="got" data-id="${o.f.id}" aria-pressed="${got.has(o.f.id)}"><i>${icon('check')}</i><span>${esc(short(o.f))}</span><b>${buy(o)}</b></button><button class="round" data-act="pantry-add" data-id="${o.f.id}" aria-label="${T('I have {0} at home', esc(o.f.name))}">${icon('home')}</button></div>`;
    const order = l => l.sort((a, b) => got.has(a.f.id) - got.has(b.f.id) || a.f.name.localeCompare(b.f.name, LOC)), done = need.filter(o => got.has(o.f.id)).length;
    return `<div class="weekbar"><button class="round" data-act="wk" data-v="-7" aria-label="${T('Previous week')}">${icon('left')}</button><h2>${week === monday(UI.today()) ? T('This week') : week === UI.shift(monday(UI.today()), 7) ? T('Next week') : UI.fmt(week, { day: 'numeric', month: 'long' })}</h2><button class="round" data-act="wk" data-v="7" aria-label="${T('Next week')}">${icon('right')}</button></div>
      <div class="shoptop"><div class="stepper"><span>${T('Cooking for')}</span><button class="round" data-act="people" data-v="-1" aria-label="${T('Fewer people')}">${icon('minus')}</button><b>${people()}</b><button class="round" data-act="people" data-v="1" aria-label="${T('More people')}">${icon('plus')}</button></div>${all.length ? `<button class="btn quiet edge" data-act="shop-copy">${icon('copy')}${T('Copy list')}</button>` : ''}</div>
      ${need.length ? `<div class="stream"><div style="width:${done / need.length * 100}%"></div><span>${T('{0} of {1} in the basket', done, need.length)}</span></div>` : ''}
      ${all.length ? AISLE.map(([t, c]) => { const l = need.filter(o => c.includes(o.f.cat)); return l.length ? `<section class="aisle"><h3>${t}</h3>${order(l).map(line).join('')}</section>` : ''; }).join('') : `<div class="empty"><p>${T('Your list builds itself from the meal plan. Plan a few meals and the ingredients appear here, added up.')}</p><button class="btn main" data-act="open-tab" data-v="plan">${T('Open the meal plan')}</button></div>`}
      <section class="aisle"><h3>${T('Your own items')}</h3><form id="ownf" class="inline" novalidate>${field(T('Add an item'), 'o-name', 'maxlength="60"')}<button class="btn main">${T('Add')}</button></form>${own.map(s => `<div class="sl ${s.got ? 'got' : ''}" data-f="${esc(s.id)}"><button data-act="own-got" data-id="${esc(s.id)}" aria-pressed="${!!s.got}"><i>${icon('check')}</i><span>${esc(s.name)}</span></button><button class="round" data-act="own-del" data-id="${esc(s.id)}" aria-label="${T('Remove {0}', esc(s.name))}">${icon('close')}</button></div>`).join('')}</section>
      ${basics.length ? `<details class="aisle"><summary>${T('Check you have the basics ({0})', basics.length)}</summary>${order(basics).map(line).join('')}</details>` : ''}${home.length ? `<details class="aisle"><summary>${T('Already at home ({0})', home.length)}</summary>${home.map(o => `<div class="sl"><button data-act="pantry-del" data-id="${o.f.id}"><i class="on">${icon('home')}</i><span>${esc(short(o.f))}</span><b>${buy(o)}</b></button></div>`).join('')}<p class="note">${T('Tap one you’ve run out of to put it back on the list.')}</p></details>` : ''}`;
  }
  function listText() { const has = owned(PANTRY()), all = items().filter(o => !has(o.f)); return [...AISLE, [T('Basics'), 'YA']].map(([t, c]) => { const l = all.filter(o => c.includes(o.f.cat)); return l.length ? `${t}\n${l.map(o => `- ${short(o.f)}, ${buy(o)}`).join('\n')}` : ''; }).filter(Boolean).concat(Store.all('shop').filter(s => !s.food && !s.got).length ? [`${T('Your own items')}\n${Store.all('shop').filter(s => !s.food && !s.got).map(s => '- ' + s.name).join('\n')}`] : []).join('\n\n'); }

  function after(root, tab) {
    if (tab === 'plan') {
      let id = null; root.querySelectorAll('[data-plan]').forEach(c => { c.ondragstart = e => { id = c.dataset.plan; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); setTimeout(() => c.classList.add('drag')); }; c.ondragend = () => c.classList.remove('drag'); });
      root.querySelectorAll('[data-drop]').forEach(s => { s.ondragover = e => { if (id) { e.preventDefault(); s.classList.add('over'); } }; s.ondragleave = e => { if (!s.contains(e.relatedTarget)) s.classList.remove('over'); }; s.ondrop = async e => { e.preventDefault(); s.classList.remove('over'); const [date, meal] = s.dataset.drop.split('|'), x = Store.get(id); id = null; if (x && (x.date !== date || x.meal !== meal)) { await Store.put({ ...x, date, meal, left: false }); } }; });
    }
    if (tab === 'recipes') {
      $('.ifilters', root).onchange = e => { const { name, value, checked } = e.target, F = { min: 0, cost: 0, have: false, ...(Store.local.get('ideas') || {}) }; if (name === 'have') F.have = checked; else F[name] = +value; Store.local.set('ideas', F); Main.draw(); };
      const re = () => $('#b-grid').innerHTML = grid(); $('#b-find', root).oninput = e => { B.q = e.target.value; re(); }; $('#b-meal', root).onchange = e => { B.meal = e.target.value; re(); };
      $('#p-q', root).oninput = e => { const q = e.target.value.trim(), have = PANTRY(); $('#p-hits').innerHTML = q ? Foods.search(q, 40).filter(f => f.core && !f.book && !f.mine && !have.has(f.id)).slice(0, 8).map(f => `<button data-act="pantry-add" data-id="${f.id}">${esc(f.name)}</button>`).join('') : ''; };
    }
    if (tab === 'shop') $('#ownf', root).onsubmit = async e => { e.preventDefault(); const v = $('#o-name').value.trim(); if (!v) return UI.invalid('o-name', T('Write what to buy.')); await Store.put({ kind: 'shop', name: v }); $('#o-name')?.focus(); };
  }

  Object.assign(Act, {
    wk: b => { week = UI.shift(week, +b.dataset.v); Main.draw(); }, pday: b => { day = b.dataset.v; Main.draw(); }, fill: fillSheet, prep,
    'plan-refit': refit,
    'plan-clear': async () => { const l = days().flatMap(plans).filter(x => !x.done); for (const x of l) await Store.remove(x.id); UI.toast(`${T('{0} meals removed', l.length)}`, T('Undo'), async () => { for (const x of l) await Store.put(x); }); },
    'plan-open': b => openPlan(b.dataset.id), 'plan-log': b => { UI.close(); logPlan(b.dataset.id); },
    'plan-q': async b => { const x = Store.get(b.dataset.id), f = food(x), kc = per(f, 'kcal'), up = +b.dataset.v, q = hide() || !kc ? Math.max(.25, x.qty + up * .25) : Math.max(50, Math.round((x.qty * kc + up * 50) / 10) * 10) / kc; await Store.put({ ...x, qty: q, fixed: true }); openPlan(b.dataset.id); },
    'plan-del': async b => { UI.close(); const x = await Store.remove(b.dataset.id); UI.toast(T('Removed from the plan'), T('Undo'), () => Store.put(x)); },
    'plan-swap': b => { const x = Store.get(b.dataset.id); nest(() => suggest(x.meal, T('Swap for'), async (id, q) => { await Store.put({ ...x, food: id, name: Foods.find(id).name, qty: q, left: false }); UI.close(); UI.toast(T('Swapped')); }, { not: x.food, target: hide() ? {} : { kcal: per(food(x), 'kcal', x.qty), protein: per(food(x), 'protein', x.qty) }, back: () => openPlan(x.id) })); },
    'plan-move': b => { const x = Store.get(b.dataset.id); nest(() => { UI.sheet(T('Move to'), `<form id="mvf"><fieldset><legend>${T('Day')}</legend>${UI.choices('mv-d', Array.from({ length: 14 }, (_, i) => UI.shift(monday(UI.today()), i)).filter(d => d >= UI.today()).map(d => [d, UI.fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })]), x.date)}</fieldset><fieldset><legend>${T('Meal')}</legend>${UI.choices('mv-m', Log.MEALS, x.meal)}</fieldset><footer><button class="btn main">${T('Move it')}</button></footer></form>`, null, () => openPlan(x.id)); $('#mvf').onsubmit = async e => { e.preventDefault(); const date = $('[name=mv-d]:checked')?.value || x.date, meal = $('[name=mv-m]:checked').value; UI.close(); await Store.put({ ...x, date, meal, left: false }); UI.toast(T('Moved')); }; }); },
    'plan-add': b => { const { d, meal } = b.dataset, put = async (id, q) => { UI.close(); await Store.put({ kind: 'plan', date: d, meal, food: id, name: Foods.find(id).name, qty: q, fixed: true }); UI.toast(T('Planned')); };
      const show = () => suggest(meal, `${T('{0} on {1}', mealName(meal), UI.fmt(d, { weekday: 'long' }))}`, put, { any: true, target: aim(meal) }); Act['any-food'] = () => { Eat.reset({ mode: 'item', cancel() {}, done: x => { const f = Foods.find(x.food); f ? put(x.food, Math.max(.25, Math.round(x.grams / (f.serve || 100) * 4) / 4)) : UI.toast(T('Choose a food from the list')); } }); Eat.begin(show); Eat.go(Eat.picker); }; show(); },
    ideas: b => { const m = b.dataset.meal || Log.mealNow(); const show = () => suggest(m, `${T('Ideas for {0}', mealName(m).toLowerCase())}`, async (id, q) => { UI.close(); const f = Foods.find(id), e = await Store.put({ ...served(f, q), kind: 'food', date: Main.date, meal: m, at: UI.time() }); UI.toast(`${T('Added {0}', f.name)}`, T('Undo'), () => Store.remove(e.id)); }); Foods.load().then(show); },
    'recipe-open': b => { const open = $('#sheet').open; if (open) UI.turn(1); recipe(b.dataset.id, open ? here : null, +b.dataset.s || people(), +b.dataset.q || 1); },
    'r-serv': b => { R.s = Math.max(1, Math.min(24, R.s + +b.dataset.v)); resize(); },
    'r-size': b => { const kc = per(R.f, 'kcal'), up = +b.dataset.v; R.q = hide() ? Math.max(.25, R.q + up * .25) : Math.max(100, Math.round((R.q * kc + up * 50) / 50) * 50) / kc; resize(); },
    'r-star': async b => { const k = 'fav-' + R.f.id, on = !Store.get(k); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); await (on ? Store.put({ id: k, kind: 'fav', food: R.f.id }) : Store.remove(k)); },
    'r-log': () => { Eat.reset({ mode: 'log', meal: Log.mealNow() }); const f = R.f; Eat.begin(() => Eat.detail(f, { grams: f.serve * R.q, unit: 'portion', qty: R.q })); },
    'r-plan': () => { const f = R.f; const b = R.back; nest(() => { UI.sheet(T('Add to the plan'), `<form id="rpf"><fieldset><legend>${T('Day')}</legend>${UI.choices('mv-d', Array.from({ length: 10 }, (_, i) => UI.shift(UI.today(), i)).map(d => [d, UI.fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })]), UI.today())}</fieldset><fieldset><legend>${T('Meal')}</legend>${UI.choices('mv-m', Log.MEALS, f.meals.includes('d') ? 'dinner' : f.meals.includes('l') ? 'lunch' : f.meals.includes('b') ? 'breakfast' : 'snack')}</fieldset><footer><button class="btn main">${T('Add to the plan')}</button></footer></form>`, null, () => recipe(f.id, b)); $('#rpf').onsubmit = async e => { e.preventDefault(); const date = $('[name=mv-d]:checked').value, meal = $('[name=mv-m]:checked').value; UI.close(); await Store.put({ kind: 'plan', date, meal, food: f.id, name: f.name, qty: Math.round(R.q * 1000) / 1000, fixed: true }); UI.toast(T('Planned')); }; }); },
    cook: () => { step = 0; UI.turn(1); cook(); }, step: b => { step += +b.dataset.v; UI.turn(+b.dataset.v); cook(); },
    timer: b => { try { audio = audio || new AudioContext(); audio.resume?.(); } catch {} timers.push({ end: Date.now() + b.dataset.v * 6e4, step }); clocks(); }, 'timer-x': b => { timers.splice(+b.dataset.v, 1); clocks(); },
    cooked: async () => { Nature.leaves(); const f = R.f, m = Log.mealNow(); UI.close(); const e = await Store.put({ ...served(f, R.q), kind: 'food', date: UI.today(), meal: m, at: UI.time() }); UI.toast(`${T('Added {0}', f.name)}`, T('Undo'), () => Store.remove(e.id)); },
    'pantry-add': async b => { const f = Foods.find(b.dataset.id); await Store.put({ id: 'pantry-' + f.id, kind: 'pantry', food: f.id }); UI.toast(`${T('{0} is marked as at home', f.name)}`, T('Undo'), () => Store.remove('pantry-' + f.id)); },
    'pantry-del': async b => { const f = Foods.find(b.dataset.id), st = stem(f); for (const x of Store.all('pantry')) { const y = Foods.find(x.food); if (x.food === f.id || (y && stem(y) === st)) await Store.remove(x.id); } },
    got: async b => { const id = `shop-${week}-${b.dataset.id}`, on = Store.get(id)?.got; await (on ? Store.remove(id) : Store.put({ id, kind: 'shop', date: week, food: b.dataset.id, got: true })); if (!on) { const l = items().filter(o => !owned(PANTRY())(o.f) && !'YA'.includes(o.f.cat)); if (l.length > 2 && l.every(o => Store.get(`shop-${week}-${o.f.id}`)?.got)) { UI.toast(T('Everything is in the basket')); Nature.leaves(); } } },
    'own-got': b => { const s = Store.get(b.dataset.id); Store.put({ ...s, got: !s.got }); }, 'own-del': b => Store.remove(b.dataset.id),
    people: b => save({ people: Math.max(1, Math.min(12, people() + +b.dataset.v)) }),
    'shop-copy': async () => { try { await navigator.clipboard.writeText(listText()); UI.toast(T('List copied. Paste it anywhere.')); } catch { UI.sheet(T('Your list'), `<textarea rows="16" aria-label="${T('Shopping list')}">${esc(listText())}</textarea>`); } }
  });
  return { pages: { plan, recipes, shop }, after, planned, ghost, ideas, fill, score, plate, items, buy, dish, served, gist, size, get week() { return week; } };
})();
