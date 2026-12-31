/* The quick-add sheet and every kind of entry it can create or edit. */
var Log = (() => {
  const { $, esc, icon, field, num, read, invalid, U, n0 } = UI;
  const MEALS = [['breakfast', T('Breakfast')], ['lunch', T('Lunch')], ['dinner', T('Dinner')], ['snack', T('Snacks')]];
  const MOVES = { walk: T('Walk'), run: T('Run'), cycle: T('Cycling'), strength: T('Strength'), mobility: T('Mobility'), swim: T('Swimming'), sport: T('Sport'), other: T('Other') };
  const TABS = [['food', T('Food')], ['water', T('Water')], ['activity', T('Movement')], ['sleep', T('Sleep')], ['weight', T('Weight')]];
  const mealNow = () => { const h = new Date().getHours(); return h < 10 ? 'breakfast' : h < 14 ? 'lunch' : h >= 17 && h < 22 ? 'dinner' : 'snack'; };
  const hidden = () => Main.targetsFor(Main.date).mode === 'none' && Main.targetsFor(Main.date).reason !== 'missing';
  let kind, editing, preset;

  function open(k = 'food', rec = null, set = {}) {
    if (k === 'food' && !set.quick) { if (!rec) return Eat.open(set); if (rec.food && rec.grams && !hidden()) return Eat.edit(rec); }
    kind = k; editing = rec; preset = set; draw();
  }
  function draw() {
    const e = editing || {}, add = { food: T('Add food'), water: T('Add water'), activity: T('Add movement'), sleep: T('Add sleep'), weight: T('Add weight') }[kind], change = { food: T('Edit food'), water: T('Edit water'), activity: T('Edit movement'), sleep: T('Edit sleep'), weight: T('Edit weight') }[kind];
    const day = Main.date === UI.today() ? '' : `, ${UI.dayName(Main.date).toLowerCase()}`;
    const quick = kind === 'food' && !editing, bar = editing || quick ? '' : tabs(kind);
    UI.sheet(editing ? change : quick ? T('Quick add') : add + day, `${bar}<form id="logform" novalidate>${FORM[kind](e)}
      <footer>${editing ? `<button type="button" class="btn quiet" data-act="logdelete">${icon('trash')}${T('Delete')}</button>` : ''}<button class="btn main">${editing ? T('Save changes') : add}</button></footer></form>`, null, quick);
    $('#logform').onsubmit = ev => { ev.preventDefault(); save(); };
    if (matchMedia('(pointer: fine)').matches) $('#logform input:not([type=radio])')?.focus();
  }

  const tabs = on => `<div class="tabs" data-slide="logtabs" role="group" aria-label="${T('What to add')}">${TABS.map(([v, l]) => `<button type="button" data-act="logtab" data-v="${v}" aria-pressed="${v === on}">${icon(v, v === on ? 'go' : '')}<span>${l}</span></button>`).join('')}</div>`;

  const FORM = {
    food(e) {
      const hide = hidden();
      return `${field(T('What did you eat?'), 'f-name', `maxlength="80" placeholder="${T('Porridge with berries')}"`, e.name)}
      <fieldset><legend>${T('Meal')}</legend>${UI.choices('f-meal', MEALS, e.meal || preset.meal || mealNow())}</fieldset>
      ${hide ? '' : `<div class="two">${field(T('Energy'), 'f-kcal', num, UI.inp(e.kcal), 'kcal', T('Leave blank to work it out from the grams below'))}${field(T('Time'), 'f-at', 'type="time"', e.at || UI.time())}</div>
      <div class="three">${field(T('Protein'), 'f-protein', num, UI.inp(e.protein), 'g')}${field(T('Carbs'), 'f-carbs', num, UI.inp(e.carbs), 'g')}${field(T('Fat'), 'f-fat', num, UI.inp(e.fat), 'g')}</div>`}
      ${hide ? field(T('Time'), 'f-at', 'type="time"', e.at || UI.time()) : ''}`;
    },
    water(e) {
      const g = Store.get('settings')?.glassMl || 250;
      return `${editing ? '' : `<div class="chips big">${[g, 330, 500, 750].filter((v, i, a) => a.indexOf(v) === i).map(v => `<button type="button" data-act="addwater" data-ml="${v}">${UI.U.volume(v)}${v === g ? ` <i>${T('glass')}</i>` : ''}</button>`).join('')}</div>`}
      <div class="two">${field(editing ? T('Amount') : T('Another amount'), 'f-ml', num, e.ml ? Math.round(U.v(e.ml)) : '', U.vol)}${field(T('Time'), 'f-at', 'type="time"', e.at || UI.time())}</div>`;
    },
    activity(e) {
      return `<fieldset><legend>${T('Type')}</legend>${UI.choices('f-type', Object.entries(MOVES), e.type || 'walk')}</fieldset>
      <div class="two">${field(T('Minutes'), 'f-min', num, e.minutes, 'min')}${field(T('Started'), 'f-at', 'type="time"', e.at || UI.time())}</div>
      <fieldset><legend>${T('How hard was it?')}</legend>${UI.choices('f-effort', [['easy', T('Easy')], ['moderate', T('Moderate')], ['hard', T('Hard')]], e.effort || 'moderate')}</fieldset>
      ${hidden() ? '' : `<p class="note">${T('Movement isn’t added back to your calories. Your activity level already counts it, so adding it again would count it twice.')}</p>`}`;
    },
    sleep(e) {
      const o = e.id ? e : Store.on('sleep', Main.date)[0] || {};
      return `<div class="two">${field(T('Fell asleep'), 'f-bed', 'type="time"', o.bed || '23:00')}${field(T('Woke up'), 'f-wake', 'type="time"', o.wake || '07:00')}</div>
      <p class="note">${T('This is the night that ended on {0} morning. Most adults do best with 7 to 9 hours.', UI.fmt(Main.date, { weekday: 'long' }))}</p>`;
    },
    weight(e) {
      const o = e.id ? e : Store.on('weight', Main.date)[0] || {};
      return `${field(T('Weight'), 'f-kg', num, o.kg ? UI.inp(U.w(o.kg)) : '', U.kg)}
      <p class="note">${T('Weight moves a kilo or two from water and food alone. Progress shows the smoothed trend, which is the number worth watching.')}</p>`;
    }
  };

  const val = id => document.getElementById(id)?.value;
  const pick = n => document.querySelector(`[name=${n}]:checked`)?.value;
  /* Returns a number, null for blank, or false after showing an error */
  function amount(id, max, what, need) {
    const v = read(val(id));
    if (v === null) return need ? invalid(id, `${T('Enter {0}.', what)}`) : null;
    if (Number.isNaN(v)) return invalid(id, T('Use numbers only, like 12.5.'));
    if (v > max || (need && v <= 0)) return invalid(id, need && v <= 0 ? T('Enter a number above zero.') : `${T('That looks too high. The most you can enter is {0}.', n0(max))}`);
    return v;
  }

  async function save() {
    const base = { ...(editing || {}), kind, date: editing?.date || Main.date }; let r;
    if (kind === 'food') {
      const name = val('f-name').trim();
      const kcal = document.getElementById('f-kcal') ? amount('f-kcal', 10000, '') : editing?.kcal ?? null; if (kcal === false) return;
      const m = {};
      for (const k of ['protein', 'carbs', 'fat']) { m[k] = document.getElementById('f-' + k) ? amount('f-' + k, 1500, '') : editing?.[k] ?? null; if (m[k] === false) return; }
      const some = m.protein !== null || m.carbs !== null || m.fat !== null;
      if (!name && kcal === null && !some) return invalid('f-name', T('Add a name or an amount.'));
      r = { ...base, name: name || T('Quick add'), meal: pick('f-meal'), at: val('f-at') || UI.time(), ...m,
        kcal: kcal ?? (some ? Math.round((m.protein || 0) * 4 + (m.carbs || 0) * 4 + (m.fat || 0) * 9) : null) };
    }
    if (kind === 'water') { const v = amount('f-ml', U.imperial ? 170 : 5000, T('how much you drank'), true); if (v === false) return; r = { ...base, ml: Math.round(U.vIn(v)), at: val('f-at') || UI.time() }; }
    if (kind === 'activity') { const v = amount('f-min', 1440, T('how many minutes'), true); if (v === false) return; r = { ...base, minutes: v, type: pick('f-type'), effort: pick('f-effort'), at: val('f-at') || UI.time() }; }
    if (kind === 'sleep') {
      if (!val('f-bed')) return invalid('f-bed', T('Enter a time.')); if (!val('f-wake')) return invalid('f-wake', T('Enter a time.'));
      if (val('f-bed') === val('f-wake')) return invalid('f-wake', T('Both times are the same.'));
      r = { ...base, id: 'sleep-' + base.date, bed: val('f-bed'), wake: val('f-wake') };
    }
    if (kind === 'weight') {
      const v = amount('f-kg', U.imperial ? 1100 : 500, T('your weight'), true); if (v === false) return;
      if (U.wIn(v) < 20) return invalid('f-kg', `${T('That looks too low. Check the unit is {0}.', U.kg)}`);
      r = { ...base, id: 'weight-' + base.date, kg: Math.round(U.wIn(v) * 100) / 100, at: UI.time() };
    }
    const was = !!editing; UI.close(); const o = await Store.put(r);
    UI.toast(was ? T('Changes saved') : T('Added'), was ? null : T('Undo'), () => Store.remove(o.id));
  }

  async function del(id) {
    const old = await Store.remove(id);
    if (old) UI.toast(T('Deleted'), T('Undo'), () => { const { deleted, ...r } = old; Store.put(r); });
  }
  async function water(ml) {
    const o = await Store.put({ kind: 'water', date: Main.date, at: UI.time(), ml });
    UI.toast(`${T('Added {0}', U.volume(ml))}`, T('Undo'), () => Store.remove(o.id));
  }

  Object.assign(Act, {
    log: b => open(b.dataset.kind || 'food', null, { meal: b.dataset.meal }),
    logtab: b => { editing = null; preset = {}; kind = b.dataset.v; kind === 'food' ? Eat.open({}) : draw(); },
    edit: b => { const r = Store.get(b.dataset.id); r && open(r.kind, r); },
    logdelete: () => { const id = editing.id; UI.close(); del(id); },
    addwater: b => { UI.close(); water(+b.dataset.ml); }
  });
  return { open, water, tabs, mealNow, del, MEALS, MOVES, hidden };
})();
