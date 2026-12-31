/* The food list: the built-in USDA data, your own foods and your recipes, all in one shape:
   { id, name, cat, serve, ports: [[label, grams]], n: { nutrients per 100 g } } */
var Foods = (() => {
  const CATS = { F: T('Fruit'), B: T('Berries'), V: T('Vegetables'), L: T('Leafy greens'), R: T('Roots and potatoes'), U: T('Mushrooms'), G: T('Grains'), C: T('Bread and cereal'), P: T('Beans and lentils'), T: T('Tofu and soya'), N: T('Nuts'), S: T('Seeds'), H: T('Fish'), X: T('Shellfish'), O: T('Poultry'), M: T('Meat'), E: T('Eggs'), D: T('Milk and yoghurt'), K: T('Cheese'), A: T('Oils and spreads'), Y: T('Sauces and spices'), W: T('Drinks'), Z: T('Snacks and sweets'), J: T('Ready meals') };
  /* Which allergens each letter in the data stands for */
  /* Also in the data: M meat, v made from animals, r animal rennet, t traces of milk are common, l lupin (can trigger a peanut allergy) */
  const SOFT = { t: 'milk', l: 'peanuts' };
  const FLAG = { g: 'gluten', s: 'soy', m: 'milk', e: 'eggs', f: 'fish', n: 'nuts', p: 'peanuts', q: 'sesame', c: 'shellfish' };
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '');
  const ALSO = { yoghurt: 'yogurt', courgette: 'zucchini', aubergine: 'eggplant', prawn: 'shrimp', rocket: 'arugula', swede: 'rutabaga', mince: 'ground', chickpea: 'garbanzo', crisps: 'chips', oatmeal: 'porridge oats', oats: 'oatmeal', soda: 'cola', fries: 'chips french fried', pepper: 'bell pepper capsicum', skyr: '', quark: '', steak: 'beef', rapeseed: 'canola', spaghetti: '', pasta: 'spaghetti macaroni penne noodles', porridge: 'oatmeal', biscuits: 'cookies', coriander: 'cilantro', tomato: 'tomatoes' };
  /* Nudged up in search because people log them so often */
  const EVERYDAY = new Set(['Chicken breast, roasted', 'Egg, boiled', 'White rice, cooked', 'Milk, semi-skimmed, vitamin D added', 'Cheddar', 'Wholemeal bread', 'Coffee, black', 'Apple', 'Pasta, cooked', 'Potato, boiled', 'Yoghurt, plain, low fat', 'Oats, dry', 'Salmon, farmed, cooked', 'Butter', 'Olive oil']);
  let list = [], map = new Map(), state = 'idle', wait = null;

  function build() {
    const K = FOOD_KEYS;
    /* Many recipes name parmesan, which isn't vegetarian. This stand-in lets everyone choose a cheese that suits them. */
    const pm = FOOD_ROWS.find(r => r[1] === 'Parmesan'); FOOD_ROWS.push([990001, 'Hard cheese, parmesan style', 'K', 'mi', ...pm.slice(4)]);
    list = FOOD_ROWS.map(r => {
      const f = { id: 'u' + r[0], name: r[1], cat: r[2], flags: r[3], serve: r[4] || 0, raw: r[5], p: r[6], usda: r[7] || r[1], core: !!r[7], en: r[1] };
      let extra = ''; if (f.core) for (const k in ALSO) if (plain(f.en).includes(k)) extra += ' ' + ALSO[k];
      if (LANG === 'sv' && f.core) { f.name = SV_FOOD[f.en] || f.en; extra += ' ' + plain(f.en) + ' ' + plain(SV_ALSO[f.en] || ''); }
      f.low = plain(f.name); f.hay = ' ' + f.low + extra; f.desc = f.core ? ' ' + plain(f.usda).replace(/with(out)? (added )?salt|salted/g, '') : '';
      Object.defineProperty(f, 'n', { get() { if (!this._n) { this._n = {}; this.raw.forEach((v, i) => { if (v !== null) this._n[K[i]] = v; }); } return this._n; } });
      Object.defineProperty(f, 'ports', { get() { return this.p ? this.p.split('|').map(x => { const i = x.lastIndexOf('='); return [x.slice(0, i), +x.slice(i + 1)]; }) : []; } });
      return f;
    });
    map = new Map(list.map(f => [f.id, f])); FOOD_ROWS.length = 0; buildBook(); state = 'ready';
  }
  /* Loaded after the first screen is up, so the app opens fast */
  function load() {
    if (wait) return wait; state = 'loading';
    return wait = new Promise(ok => {
      const get = src => new Promise((y, n) => { const s = document.createElement('script'); s.src = src; s.onload = y; s.onerror = n; document.head.append(s); });
      Promise.all([get('data/foods.js'), get('data/recipes.js')]).then(() => { build(); ok(true); }).catch(() => { state = 'failed'; wait = null; ok(false); });
    });
  }

  /* The recipe book: each recipe is also a food, so it can be searched, planned and logged by the serving */
  let book = [];
  function buildBook() {
    book = RECIPE_ROWS.map(r => {
      const items = r[7].map(x => ({ f: map.get('u' + x[0]), g: x[1], amt: x[2] })), total = items.reduce((s, i) => s + i.g, 0), n = {};
      FOOD_KEYS.forEach(k => { let v = 0, known = 0; items.forEach(i => { const x = i.f.n[k]; if (x != null) { v += x * i.g / 100; known += i.f.n.kcal * i.g; } else if (i.f.cat === 'Y') known += i.f.n.kcal * i.g; }); if (known > .7 * items.reduce((s, i) => s + i.f.n.kcal * i.g, 0)) n[k] = v / total * 100; });
      const f = { id: 'r:' + r[0], name: LANG === 'sv' ? r[2] : r[1], en: r[1], meals: r[3], min: r[4], cost: r[5], servings: r[6], items, steps: LANG === 'sv' ? r[9] : r[8], serve: Math.round(total / r[6]), n, cat: 'J', book: true, core: true, ports: [], flags: letters(items.map(i => i.f)) };
      f.low = plain(f.name); f.hay = ' ' + f.low + ' ' + plain(f.en); f.desc = ''; return f;
    });
    book.forEach(f => map.set(f.id, f)); RECIPE_ROWS.length = 0;
  }

  /* Everything the ingredients bring along */
  const letters = l => [...new Set(l.map(f => (f.flags || '').replace(/[ix]/g, '') + ('MO'.includes(f.cat) ? 'M' : 'DKE'.includes(f.cat) ? 'v' : f.cat === 'H' ? 'f' : f.cat === 'X' ? 'c' : '')).join(''))].join('');
  /* The long USDA list has no allergy marks, so its names are read instead. That can only ever say "may contain". */
  const HINT = [['m', /\b(milk|cheeses?|cheddar|mozzarella|parmesan|yogurts?|cream|creamy|butter|buttermilk|whey|casein|custard|puddings?|milkshake|latte|cheeseburger|cheesecake|pizza|macaroni and cheese|ice cream|milk chocolate)\b/], ['e', /\b(eggs?|omelet|mayonnaise|meringue|custard|quiche|cakes?|cookies?|waffles?|pancakes?|doughnuts?|muffins?|egg noodles|french toast)\b/],
    ['g', /\b(wheat|breads?|breaded|buns?|rolls?|crackers?|cookies?|cakes?|pies?|pastr\w*|pasta|macaroni|spaghetti|noodles?|ravioli|lasagna|biscuits?|muffins?|waffles?|pancakes?|pretzels?|bagels?|croissants?|pizza|couscous|bulgur|barley|rye|malt\w*|oats?|oatmeal|semolina|gluten|batter|doughnuts?|stuffing|burritos?|sandwich\w*|beer|granola|cereals?|flour tortillas?|hamburgers?|cheeseburger|gravy|croutons|soy sauce)\b/],
    ['s', /\b(soy|soya|soybeans?|tofu|tempeh|miso|natto|edamame|teriyaki)\b/], ['f', /\b(fish|salmon|tuna|cod|haddock|halibut|herring|mackerel|sardines?|anchov\w*|trout|surimi|caviar|roe|worcestershire|caesar)\b/], ['c', /\b(crustaceans?|mollusks?|shrimps?|crabs?|lobsters?|clams?|oysters?|mussels?|scallops?|squid|prawns?)\b/],
    ['n', /\b(almonds?|walnuts?|pecans?|cashews?|pistachios?|hazelnuts?|macadamias?|brazilnuts?|pine nuts|mixed nuts|praline|marzipan|nougat)\b/], ['p', /\bpeanuts?\b/], ['q', /\b(sesame|tahini|hummus|halvah?)\b/]];
  const NOT = /\b(peanut|almond|cashew|sesame|seed|cocoa|apple|nut|sunflower|shea) butter|coconut (milk|cream)|(soy|soya|almond|rice) ?milk|cream of tartar|butter ?(nut|bur|head)\w*|butter beans?|non-?dairy|milkfish|without (milk|butter|egg\w*)|gluten[- ]free|rice (noodles?|cakes?|flour)|eggplant|egg ?free|dairy[- ]free|corn (flour|cakes?)|crab ?apples?|meatless|imitation (egg|milk|cheese)|fish ?oil/g;
  function hints(f) {
    if (f.may !== undefined) return f.may; if (f.core || f.mine || !f.usda) return '';
    const s = f.usda.toLowerCase(), free = /gluten[- ]free/.test(s), n = s.replace(NOT, x => /peanut|almond|cashew|sesame|soy/.test(x) ? x.replace(/ ?(butter|milk)/, '') : /fish ?oil/.test(x) ? 'fish' : ' ');
    return f.may = HINT.filter(([k, re]) => !(k === 'g' && free) && re.test(n)).map(h => h[0]).join('') + ({ H: 'f', D: 'm', K: 'm', E: 'e' }[f.cat] || '');
  }

  const sum = (items, k) => { let v = 0, known = false; items.forEach(i => { const x = Nutri.get(i, k); if (x !== undefined) { v += x; known = true; } }); return known ? v : undefined; };
  const KEYS = () => typeof FOOD_KEYS === 'undefined' ? ['kcal', 'protein', 'carbs', 'fat'] : FOOD_KEYS;
  const fromMine = r => ({ id: r.id, name: r.name, brand: r.brand, cat: 'J', mine: 'food', serve: r.serve || 0, serveName: r.serveName, ports: [], n: r.n || {}, rec: r, flags: r.flags || '', may: r.may || '' });
  function fromRecipe(r) {
    const raw = r.items.reduce((s, i) => s + (i.grams || 0), 0), g = r.weight || raw || 100, n = {};
    KEYS().forEach(k => { const v = sum(r.items, k); if (v !== undefined) n[k] = v / g * 100; });
    return { id: r.id, name: r.name, cat: 'G', mine: 'recipe', flags: letters(r.items.map(i => find(i.food)).filter(Boolean)), serve: Math.max(1, Math.round(g / (r.servings || 1))), ports: [], n, rec: r };
  }
  const mine = () => [...Store.all('myfood').map(fromMine), ...Store.all('recipe').map(fromRecipe)];
  function find(id) {
    if (!id) return null; if (map.has(id)) return map.get(id);
    const r = Store.get(id); return r && r.kind === 'myfood' ? fromMine(r) : r && r.kind === 'recipe' ? fromRecipe(r) : null;
  }
  /* An old entry whose food is gone still scales from its own numbers */
  function fromEntry(e) {
    const g = e.grams || 100, n = {}; ['kcal', 'protein', 'carbs', 'fat'].forEach(k => { if (e[k] != null) n[k] = e[k] / g * 100; });
    for (const k in e.n || {}) n[k] = e.n[k] / g * 100;
    return { id: e.food, name: e.name, cat: 'J', serve: 0, ports: [], n };
  }

  function portions(f, imperial) {
    const o = [], seen = new Set(), add = (l, g) => { if (g > 0 && !seen.has(l)) { seen.add(l); o.push([l, g]); } };
    if (f.serve) add(f.serveName || 'serving', f.serve);
    f.ports.forEach(([l, g]) => { if (!(imperial && l.startsWith('dl')) && !(LANG === 'sv' && !imperial && /^cup|cubic inch/.test(l))) add(l, g); });
    add('g', 1); if (imperial) add('oz', 28.35);
    return o;
  }
  /* Makes a diary line. Values are copied in, so history never changes if a food does. */
  function entry(f, grams, unit = 'g', qty = grams) {
    const x = { name: f.brand ? `${f.name}, ${f.brand}` : f.name, food: f.id, grams: Math.round(grams * 10) / 10, unit, qty, n: {} };
    for (const k in f.n) { const v = +(f.n[k] * grams / 100).toPrecision(4); if (['kcal', 'protein', 'carbs', 'fat'].includes(k)) x[k] = k === 'kcal' ? Math.round(v) : Math.round(v * 10) / 10; else x.n[k] = v; }
    return x;
  }

  function search(q, limit = 60) {
    const t = plain(q).split(/[\s,]+/).filter(Boolean); if (!t.length) return [];
    const uses = {}; Store.all('food').forEach(e => { if (e.food) uses[e.food] = (uses[e.food] || 0) + 1; });
    const favs = new Set(Store.all('fav').map(f => f.food)), out = [];
    const own = mine().map(f => ({ ...f, desc: "", low: plain(f.name), hay: ' ' + plain(f.name + ' ' + (f.brand || '')), core: true }));
    const test = f => {
      let s = 0, loose = false;
      for (const w of t) {
        const stem = w.length > 4 ? w.replace(/(es|s)$/, '') : w, i = f.hay.indexOf(' ' + stem);
        if (i < 0 && !f.hay.includes(stem)) { if (!f.desc || !f.desc.includes(' ' + stem)) return; s -= 60; continue; }
        /* Swedish joins words, so tomatsoppa should still answer to soppa */
        if (i < 0) loose = !f.low.includes(stem); s += f.low.startsWith(stem) ? 23 : (' ' + f.low).includes(' ' + stem) ? 20 : i >= 0 ? 8 : loose ? -60 : LANG === 'sv' && w.length > 3 ? 2 : -60;
        if (new RegExp(`(^|[ ,])${w.replace(/[^a-z0-9]/g, '.')}($|[ ,])`).test(f.low)) s += 7; else if (f.hay.includes(` ${w} `) || f.hay.endsWith(' ' + w)) s += 9;
      }
      if (f.low === t.join(' ')) s += 40;
      if ((f.flags || '').includes('i')) s -= 12; if (f.book) s -= 14;
      if (f.core) s += 60 + (/cooked|boiled|roasted/i.test(f.en || '') && 'MOHGPE'.includes(f.cat) ? 5 : 0) + (EVERYDAY.has(f.en) ? 9 : 0); if (f.mine) s += 10; s -= f.low.length / 12; if (!loose) s += Math.min(40, (uses[f.id] || 0) * 6) + (favs.has(f.id) ? 20 : 0);
      out.push([s, f]);
    };
    own.forEach(test); book.forEach(test); list.forEach(test);
    return out.sort((a, b) => b[0] - a[0]).slice(0, limit).map(x => x[1]);
  }

  const has = (p, a) => (p.allergies || []).includes(a);
  /* What a food contains that this person avoids, and what it may contain */
  const warns = (f, p) => [...new Set([...(f.flags || '')].map(c => FLAG[c]).filter(a => a && (has(p, a) || (a === 'milk' && has(p, 'lactose')))))].map(a => T(a));
  const maybe = (f, p) => { const sure = warns(f, p); return [...new Set([...[...(f.flags || '')].map(c => SOFT[c]).filter(a => a && has(p, a)), ...[...hints(f)].map(c => FLAG[c]).filter(a => a && (has(p, a) || (a === 'milk' && has(p, 'lactose'))))])].map(a => T(a)).filter(a => !sure.includes(a)); };
  /* '' when the food fits the diet, otherwise what it isn't. Only claims what the data shows. */
  const VEGAN = 'FBVLRUGCPTNSAYWZJ';
  function offDiet(f, d) {
    if (!d || d === 'any') return ''; const fl = f.flags || '', no = { pescatarian: T('Contains meat'), vegetarian: T('Not vegetarian'), vegan: T('Not vegan') }[d];
    if ('MO'.includes(f.cat) || fl.includes('M')) return no; if (d === 'pescatarian') return '';
    if ('HX'.includes(f.cat) || /[fcr]/.test(fl)) return no;
    return d === 'vegan' && (!VEGAN.includes(f.cat) || /[vme]/.test(fl)) ? no : '';
  }
  /* A disliked word counts wherever it appears, including in a recipe's ingredients */
  function disliked(f, p) {
    const no = plain(p.dislikes || '').split(/[,;\n]+/).map(s => s.trim()).filter(s => s.length > 2).map(x => x.replace(/(es|s)$/, '')); if (!no.length) return false;
    const names = [f.low || '', plain(f.en || ''), ...(f.items || []).flatMap(i => i.f ? [i.f.low, plain(i.f.en || '')] : [])]; return no.some(x => names.some(n => n.includes(x)));
  }
  /* Can this be suggested? Uses diet, allergies and dislikes. */
  const suits = (f, p) => !warns(f, p).length && !maybe(f, p).length && !offDiet(f, p.diet) && !disliked(f, p);
  /* The same question for a food that's only named in a text: letters as in the data */
  const allows = (p, fl, name = '') => suits({ cat: 'Y', flags: fl, low: plain(name), core: true }, p);
  /* Short reasons to show on a card or recipe */
  const misfit = (f, p) => [...(offDiet(f, p.diet) ? [offDiet(f, p.diet)] : []), ...(warns(f, p).length ? [T('Contains {0}', warns(f, p).join(` ${T('and')} `))] : []), ...(maybe(f, p).length ? [T('May contain {0}', maybe(f, p).join(` ${T('and')} `))] : [])];
  /* Built-in foods follow the app's language, even in old entries */
  const label = e => { const f = e.food && map.get(e.food); return f && f.core ? f.name : e.name; };
  const core = () => list.filter(f => f.core && !f.flags.includes('i'));
  return { label, get book() { return book; }, get list() { return list; }, CATS, load, find, fromEntry, portions, entry, search, suits, allows, misfit, warns, maybe, core, mine, plain, get state() { return state; } };
})();
