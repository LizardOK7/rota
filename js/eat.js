/* Everything about adding food: search, portions, saved meals, recipes and your own foods.
   Works in two modes: logging to the day, or choosing an ingredient for a recipe. */
var Eat = (() => {
  const { $, esc, icon, n0, n1, field, num, read, invalid } = UI, { show } = Nutri;
  let ctx = { mode: 'log' }, stack = [], tab = 'usual', q = '';
  const hide = () => Log.hidden();
  const MEAL = Object.fromEntries(Log.MEALS), low = m => (MEAL[m] || T('Snacks')).toLowerCase();

  /* ---------- moving between screens ---------- */
  function go(fn) { stack.push(fn); UI.turn(1); fn(); }
  function back() { stack.pop(); UI.turn(-1); const f = stack[stack.length - 1]; f ? f() : UI.close(); }
  function swap(fn) { stack[stack.length - 1] = fn; UI.turn(1); fn(); }

  function open(set = {}) { ctx = { mode: 'log', meal: set.meal || Log.mealNow() }; q = ''; stack = [picker]; picker(); Foods.load().then(ok => $('#q-out') && results(ok)); }
  function edit(rec) { ctx = { mode: 'log', meal: rec.meal }; stack = [() => detail(Foods.find(rec.food) || Foods.fromEntry(rec), rec, rec)]; Foods.load().then(() => { if (stack.length) stack[0](); }); if (Foods.state !== 'ready') stack[0](); }

  /* ---------- picker ---------- */
  function picker() {
    const item = ctx.mode === 'item', day = Main.date === UI.today() ? '' : `, ${UI.dayName(Main.date).toLowerCase()}`;
    UI.sheet(item ? T('Add an ingredient') : `${T('Add to {0}{1}', low(ctx.meal), day)}`, `${item ? '' : Log.tabs('food')}<div class="picker"><div class="find"><label class="box" for="q">${icon('search')}<input id="q" type="search" enterkeyhint="search" placeholder="${T('Search foods')}" value="${esc(q)}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${T('Search foods')}"></label><button type="button" class="round edge" data-act="scan" aria-label="${T('Scan a barcode')}">${icon('scan')}</button></div>
      <div id="q-out"></div></div>`, null, item);
    const i = $('#q'); let t; i.oninput = () => { q = i.value; clearTimeout(t); t = setTimeout(results, 60); };
    results(); if (matchMedia('(pointer: fine)').matches) i.focus();
  }
  const portionText = (g, unit, qty) => unit === 'g' ? `${n1(g)} g` : `${n1(qty)} ${T.unit(unit)}, ${n1(g)} g`;
  function row(f, g, unit, qty) {
    if (!g) { g = f.serve || 100; unit = f.serve ? f.serveName || 'serving' : 'g'; qty = f.serve ? 1 : 100; }
    const k = f.n.kcal, w = Foods.warns(f, Store.get('profile') || {}), w2 = Foods.maybe(f, Store.get('profile') || {}), d = `data-id="${esc(f.id)}" data-g="${g}" data-u="${esc(unit)}" data-q="${qty}"`;
    return `<div class="fr"><button type="button" class="fr-main" data-act="food-open" ${d}>${icon(f.cat, 'cat')}<span><b>${esc(f.name)}</b><small>${f.brand ? esc(f.brand) + ', ' : ''}${esc(portionText(g, unit, qty))}${w.length ? `<em>${T('Contains {0}', esc(w.join(` ${T('and')} `)))}</em>` : ''}${w2.length ? `<em>${T('May contain {0}', esc(w2.join(` ${T('and')} `)))}</em>` : ''}</small></span>${hide() ? '' : `<i>${k == null ? '?' : n0(k * g / 100)}</i>`}</button><button type="button" class="round morph" data-act="food-add" ${d} aria-label="${T('Add {0}', esc(f.name))}">${icon('plus')}${icon('check')}</button></div>`;
  }
  /* A line repeated straight from an earlier diary entry */
  const again = e => { const f = e.food && Foods.find(e.food); return `<div class="fr"><button type="button" class="fr-main" data-act="${e.food && e.grams ? 'entry-open' : 'food-add'}" data-e="${esc(e.id)}">${icon(f ? f.cat : 'J', 'cat')}<span><b>${esc(Foods.label(e))}</b><small>${e.grams ? esc(portionText(e.grams, e.unit || 'g', e.qty || e.grams)) : T('Quick add')}</small></span>${hide() ? '' : `<i>${e.kcal == null ? '?' : n0(e.kcal)}</i>`}</button><button type="button" class="round morph" data-act="food-add" data-e="${esc(e.id)}" aria-label="${T('Add {0}', esc(Foods.label(e)))}">${icon('plus')}${icon('check')}</button></div>`; };

  function usual() {
    const m = new Map();
    Store.all('food').sort((a, b) => b.updatedAt - a.updatedAt).forEach(e => { if (!e.name || [T('Quick add'), T('Quick add')].includes(e.name)) return; const k = e.food || e.name.toLowerCase(), o = m.get(k) || { e, s: 0 }; o.s += e.meal === ctx.meal ? 3 : 1; m.set(k, o); });
    return [...m.values()].sort((a, b) => b.s - a.s || b.e.updatedAt - a.e.updatedAt).slice(0, 30).map(x => x.e);
  }
  const sumK = (l, k) => l.reduce((s, x) => s + (x[k] || 0), 0);
  const nothing = (t, act, l) => `<div class="empty"><p>${t}</p>${act ? `<button type="button" class="btn quiet edge" data-act="${act}">${l}</button>` : ''}</div>`;

  function results() {
    const out = $('#q-out'); if (!out) return; let h = '';
    const tools = `<div class="tools"><button type="button" data-act="quick">${icon('bolt')}${hide() ? T('Quick add') : T('Just calories')}</button><button type="button" class="adv" data-act="food-new">${icon('edit')}${T('New food')}</button>${ctx.mode === 'item' ? '' : `<button type="button" class="adv" data-act="recipe-new">${icon('recipe')}${T('New recipe')}</button>`}</div>`;
    if (q.trim()) {
      if (Foods.state === 'failed') h = `<p class="care">${T('The food list didn’t load. Check your connection once, then try again. After that it works offline.')}</p>`;
      else if (Foods.state !== 'ready') h = `<div class="skeleton">${'<i></i>'.repeat(6)}</div>`;
      else {
        const all = Foods.search(q), a = all.filter(f => f.core), b = all.filter(f => !f.core);
        h = `${a.map(f => row(f)).join('')}${b.length ? `<h3>${a.length ? T('More from the USDA list') : T('From the USDA list')}</h3>${(Store.get('profile')?.allergies || []).length ? `<p class="note">${T('This longer list has no allergy information. Rota guesses from the name, so check the label.')}</p>` : ''}${b.slice(0, a.length ? 25 : 50).map(f => row(f)).join('')}` : ''}${all.length ? '' : `<div class="empty"><p>${T('Nothing matches “{0}”. Try one simple word, scan the barcode, or add it yourself.', esc(q))}</p></div>`}${tools}`;
      }
    } else if (ctx.mode === 'item') { const u = usual().filter(e => e.food && e.grams); h = `${u.map(again).join('') || `<div class="empty"><p>${T('Search for each ingredient, then set how much you used.')}</p></div>`}${tools}`; }
    else {
      const T0 = [['usual', T('Usual')], ['star', T('Starred')], ['meal', T('Meals')], ['recipe', T('Recipes')]];
      const L = { usual: () => usual().map(again).join('') || nothing(T('Search above to add your first food. The ones you eat often will wait for you here.')),
        star: () => Store.all('fav').map(f => Foods.find(f.food)).filter(Boolean).map(f => row(f)).join('') || nothing(T('Open any food and tap the star to keep it here.')),
        meal: () => Store.all('meal').map(mealRow).join('') || nothing(T('Eat the same breakfast often? Log it once, then choose “Save as a meal” from the menu beside that meal.')),
        recipe: () => Store.all('recipe').map(r => Foods.find(r.id)).map(f => row(f)).join('') || nothing(T('Add the ingredients once and Rota works out each serving.'), 'recipe-new', T('New recipe')) };
      h = `<div class="seg-ctl wide adv" data-slide="picktab" role="group" aria-label="${T('Your foods')}">${T0.map(([v, l]) => `<button type="button" data-act="picktab" data-v="${v}" aria-pressed="${v === tab}">${l}</button>`).join('')}</div>${L[tab]()}${tools}`;
    }
    out.innerHTML = h; UI.slide(out);
  }
  const mealRow = m => `<div class="fr"><button type="button" class="fr-main" data-act="meal-open" data-id="${esc(m.id)}">${icon('dinner', 'cat')}<span><b>${esc(m.name)}</b><small>${m.items.length} ${m.items.length === 1 ? 'food' : 'foods'}</small></span>${hide() ? '' : `<i>${n0(sumK(m.items, 'kcal'))}</i>`}</button><button type="button" class="round morph" data-act="meal-add" data-id="${esc(m.id)}" aria-label="${T('Add {0}', esc(m.name))}">${icon('plus')}${icon('check')}</button></div>`;

  async function log(items, meal, name) {
    const done = []; for (const i of items) { const { id, kind, updatedAt, date, at, ...x } = i; done.push(await Store.put({ ...x, kind: 'food', date: Main.date, meal: meal || ctx.meal, at: UI.time() })); }
    UI.toast(`${T('Added {0}', name || Foods.label(items[0]))}`, T('Undo'), async () => { for (const d of done) await Store.remove(d.id); });
  }
  function tick(b) { if (!b?.classList.contains('morph')) return; b.classList.add('done'); setTimeout(() => b.isConnected && b.classList.remove('done'), 1400); }

  /* ---------- one food: portion, numbers, star ---------- */
  function detail(f, at = {}, rec = null) {
    const P = Foods.portions(f, UI.U.imperial), item = ctx.mode === 'item', prof = Store.get('profile') || {}, H = hide();
    let unit = at.unit, qty = at.qty, g = at.grams;
    if (!g) { [unit] = P[0]; qty = unit === 'g' ? 100 : 1; }
    if (!P.some(p => p[0] === unit)) { if (g && qty && unit && unit !== 'g') P.unshift([unit, g / qty]); else { unit = 'g'; qty = g || 100; } }
    let meal = rec?.meal || ctx.meal; const starred = Store.all('fav').find(x => x.food === f.id), w = Foods.warns(f, prof), w2 = Foods.maybe(f, prof);
    const gram = () => (P.find(p => p[0] === unit)?.[1] || 1) * (qty || 0);
    UI.sheet(f.name, `<form id="df" novalidate>${w.length ? `<p class="care">${T('Usually contains {0}, which you listed as an allergy or intolerance.', esc(w.join(` ${T('and')} `)))}</p>` : ''}${w2.length ? `<p class="care">${T('May contain {0}. Check the label before you eat it.', esc(w2.join(` ${T('and')} `)))}</p>` : ''}
      <div class="amount"><button type="button" class="round edge" id="less" aria-label="${T('Less')}">${icon('minus')}</button><input id="d-qty" inputmode="decimal" autocomplete="off" aria-label="${T('Amount')}" value="${UI.inp(qty, 2)}"><button type="button" class="round edge" id="more" aria-label="${T('More')}">${icon('plus')}</button></div>
      <div class="units" role="group" aria-label="${T('Portion')}">${P.map(([l, x]) => `<label><input type="radio" name="d-unit" value="${esc(l)}" ${l === unit ? 'checked' : ''}><span>${esc(l === 'g' ? T('grams') : T.unit(l))}${l === 'g' || l === 'oz' ? '' : `<small>${n1(x)} g</small>`}</span></label>`).join('')}</div>
      <div id="d-sum" aria-live="polite"></div>
      ${item ? '' : `<fieldset><legend>${T('Meal')}</legend>${UI.choices('d-meal', Log.MEALS, meal)}</fieldset>${rec ? field(T('Time'), 'd-at', 'type="time"', rec.at) : ''}`}
      ${H ? '' : `<details id="d-all"><summary>${T('All nutrients in this portion')}</summary><div></div></details>`}
      <p class="note">${f.usda ? `${T('Source: USDA Standard Reference 28, “{0}”.', esc(f.usda))}` : f.book ? T('From Rota’s recipe book, worked out from its ingredients.') : f.mine === 'recipe' ? T('Worked out from your recipe’s ingredients.') : f.rec?.source ? `${T('Source: {0}. Check it against the label.', esc(f.rec.source))}` : T('Your own entry.')}</p>
      <footer>${rec && !item ? `<button type="button" class="btn quiet" data-act="logdelete2" data-id="${esc(rec.id)}">${icon('trash')}${T('Delete')}</button>` : f.id && (f.usda || f.mine || f.book) ? `<button type="button" class="btn quiet star ${starred ? 'on' : ''}" id="d-star" aria-pressed="${!!starred}" aria-label="${T('Star this food')}">${icon('star')}</button>` : ''}<button class="btn main">${rec ? T('Save changes') : item ? T('Use this amount') : T('Add')}</button></footer></form>`, null, stack.length > 1);
    const sumBox = $('#d-sum'), Q = $('#d-qty'), t = Main.targetsFor(Main.date);
    const eaten = Store.on('food', Main.date).filter(x => x.id !== rec?.id).reduce((s, x) => s + (x.kcal || 0), 0);
    const draw = () => {
      const G = gram(), v = k => f.n[k] == null ? null : f.n[k] * G / 100, kc = v('kcal');
      if (H) { sumBox.innerHTML = `<p class="lead">${T('{0} g in total', n0(G))}</p>`; return; }
      const mk = [['p', T('Protein'), v('protein'), 4], ['c', T('Carbs'), v('carbs'), 4], ['f', T('Fat'), v('fat'), 9]], tot = mk.reduce((s, m) => s + (m[2] || 0) * m[3], 0) || 1;
      sumBox.innerHTML = `<div class="answer small"><strong data-k="det" data-n="${Math.round(kc || 0)}">${kc == null ? '?' : n0(kc)}</strong><span>${T('kcal')}</span>${unit === 'g' ? '' : `<small>${n1(G)} g</small>`}</div><div class="split" aria-hidden="true">${mk.map(m => `<i class="${m[0]}" style="flex:${Math.max(.001, (m[2] || 0) * m[3] / tot)}"></i>`).join('')}</div>
        <ul class="trio">${mk.map(m => `<li class="${m[0]}"><b>${m[2] == null ? '?' : show(m[2])} g</b>${m[1].toLowerCase()}</li>`).join('')}</ul>${!item && t.mode === 'full' && kc != null ? `<p class="lead">${t.kcal - eaten - kc >= 0 ? `${T('Leaves {0} kcal for {1}', n0(t.kcal - eaten - kc), Main.date === UI.today() ? T('today') : T('that day'))}` : `${T('{0} kcal over your target for {1}', n0(eaten + kc - t.kcal), Main.date === UI.today() ? T('today') : T('that day'))}`}</p>` : ''}`;
      UI.count(sumBox);
      const box = $('#d-all div'); if ($('#d-all').open) box.innerHTML = Nutri.L.map(n => { const x = Nutri.get({ n: f.n }, n.k), a = x === undefined ? null : x * G / 100, go = t.mode === 'full' ? Nutri.goal(n.k, prof, t) : null; return `<div class="nr"><span>${n.name}</span><b>${a === null ? T('Unknown') : `${show(a)} ${n.unit}`}</b><i>${a !== null && go ? `${Math.round(a / go * 100)}%` : ''}</i></div>`; }).join('') + (t.mode === 'full' ? `<p class="note">${T('Percentages are of your daily goal or limit.')}</p>` : '');
    };
    const set = v => { qty = Math.max(0, v); Q.value = UI.inp(qty, 2); draw(); }, step = () => unit === 'g' ? 10 : .5;
    Q.oninput = () => { const v = read(Q.value); if (v !== null && !Number.isNaN(v)) { qty = v; draw(); } }; Q.onfocus = () => Q.select();
    $('#less').onclick = () => set(qty - step() > 0 ? qty - step() : qty); $('#more').onclick = () => set(qty + step());
    $('.units').onchange = e => { const G = gram(); unit = e.target.value; set(unit === 'g' ? Math.round(G) || 100 : unit === 'oz' ? Math.round(G / 28.35 * 2) / 2 || 1 : 1); };
    if ($('#d-all')) $('#d-all').ontoggle = draw;
    const st = $('#d-star'); if (st) st.onclick = async () => { const on = !st.classList.contains('on'); st.classList.toggle('on', on); st.setAttribute('aria-pressed', on); st.firstElementChild.classList.toggle('go', on); await (on ? Store.put({ id: 'fav-' + f.id, kind: 'fav', food: f.id }) : Store.remove('fav-' + f.id)); };
    $('#df').onsubmit = async e => {
      e.preventDefault(); const v = read(Q.value), G = gram(); if (!(v > 0)) return invalid('d-qty', T('Enter an amount above zero.')); if (G > 20000) return invalid('d-qty', T('That’s more than 20 kg. Check the amount.'));
      const x = Foods.entry(f, G, unit, qty);
      if (item) { const cb = ctx.done; ctx.i != null ? cb(x, ctx.i) : cb(x); return; }
      meal = $('[name=d-meal]:checked').value;
      if (rec) { const { deleted, ...old } = rec; UI.close(); await Store.put({ ...old, ...x, food: x.food || old.food, meal, at: $('#d-at').value || old.at }); UI.toast(T('Changes saved')); }
      else { ctx.meal = meal; UI.close(); await log([x], meal, f.name); }
    };
    draw();
  }

  /* ---------- your own food ---------- */
  const LABEL = [['kcal', T('Energy'), 'kcal'], ['fat', T('Fat'), 'g'], ['sat', T('Of which saturated'), 'g'], ['carbs', T('Carbs'), 'g'], ['sugar', T('Of which sugars'), 'g'], ['fibre', T('Fibre'), 'g'], ['protein', T('Protein'), 'g'], ['salt', T('Salt'), 'g']];
  function foodForm(r = {}, note = '') {
    const n = r.n || {}, val = k => k === 'salt' ? (n.na == null ? '' : UI.inp(n.na * 2.5 / 1000, 2)) : n[k] == null ? '' : UI.inp(n[k], 3), extra = Nutri.L.filter(x => 'vm'.includes(x.group) || x.k === 'ala');
    UI.sheet(r.id ? T('Edit food') : T('New food'), `<form id="ff" novalidate>${note ? `<p class="care">${esc(note)}</p>` : ''}
      ${field(T('Name'), 'c-name', 'maxlength="80"', r.name)}<div class="two">${field(T('Brand'), 'c-brand', 'maxlength="60"', r.brand, '', T('Optional'))}${field(T('Barcode'), 'c-code', 'inputmode="numeric" maxlength="14"', r.barcode, '', T('Optional'))}</div>
      <div class="two">${field(T('One serving'), 'c-serve', num, UI.inp(r.serve), 'g', T('Optional'))}${field(T('Serving name'), 'c-sname', `maxlength="30" placeholder="${T('slice, pot, bar')}"`, r.serveName)}</div>
      <fieldset><legend>${T('The numbers below are for')}</legend>${UI.choices('c-per', [['100', T('100 g or 100 ml')], ['serve', T('One serving')]], '100')}</fieldset>
      <div class="label">${LABEL.map(([k, l, u]) => `<label for="c-${k}" class="${l.startsWith('Of') ? 'sub' : ''}"><span>${l}</span><span class="box"><input id="c-${k}" ${num} value="${val(k)}" autocomplete="off"><i>${u}</i></span></label>`).join('')}</div>
      <details ${extra.some(x => n[x.k] != null) ? 'open' : ''}><summary>${T('Vitamins and minerals')}</summary><p>${T('Fill in only what the label lists. Anything left blank counts as unknown, never as zero.')}</p><div class="label">${extra.map(x => `<label for="c-${x.k}"><span>${x.name}</span><span class="box"><input id="c-${x.k}" ${num} value="${val(x.k)}" autocomplete="off"><i>${x.unit}</i></span></label>`).join('')}</div></details>
      <footer>${r.id ? `<button type="button" class="btn quiet" data-act="mine-del" data-id="${esc(r.id)}">${icon('trash')}${T('Delete')}</button>` : ''}<button class="btn main">${T('Save food')}</button></footer></form>`, null, stack.length > 1);
    $('#ff').onsubmit = async e => {
      e.preventDefault(); const V = id => $('#c-' + id).value.trim(); if (!V('name')) return invalid('c-name', T('Give the food a name.'));
      const serve = read(V('serve')); if (serve !== null && !(serve > 0 && serve <= 5000)) return invalid('c-serve', T('Enter grams above zero.'));
      const per = $('[name=c-per]:checked').value; if (per === 'serve' && !serve) return invalid('c-serve', T('Enter how many grams one serving is.'));
      const code = V('code'); if (code && !/^\d{8,14}$/.test(code)) return invalid('c-code', T('A barcode has 8 to 14 digits.'));
      const m = {}; for (const k of [...LABEL.map(l => l[0]), ...extra.map(x => x.k)]) { const v = read(V(k)); if (v === null) continue; if (Number.isNaN(v)) return invalid('c-' + k, T('Use numbers only.')); const x = v * (per === 'serve' ? 100 / serve : 1); if (k === 'salt') m.na = x * 1000 / 2.5; else m[k] = x; }
      if ((m.protein || 0) + (m.carbs || 0) + (m.fat || 0) > 105) return invalid('c-fat', T('Fat, carbs and protein add up to more than 100 g per 100 g. Check the numbers.'));
      if (m.kcal > 905) return invalid('c-kcal', T('That’s more than pure fat holds. Check it isn’t in kilojoules.'));
      if (m.kcal == null && m.protein != null && m.carbs != null && m.fat != null) m.kcal = Math.round(m.protein * 4 + m.carbs * 4 + m.fat * 9 + (m.fibre || 0) * 2);
      const o = await Store.put({ ...(r.id ? r : { source: r.source, ...(r.flags ? { flags: r.flags } : {}), ...(r.may ? { may: r.may } : {}) }), kind: 'myfood', name: V('name'), brand: V('brand'), barcode: code, serve, serveName: V('sname'), n: m });
      if (ctx.mode === 'page') { UI.close(); return UI.toast(T('Food saved')); }
      UI.toast(T('Food saved')); swap(() => detail(Foods.find(o.id)));
    };
  }

  /* ---------- recipes ---------- */
  let rd = null; const keep = () => Store.local.set('recipe', rd);
  function recipe(r) {
    if (r !== undefined) rd = r ? JSON.parse(JSON.stringify(r)) : Store.local.get('recipe') || { name: '', servings: 4, items: [], steps: '' };
    const H = hide();
    UI.sheet(rd.id ? T('Edit recipe') : T('New recipe'), `<form id="rf" novalidate>${field(T('Name'), 'r-name', `maxlength="80" placeholder="${T('Lentil soup')}"`, rd.name)}
      <div class="two">${field(T('Servings'), 'r-serv', num, UI.inp(rd.servings))}${field(T('Cooked weight'), 'r-weight', num, UI.inp(rd.weight), 'g', T('Optional. Lets you log it by weight'))}</div>
      <header class="head"><h3>${T('Ingredients')}</h3><button type="button" class="btn quiet" data-act="ing-add">${icon('plus')}${T('Add')}</button></header>
      <div id="r-items">${rd.items.map((x, i) => `<div class="fr"><button type="button" class="fr-main" data-act="ing-edit" data-i="${i}"><span><b>${esc(Foods.label(x))}</b><small>${esc(portionText(x.grams, x.unit, x.qty))}</small></span>${H ? '' : `<i>${x.kcal == null ? '?' : n0(x.kcal)}</i>`}</button><button type="button" class="round" data-act="ing-del" data-i="${i}" aria-label="${T('Remove {0}', esc(Foods.label(x)))}">${icon('close')}</button></div>`).join('') || `<p class="lead">${T('Nothing added yet.')}</p>`}</div>
      ${H ? '' : '<div id="r-sum"></div>'}
      <label class="field" for="r-steps"><span>${T('Method')}</span><textarea id="r-steps" rows="5" maxlength="6000" placeholder="${T('Optional')}">${esc(rd.steps)}</textarea></label>
      <footer>${rd.id ? `<button type="button" class="btn quiet" data-act="mine-del" data-id="${esc(rd.id)}">${icon('trash')}${T('Delete')}</button>` : rd.items.length || rd.name ? `<button type="button" class="btn quiet" data-act="recipe-clear">${T('Start over')}</button>` : ''}<button class="btn main">${T('Save recipe')}</button></footer></form>`, null, stack.length > 1);
    const sum = () => { const b = $('#r-sum'); if (!b) return; const s = Math.max(.1, rd.servings || 1); b.innerHTML = rd.items.length ? `<div class="per"><b>${n0(sumK(rd.items, 'kcal') / s)} kcal</b> ${T('per serving, with {0} g protein, {1} g carbs and {2} g fat', n0(sumK(rd.items, 'protein') / s), n0(sumK(rd.items, 'carbs') / s), n0(sumK(rd.items, 'fat') / s))}</div>` : ''; };
    $('#rf').oninput = () => { rd.name = $('#r-name').value; const s = read($('#r-serv').value), w = read($('#r-weight').value); rd.servings = s > 0 ? s : null; rd.weight = w > 0 ? w : null; rd.steps = $('#r-steps').value; if (!rd.id) keep(); sum(); };
    $('#rf').onsubmit = async e => {
      e.preventDefault(); if (!rd.name.trim()) return invalid('r-name', T('Give the recipe a name.')); if (!(rd.servings > 0 && rd.servings <= 100)) return invalid('r-serv', T('Enter 1 to 100 servings.')); if (!rd.items.length) return UI.toast(T('Add at least one ingredient first'));
      const isNew = !rd.id, o = await Store.put({ ...rd, kind: 'recipe', name: rd.name.trim() }); if (isNew) Store.local.set('recipe', null); rd = null;
      if (ctx.mode === 'page') { UI.close(); return UI.toast(T('Recipe saved')); }
      UI.toast(T('Recipe saved')); swap(() => detail(Foods.find(o.id)));
    };
    sum();
  }
  function ingredient(i) {
    const old = { ...ctx }, end = () => { ctx = old; if (!rd.id) keep(); }, base = stack.length;
    ctx = { mode: 'item', i, meal: old.meal, done: (x, j) => { if (j != null) rd.items[j] = x; else rd.items.push(x); end(); stack.length = base; UI.turn(-1); recipe(); } };
    ctx.cancel = end;
    if (i != null) { const x = rd.items[i]; go(() => detail(Foods.find(x.food) || Foods.fromEntry(x), x)); } else { q = ''; go(picker); }
  }

  /* ---------- saved meals and copying ---------- */
  function mealView(id) {
    const m = Store.get(id); if (!m) return back();
    UI.sheet(m.name, `<div>${m.items.map(x => `<div class="row still"><span><b>${esc(Foods.label(x))}</b><small>${x.grams ? esc(portionText(x.grams, x.unit || 'g', x.qty || x.grams)) : T('Quick add')}</small></span>${hide() ? '' : `<em>${x.kcal == null ? '?' : n0(x.kcal)}</em>`}</div>`).join('')}</div>${hide() ? '' : `<p class="per"><b>${n0(sumK(m.items, 'kcal'))} kcal</b> ${T('with {0} g protein', n0(sumK(m.items, 'protein')))}</p>`}
      <div class="btns"><button type="button" class="btn quiet" data-act="mine-del" data-id="${esc(id)}">${icon('trash')}${T('Delete')}</button>${ctx.mode === 'page' ? '' : `<button type="button" class="btn main" data-act="meal-add" data-close="1" data-id="${esc(id)}">${T('Add to {0}', low(ctx.meal))}</button>`}</div>`, null, stack.length > 1);
  }
  const mealOf = (d, m) => Store.on('food', d).filter(f => (f.meal || 'snack') === m);
  function menu(m) {
    ctx = { mode: 'log', meal: m }; stack = [() => menu(m)]; const past = Main.date !== UI.today(), list = mealOf(Main.date, m);
    const b = (act, i, t, s) => `<button class="row" data-act="${act}" data-meal="${m}">${icon(i)}<span><b>${t}</b><small>${s}</small></span></button>`;
    UI.sheet(MEAL[m], `${list.length ? b('meal-save', 'star', T('Save as a meal'), T('Add all of it again with one tap')) : ''}${past && list.length ? b('meal-today', 'right', T('Copy to today'), `${T('Adds it to today’s {0}', low(m))}`) : ''}${b('ideas', 'best', T('Get ideas'), T('Recipes that fit what’s left of your day'))}${b('copy-pick', 'copy', T('Copy from another day'), T('Choose from the days you’ve logged'))}`);
  }
  function saveMeal(m) {
    const list = mealOf(Main.date, m);
    UI.sheet(T('Save as a meal'), `<form id="mf" novalidate>${field(T('Name'), 'm-name', 'maxlength="60"', `${m === 'snack' ? T('Snack') : MEAL[m]}: ${list[0] ? Foods.label(list[0]) : ''}`.slice(0, 60))}<p class="note">${list.map(x => esc(Foods.label(x))).join(', ')}</p><footer><button class="btn main">${T('Save meal')}</button></footer></form>`, null, true);
    $('#mf').onsubmit = async e => { e.preventDefault(); const name = $('#m-name').value.trim(); if (!name) return invalid('m-name', T('Give the meal a name.')); await Store.put({ kind: 'meal', name, items: list.map(({ id, kind, updatedAt, date, at, meal, ...x }) => x) }); UI.close(); UI.toast(T('Meal saved. Find it under Add, then Meals.')); };
  }
  function copyPick(m) {
    const days = [...new Set(Store.all('food').filter(f => (f.meal || 'snack') === m && f.date !== Main.date).map(f => f.date))].sort().reverse().slice(0, 21);
    UI.sheet(`${T('Copy {0}', low(m))}`, days.map(d => { const l = mealOf(d, m); return `<button class="row" data-act="copy-from" data-meal="${m}" data-d="${d}"><span><b>${UI.dayName(d)}, ${UI.fmt(d, { day: 'numeric', month: 'short' })}</b><small>${esc(l.map(Foods.label).join(', '))}</small></span>${hide() ? '' : `<em>${n0(sumK(l, 'kcal'))}</em>`}</button>`; }).join('') || `<p class="lead">${T('No other day has any {0} yet.', low(m))}</p>`, null, true);
  }

  Object.assign(Act, {
    back: () => { if (UI.backTo) { const f = UI.backTo; UI.turn(-1); return f(); } if (ctx.mode === 'item' && ctx.cancel && stack.length && stack[stack.length - 1] === picker) ctx.cancel(); else if (ctx.mode === 'item' && ctx.i != null) ctx.cancel(); if (!stack.length) return UI.close(); back(); },
    picktab: b => { tab = b.dataset.v; results(); },
    'food-open': b => { const f = Foods.find(b.dataset.id); f && go(() => detail(f, { grams: +b.dataset.g, unit: b.dataset.u, qty: +b.dataset.q })); },
    'entry-open': b => { const e = Store.get(b.dataset.e); e && go(() => detail(Foods.find(e.food) || Foods.fromEntry(e), e)); },
    'food-add': async b => {
      let x; if (b.dataset.e) { x = { ...Store.get(b.dataset.e) }; } else x = Foods.entry(Foods.find(b.dataset.id), +b.dataset.g, b.dataset.u, +b.dataset.q);
      if (ctx.mode === 'item') { const { id, kind, updatedAt, date, at, meal, ...y } = x; return ctx.done(y); }
      tick(b.classList.contains('morph') ? b : b.nextElementSibling); await log([x]);
    },
    quick: () => { if (ctx.mode === 'item') return UI.toast(T('Recipes need foods with a weight. Use New food instead.')); go(() => Log.open('food', null, { quick: true, meal: ctx.meal })); },
    'food-new': () => { const name = q.trim(); go(() => foodForm({ name: name ? name[0].toUpperCase() + name.slice(1) : '' })); },
    'recipe-new': () => { if (stack.length && $('#sheet').open) go(() => recipe(rd && !rd.id ? undefined : null)); else { ctx = { mode: 'page' }; stack = [() => recipe(rd && !rd.id ? undefined : null)]; stack[0](); } },
    'recipe-clear': () => { Store.local.set('recipe', null); rd = null; recipe(null); },
    'ing-add': () => ingredient(null), 'ing-edit': b => ingredient(+b.dataset.i), 'ing-del': b => { rd.items.splice(+b.dataset.i, 1); if (!rd.id) keep(); recipe(); },
    'meal-open': b => go(() => mealView(b.dataset.id)),
    'meal-add': async b => { const m = Store.get(b.dataset.id); tick(b); if (b.dataset.close) UI.close(); await log(m.items, ctx.meal, m.name); },
    'meal-menu': b => menu(b.dataset.meal), 'meal-save': b => go(() => saveMeal(b.dataset.meal)), 'copy-pick': b => go(() => copyPick(b.dataset.meal)),
    'copy-from': async b => { const l = mealOf(b.dataset.d, b.dataset.meal); UI.close(); await log(l, b.dataset.meal, low(b.dataset.meal)); },
    'meal-today': async b => { const l = mealOf(Main.date, b.dataset.meal); UI.close(); Main.setDate(UI.today()); await log(l, b.dataset.meal, low(b.dataset.meal)); },
    'repeat': async b => log(mealOf(UI.shift(Main.date, -1), b.dataset.meal), b.dataset.meal, `${T('yesterday’s {0}', low(b.dataset.meal))}`),
    logdelete2: b => { UI.close(); Log.del(b.dataset.id); },
    'mine-del': async b => { const old = await Store.remove(b.dataset.id); rd = null; if (stack.length > 1) { back(); } else UI.close(); old && UI.toast(T('Deleted'), T('Undo'), () => { const { deleted, ...r } = old; Store.put(r); }); },
    'mine-edit': b => { const r = Store.get(b.dataset.id); ctx = { mode: 'page' }; const f = r.kind === 'recipe' ? () => recipe(rd?.id === r.id ? undefined : r) : r.kind === 'meal' ? () => mealView(r.id) : () => foodForm(r); stack = [f]; f(); },
    'mine-new': () => { ctx = { mode: 'page' }; stack = [() => foodForm()]; foodForm(); },
    'show-food': b => { ctx = { mode: 'log', meal: Log.mealNow() }; const f = Foods.find(b.dataset.id); if (!f) return; const g = +b.dataset.g || f.serve || 100; if ($('#sheet').open && stack.length) return go(() => detail(f)); stack = [() => detail(f)]; detail(f); }
  });
  return { picker, open, edit, go, swap, back, detail, foodForm, begin: f => { stack = [f]; f(); }, reset: c => { ctx = c; }, get mode() { return ctx.mode; } };
})();
