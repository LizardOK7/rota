/* Targets: a live calculator that shows how each number is reached. */
var Targets = (() => {
  const { esc, n0, n1, U, field, num, choices } = UI;
  let draft = null;
  const saved = () => Store.get('profile') || {};
  const cur = () => ({ ...saved(), ...(draft || {}) });
  const dirty = () => draft && Object.keys(draft).some(k => (draft[k] ?? null) !== (saved()[k] ?? null));

  const PACES = {
    lose: [['gentle', T('Gentle'), T('0.25% a week')], ['steady', T('Steady'), T('0.5% a week')], ['faster', T('Faster'), T('0.75% a week')]],
    build: [['gentle', T('Lean'), T('0.1% a week')], ['steady', T('Steady'), T('0.2% a week')], ['faster', T('Faster'), T('0.3% a week')]]
  };
  const WHY = {
    minor: T('Calorie formulas like these are made for adults. Bodies under 18 need energy to grow, so Rota tracks meals, water, sleep and movement without setting a calorie number. A school nurse or doctor can help with questions about food or weight.'),
    eating: T('Calories and body numbers are switched off because of what you told us about your history with food. Meals, water, sleep, movement and habits all still work. If you’re working with a care team, their plan comes first.'),
    choice: T('You’ve hidden calorie and body numbers. You can turn them back on under More.'),
    missing: T('Add your age, height and weight under More, and your targets will appear here.')
  };

  function burnBox(p, t) {
    const by = {}; Store.all('food').forEach(f => { if (f.kcal != null) by[f.date] = (by[f.date] || 0) + f.kcal; });
    const m = Calc.measured(Store.all('weight'), by, UI.today(), UI.shift);
    if (t.measured) return `<div class="burn"><h3>${T('Using your measured burn')}</h3><p>${T('You set this on {0}. The formula alone would say {1} kcal.{2}', UI.fmt(p.burnOn, { day: 'numeric', month: 'long' }), n0(t.formulaTdee), m.ready && Math.abs(m.burn - p.burn) >= 80 ? ` ${T('Your last 28 days now point to {0} kcal.', n0(m.burn))}` : '')}</p>${m.ready && Math.abs(m.burn - p.burn) >= 80 && Math.abs(m.burn / t.formulaTdee - 1) < .35 ? `<button class="btn main" data-act="burn" data-v="${m.burn}">${T('Update to {0}', n0(m.burn))}</button>` : ''}<button class="btn quiet" data-act="burn" data-v="0">${T('Go back to the formula')}</button></div>`;
    if (!m.ready) return `<div class="burn"><h3>${T('Your real burn, from your own data')}</h3><p>${T('After about four weeks of logging, Rota can work out what you truly burn instead of relying on a formula. So far: {0} of {1} full days of food and {2} of {3} weigh-ins, over at least two weeks.', m.days, m.needDays, m.weighIns, m.needWeighIns)}</p><div class="bar"><div style="width:${Math.min(100, (Math.min(1, m.days / m.needDays) + Math.min(1, m.weighIns / m.needWeighIns)) * 50)}%"></div></div></div>`;
    const off = Math.abs(m.burn / t.tdee - 1);
    return `<div class="burn"><h3>${T('Your data says {0} kcal a day', n0(m.burn))}</h3><p>${T('Over the last 28 days you ate about {0} kcal a day and your weight {1}. The formula says {2}.', n0(m.eaten), Math.abs(m.weekly) < .03 ? T('held steady') : `${T('{0} by {1} {2} a week', T(m.weekly < 0 ? 'fell' : 'rose'), Math.abs(U.w(m.weekly)).toLocaleString(LOC, { maximumFractionDigits: 2 }), U.kg)}`, n0(t.tdee))}</p>${off >= .35 ? `<p>${T('That’s too far apart to trust. The usual reason is food that didn’t get logged.')}</p>` : `<button class="btn main" data-act="burn" data-v="${m.burn}">${T('Use my measured burn')}</button>`}</div>`;
  }
  function results(p) {
    const t = Calc.targets(p);
    if (t.mode === 'none') return `<div class="why"><p>${WHY[t.reason]}</p>${t.reason === 'missing' ? `<button class="btn main" data-act="go" data-v="you">${T('Open your profile')}</button>` : ''}</div>`;
    const max = Math.max(t.tdee, t.kcal), w = v => (v / max * 100).toFixed(1), k = [['p', t.protein * 4], ['c', t.carbs * 4], ['f', t.fat * 9]], all = k.reduce((s, x) => s + x[1], 0);
    const who = p.sex === 'male' || p.sex === 'female' ? '' : T(' It uses the midpoint between the male and female formulas.');
    const speed = Math.abs(t.weeklyKg) < .02 ? T('Your weight should stay about the same.') : `${T('At this rate your weight should {0} by about {1} {2} a week.', T(t.weeklyKg < 0 ? 'fall' : 'rise'), Math.abs(U.w(t.weeklyKg)).toLocaleString(LOC, { maximumFractionDigits: 2 }), U.kg)}`;
    return `<div class="answer"><strong>${n0(t.kcal)}</strong><span>${T('kcal a day')}</span></div>
      <ol class="steps">
      <li><div class="sb rest" style="width:${w(t.bmr)}%"></div><h3>${T('At rest')} <b>${n0(t.bmr)}</b></h3><p>${T('What your body uses if you stay in bed all day, from the {0} formula.{1}', t.formula, t.formula === 'Katch-McArdle' ? ' It’s used because you gave a body fat estimate.' : who)}</p></li>
      <li><div class="sb rest" style="width:${w(t.bmr)}%"></div><div class="sb move" style="left:${w(t.bmr)}%;width:${w(t.tdee - t.bmr)}%"></div><h3>${T('With daily life')} <b>${n0(t.tdee)}</b></h3><p>${t.measured ? T('Measured from your own food and weight logs, which beats any formula.') : `${T('Rest multiplied by {0} for “{1}”. Formulas can miss by 10% or more either way, so let your weight trend have the final word.', t.factor.toLocaleString(LOC, { maximumFractionDigits: 3 }), Calc.ACTIVITY[p.activity]?.name || T('Lightly active'))}`}</p></li>
      <li><div class="sb goal" style="width:${w(t.kcal)}%"></div><h3>${T('Your goal')} <b>${t.delta > 9 ? '+' : ''}${Math.abs(t.delta) < 10 ? 0 : n0(t.delta).replace('-', '−')}</b></h3><p>${speed}</p></li></ol>
      ${t.notes.map(n => `<p class="care">${esc(n)}</p>`).join('')}
      <h2>${T('Where it comes from')}</h2><div class="split" aria-hidden="true">${k.map(([c, v]) => `<i class="${c}" style="flex:${v}"></i>`).join('')}</div>
      <dl class="macro-why">
      <div class="p"><dt>${T('Protein')} <b>${n0(t.protein)} g</b><span>${n0(k[0][1] / all * 100)}%</span></dt><dd>${T('{0} It helps keep and build muscle.', t.adjusted ? `${T('{0} g per kg, using an adjusted weight of {1} so it doesn’t rise with body fat.', n1(t.perKg), U.weight(t.refKg))}` : `${T('{0} g per kg of body weight.', n1(t.perKg))}`)}</dd></div>
      <div class="c"><dt>${T('Carbs')} <b>${n0(t.carbs)} g</b><span>${n0(k[1][1] / all * 100)}%</span></dt><dd>${T('Whatever is left after protein and fat. This is your main fuel for training.')}</dd></div>
      <div class="f"><dt>${T('Fat')} <b>${n0(t.fat)} g</b><span>${n0(k[2][1] / all * 100)}%</span></dt><dd>${T('About 30% of your energy, and never below 0.6 g per kg, because your body needs it for hormones and vitamins.')}</dd></div></dl>
      <ul class="plain"><li><b>${T('{0} g fibre', n0(t.fibre))}</b> ${T('14 g for every 1,000 kcal')}</li><li><b>${T('{0} of drinks', U.volume(t.waterMl))}</b> ${p.waterGoalMl ? T('Your own goal') : T('About 80% of the total water EFSA advises, since food provides the rest')}</li></ul>
      ${burnBox(p, t)}<details><summary>${T('Sources and limits')}</summary><p>${T('Resting energy: Mifflin et al., 1990, and Katch-McArdle. Protein range: Morton et al., 2018, and the ISSN position stand, 2017. Fibre: US Dietary Reference Intakes. Water: EFSA, 2010. Weight change uses the common estimate of 7,700 kcal per kg, which overstates long-term change.')}</p><p>${T('These are estimates for healthy adults, not medical advice.')}</p></details>`;
  }

  Views.targets = () => {
    const p = cur(), t = Calc.targets(p), show = t.mode === 'full';
    return `<div class="page targets"><button class="btn quiet crumb" data-act="go" data-v="you">${UI.icon('left')}${T('More')}</button><header class="page-top"><h1>${T('Targets')}</h1><p>${show ? T('Change anything here to see what happens. Nothing is saved until you say so.') : T('How your daily numbers are set.')}</p></header>
      <div class="calc">${show ? `<form id="calc" novalidate>
        <fieldset><legend>${T('Goal')}</legend>${choices('goal', Object.entries(Calc.GOALS).map(([k, v]) => [k, v.name]), p.goal)}</fieldset>
        <fieldset id="pacebox" ${PACES[p.goal] ? '' : 'hidden'}><legend>${T('Pace, as a share of body weight')}</legend><div id="paces">${PACES[p.goal] ? choices('pace', PACES[p.goal], p.pace || 'steady') : ''}</div></fieldset>
        <fieldset><legend>${T('Activity')}</legend>${choices('activity', Object.entries(Calc.ACTIVITY).map(([k, v]) => [k, v.name, v.hint]), p.activity)}</fieldset>
        <div class="two">${field(T('Weight'), 't-weight', num, p.weightKg ? UI.inp(U.w(p.weightKg)) : '', U.kg)}${field(T('Body fat, if you know it'), 't-fat', num, UI.inp(p.bodyFat), '%')}</div></form>` : ''}
      <div id="result" aria-live="off">${results(p)}</div></div>
      <div class="savebar ${dirty() ? 'on' : ''}" id="savebar" ${dirty() ? '' : 'inert'}><button class="btn quiet" data-act="tcancel">${T('Undo changes')}</button><button class="btn main" data-act="tsave">${T('Use these targets')}</button></div></div>`;
  };
  Views.targets.after = root => {
    const f = UI.$('#calc', root); if (!f) return;
    f.onsubmit = e => e.preventDefault();
    f.oninput = e => {
      draft = draft || {}; const { name, value } = e.target;
      if (name === 'goal') { draft.goal = value; const o = PACES[value]; UI.$('#pacebox').hidden = !o; UI.$('#paces').innerHTML = o ? choices('pace', o, cur().pace || 'steady') : ''; }
      else if (name === 'pace' || name === 'activity') draft[name] = value;
      else {
        const v = UI.read(value), kg = name === 't-weight' ? U.wIn(v) : 0;
        const bad = Number.isNaN(v) || (name === 't-weight' ? !(kg >= 25 && kg <= 400) : v !== null && (v < 4 || v > 65));
        e.target.setAttribute('aria-invalid', bad); if (bad) return;
        if (name === 't-weight') draft.weightKg = kg; else draft.bodyFat = v;
      }
      UI.$('#result').innerHTML = results(cur());
      const b = UI.$('#savebar'); b.classList.toggle('on', !!dirty()); b.inert = !dirty();
    };
  };
  Object.assign(Act, {
    burn: b => { draft = null; const v = +b.dataset.v; Main.saveProfile({ ...saved(), burn: v || null, burnOn: v ? UI.today() : null }); },
    tcancel: () => { draft = null; Main.draw(); },
    tsave: async () => { const d = draft; draft = null; await Main.saveProfile({ ...saved(), ...d }); }
  });
  return { preset: d => { draft = d; Main.draw(); }, clear: () => draft = null, WHY, PACES };
})();
