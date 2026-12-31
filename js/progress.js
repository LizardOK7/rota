/* Progress: overview, body, strength and recovery. */
var ProgressTab = (() => {
  const { esc, n0, n1, U, icon } = UI; let range = 30, tab = 'sum', week = 0, path = null;
  const size = () => Math.max(280, Math.min(1000, (UI.$('#chart-w') || UI.$('.page'))?.clientWidth || 340));

  function weightChart(list, W) {
    const from = UI.shift(UI.today(), -range + 1), all = Calc.trend(list), pts = all.filter(p => p.date >= from);
    if (!pts.length) return `<div class="empty"><p>${list.length ? T('No weigh-ins in this period. Try a longer one.') : T('Your trend line starts with the first weigh-in.')}</p><button class="btn main" data-act="log" data-kind="weight">${T('Add weight')}</button></div>`;
    const H = 220, L = 40, R = 14, T0 = 14, B = 26, x0 = UI.day(from), v = pts.flatMap(p => [U.w(p.kg), U.w(p.trend)]);
    let lo = Math.min(...v), hi = Math.max(...v); const pad = Math.max(.6, (hi - lo) * .15); lo -= pad; hi += pad;
    const x = d => L + 6 + (UI.day(d) - x0) / 864e5 / Math.max(1, range - 1) * (W - L - R - 6), y = k => T0 + (hi - k) / (hi - lo) * (H - T0 - B);
    const step = [.5, 1, 2, 5, 10, 20, 50].find(s => (hi - lo) / s <= 5) || 100, grid = [];
    for (let g = Math.ceil(lo / step) * step; g <= hi; g += step) grid.push(g);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(U.w(p.trend)).toFixed(1)}`).join('');
    const marks = [0, .5, 1].map(f => UI.shift(from, Math.round(f * (range - 1))));
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('Weight trend, from {0} to {1}', U.weight(pts[0].trend), U.weight(pts.at(-1).trend))}">
      ${grid.map(g => `<path class="grid" d="M${L} ${y(g)}H${W - R}"/><text x="${L - 8}" y="${y(g) + 4}" text-anchor="end">${n1(g)}</text>`).join('')}
      ${marks.map((d, i) => `<text x="${x(d)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][i]}">${UI.fmt(d, { day: 'numeric', month: 'short' })}</text>`).join('')}
      ${pts.map(p => `<circle class="raw" cx="${x(p.date).toFixed(1)}" cy="${y(U.w(p.kg)).toFixed(1)}" r="3"><title>${UI.fmt(p.date, { day: 'numeric', month: 'short' })}: ${U.weight(p.kg)}</title></circle>`).join('')}
      <path class="trend" d="${line}"/><circle class="end" cx="${x(pts.at(-1).date)}" cy="${y(U.w(pts.at(-1).trend))}" r="5"/></svg>
      <p class="key"><span class="k-trend">${T('Smoothed trend')}</span><span class="k-raw">${T('Each weigh-in')}</span></p>`;
  }

  /* One bar a day, or one a week for longer ranges */
  function bars(get, unit, W, goalOf, cls) {
    const wk = range > 31, n = wk ? Math.ceil(range / 7) : range, data = [];
    for (let i = n - 1; i >= 0; i--) {
      const days = wk ? Array.from({ length: 7 }, (_, j) => UI.shift(UI.today(), -i * 7 - j)) : [UI.shift(UI.today(), -i)];
      const vals = days.map(get).filter(v => v != null);
      data.push({ d: days.at(-1), v: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null });
    }
    const have = data.filter(d => d.v != null); if (!have.length) return null;
    const goal = goalOf, H = 150, B = 22, T0 = 10, L = 40, max = Math.max(goal || 0, ...have.map(d => d.v)) * 1.08, bw = (W - L) / data.length, y = v => T0 + (1 - v / max) * (H - T0 - B);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('Average {0} {1}{2}', n0(have.reduce((s, d) => s + d.v, 0) / have.length), T(unit), wk ? ', shown by week' : '')}">
      ${data.map((d, i) => d.v == null ? `<rect class="gap" x="${L + i * bw + bw * .15}" y="${H - B - 2}" width="${bw * .7}" height="2"/>` : `<rect class="${cls}" x="${(L + i * bw + bw * .15).toFixed(1)}" y="${y(d.v).toFixed(1)}" width="${(bw * .7).toFixed(1)}" height="${Math.max(2, H - B - y(d.v)).toFixed(1)}" rx="${Math.min(3, bw * .2)}"><title>${wk ? T('Week from ') : ''}${UI.fmt(d.d, { day: 'numeric', month: 'short' })}: ${unit === 'hours' ? n1(d.v) : n0(d.v)} ${T(unit)}</title></rect>`).join('')}
      ${goal ? `<path class="goal" d="M${L} ${y(goal)}H${W}"/><text x="${L - 6}" y="${y(goal) + 4}" text-anchor="end">${unit === 'hours' ? n1(goal) : n0(goal)}</text>` : ''}
      <text x="${L}" y="${H - 4}">${UI.fmt(data[0].d, { day: 'numeric', month: 'short' })}</text><text x="${W}" y="${H - 4}" text-anchor="end">${wk ? T('This week') : T('Today')}</text></svg>`;
  }

  /* ---------- weekly review ---------- */
  const uniq = l => new Set(l.map(x => x.date)).size, sumOf = (l, k) => l.reduce((s, x) => s + (x[k] || 0), 0);
  function weekData(mon) {
    const end = UI.shift(mon, 6), inW = x => x.date >= mon && x.date <= end && x.date <= UI.today(), g = k => Store.all(k).filter(inW), food = g('food'), t = Main.targetsFor(end < UI.today() ? end : UI.today()), byDay = {};
    food.forEach(f => { const o = byDay[f.date] = byDay[f.date] || { kcal: 0, protein: 0 }; o.kcal += f.kcal || 0; o.protein += f.protein || 0; });
    const D = Object.values(byDay).filter(o => o.kcal > 600), nights = g('sleep').map(s => Calc.sleepHours(s.bed, s.wake)), work = g('workout'), tr = Calc.trend(Store.all('weight')), at = d => tr.filter(p => p.date <= d).pop(), a = at(UI.shift(mon, -1)), b = at(end), drinks = {}; g('water').forEach(w => drinks[w.date] = (drinks[w.date] || 0) + w.ml);
    return { end, t, logged: Object.keys(byDay).length, kcal: Insight.mean(D.map(o => o.kcal)), protein: Insight.mean(D.map(o => o.protein)), protDays: D.filter(o => t.mode === 'full' && o.protein >= t.protein * .9).length, sleep: Insight.mean(nights), nights: nights.length, work: work.length, sets: work.reduce((s, w) => s + w.sets.length, 0), mins: sumOf(g('activity'), 'minutes'), active: uniq(g('activity')), water: Object.values(drinks).filter(v => v >= t.waterMl * .95).length, dKg: a && b && b.date >= mon ? b.trend - a.trend : null, any: food.length + nights.length + work.length + g('activity').length > 0 };
  }
  function review(hide) {
    const mon = UI.shift(Train.monday(UI.today()), week * 7), w = weekData(mon), p = weekData(UI.shift(mon, -7)), full = w.t.mode === 'full', plan = Train.state()?.days, days = week ? 7 : Math.max(1, (UI.day(UI.today()).getDay() + 6) % 7 + 1), older = Store.all('food').concat(Store.all('workout'), Store.all('sleep'), Store.all('activity')).some(x => x.date < mon);
    const vs = (a, b, f, eps) => !week || a == null || b == null || Math.abs(a - b) < eps ? '' : ` <i class="${a > b ? 'more' : 'less'}">${T(a > b ? '{0} more than the week before' : '{0} less than the week before', f(Math.abs(a - b)))}</i>`;
    const rows = [w.sleep !== null && [T('Sleep'), `${n1(w.sleep)} h`, vs(w.sleep, p.sleep, x => `${n0(x * 60)} min`, .1)], full && w.kcal && [T('Energy'), `${n0(w.kcal)} kcal`, ` <i>${T('target {0}', n0(w.t.kcal))}</i>`], full && w.protein && [T('Protein'), `${n0(w.protein)} g`, ` <i>${T('{0} of {1} logged days on target', w.protDays, w.logged)}</i>`], (w.work || plan) && [T('Workouts'), plan ? T('{0} of {1}', w.work, plan) : w.work, vs(w.sets, p.sets, x => T('{0} sets', x), 1)], w.mins > 0 && [T('Movement'), `${n0(w.mins)} min`, vs(w.mins, p.mins, x => `${n0(x)} min`, 5)], !hide && w.dKg !== null && [T('Weight trend'), `${w.dKg > 0 ? '+' : w.dKg < 0 ? '−' : ''}${n1(Math.abs(Math.round(U.w(w.dKg) * 10) / 10))} ${U.kg}`, '']].filter(Boolean);
    /* One thing that went well and one to try, chosen by plain rules */
    const good = [plan && w.work >= plan && T('You did every workout you planned.'), w.nights >= 4 && w.sleep >= 7.2 && T('You slept {0} hours a night on average. That helps everything else.', n1(w.sleep)), full && w.logged >= 4 && w.protDays >= w.logged * .7 && T('Protein was on target most days.'), full && w.logged >= 5 && w.kcal && Math.abs(w.kcal / w.t.kcal - 1) < .07 && T('Your energy landed right around your target.'), w.sets > p.sets && p.sets > 0 && T('You trained more than the week before.'), w.logged >= days - 1 && days > 2 && T('You logged food nearly every day.'), w.active >= 4 && T('You moved on {0} different days.', w.active), w.any && T('You kept track, which is how change starts.')].find(Boolean);
    const next = [w.nights >= 3 && w.sleep < 6.7 && T('Try going to bed 20 minutes earlier three nights this week.'), full && w.logged >= 3 && w.protDays < w.logged * .5 && T('Add a protein source to breakfast. It’s an easy place to start.'), plan && week && w.work < plan - 1 && T('Two workouts beat zero. Pick the two easiest days and protect those.'), w.nights < 3 && T('Log your sleep for a few nights, so recovery has something to go on.'), full && w.logged < 4 && T('Log one meal a day, even roughly. It’s enough to see a pattern.'), w.water < 3 && T('Keep a glass of water where you sit the most.'), T('Keep doing exactly this.')].find(Boolean);
    return `<section class="review"><header class="head"><h2>${week === 0 ? T('This week so far') : week === -1 ? T('Last week') : `${UI.fmt(mon, { day: 'numeric', month: 'short' })} – ${UI.fmt(w.end, { day: 'numeric', month: 'short' })}`}</h2><button class="round" data-act="rev-wk" data-v="-1" ${older ? '' : 'disabled'} aria-label="${T('Previous week')}">${icon('left')}</button><button class="round" data-act="rev-wk" data-v="1" ${week < 0 ? '' : 'disabled'} aria-label="${T('Next week')}">${icon('right')}</button></header>
      ${w.any ? `<dl class="wk">${rows.map(([a, b, c]) => `<div><dt>${a}</dt><dd><b>${b}</b>${c}</dd></div>`).join('')}</dl><div class="wsay"><p>${icon('leaf')}<span>${good}</span></p><p>${icon('right')}<span>${next}</span></p></div>` : `<p class="lead">${T('Nothing is logged in this week.')}</p>`}</section>`;
  }

  /* ---------- strength ---------- */
  const M_NAME = { ch: T('Chest'), sh: T('Shoulders'), tr: T('Triceps'), la: T('Back muscles'), bi: T('Biceps'), co: T('Core'), gl: T('Glutes'), qu: T('Front of thighs'), ha: T('Back of thighs'), ca: T('Calves'), fo: T('Forearms'), hi: T('Hip flexors') };
  /* Front and back figures. Each shape belongs to one muscle group and is filled by weekly sets. */
  function bodyMap(m) {
    const L = v => v >= 8 ? 3 : v >= 4 ? 2 : v > 0 ? 1 : 0, two = (k, f) => [1, -1].map(s => `<g class="mu l${L(m[k] || 0)}" transform="translate(50 0) scale(${s} 1)">${f}</g>`).join(''), el = (x, y, a, b, r = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" transform="rotate(${r} ${x} ${y})"/>`, one = (k, d) => `<path class="mu l${L(m[k] || 0)}" d="${d}"/>`;
    const base = '<g class="skin"><circle cx="50" cy="15" r="10.5"/><path d="M50 24v14M30 45L20 74 14 100M70 45L80 74 86 100M41 96L39 140 38 184M59 96L61 140 62 184"/><path class="trunkb" d="M31 40Q50 34 69 40L65 74 66 100H34L35 74z"/></g>';
    return `<div class="bmap"><figure><svg viewBox="0 0 100 196" aria-hidden="true">${base}${two('sh', el(20, 44, 7, 6.500, 20))}${two('ch', '<path d="M1.500 43h10q6 1 5 8-1 8-9 8-6 0-6-6z"/>')}${two('bi', el(25.500, 60, 4.500, 10, -18))}${two('fo', el(33, 86, 4, 12, -13))}${one('co', 'M42 63h16q3 0 2.500 5l-2 24q-1 5-8.500 5t-8.500-5l-2-24q-.5-5 2.500-5z')}${two('hi', el(12, 98, 3.500, 5, -28))}${two('qu', el(10.500, 121, 7, 20, -2))}</svg><figcaption>${T('From the front')}</figcaption></figure><figure><svg viewBox="0 0 100 196" aria-hidden="true">${base}${two('sh', el(20, 44, 7, 6.500, 20))}${two('la', '<path d="M1.500 42h12q5 3 3 14-3 18-15 24z"/>')}${two('tr', el(25.500, 60, 4.500, 10.500, -18))}${two('fo', el(33, 86, 4, 12, -13))}${two('gl', el(8.500, 99, 7.500, 8.500))}${two('ha', el(10.500, 127, 6.500, 17, -2))}${two('ca', el(12, 163, 5.500, 14, 1))}</svg><figcaption>${T('From behind')}</figcaption></figure></div>`;
  }
  function strength(W) {
    const logs = Train.logs(); if (!logs.length) return `<div class="empty"><p>${T('Finish a workout in Rota and your strength and muscle balance show up here.')}</p><button class="btn main" data-act="go" data-v="train">${T('Go to training')}</button></div>`;
    const paths = Moves.paths.filter(p => p.id !== 'mob' && logs.some(w => w.sets.some(s => Moves.get(s.m)?.path === p.id))); if (!paths.some(p => p.id === path)) path = paths.map(p => [p.id, logs.filter(w => w.sets.some(s => Moves.get(s.m)?.path === p.id)).length * (Train.SKILLS.includes(p.id) ? .5 : 1)]).sort((a, b) => b[1] - a[1])[0]?.[0]; if (!path) return '';
    const P = Moves.path(path), c = Insight.climb(logs, path, Moves.get), top = Math.max(...c.map(x => x.v)), lo = Math.max(0, Math.floor(Math.min(...c.map(x => x.v)))), hi = Math.min(P.list.length, Math.floor(top) + 1), a = c[0], z = c[c.length - 1], from = UI.shift(UI.today(), -27), first = logs[0].date, wks = Math.max(1, Math.min(4, (UI.day(UI.today()) - UI.day(first)) / 6048e5)), m = Insight.muscles(logs.filter(w => w.date >= from), Moves.get); for (const k in m) m[k] = m[k] / wks;
    const push = (m.ch || 0) + (m.sh || 0) + (m.tr || 0), pull = (m.la || 0) + (m.bi || 0), order = Object.keys(M_NAME).filter(k => k !== 'hi').map(k => [k, m[k] || 0]).sort((x, y) => y[1] - x[1]), low = order.filter(x => x[1] < 2).map(x => M_NAME[x[0]].toLowerCase()), max = Math.max(10, ...order.map(x => x[1]));
    return `<div class="tcols"><div><section><h2>${T('Strength over time')}</h2><div class="chips mchips">${paths.map(p => `<button data-act="st-path" data-v="${p.id}" aria-pressed="${p.id === path}">${esc(p.name)}</button>`).join('')}</div>
      <p class="figure"><strong>${esc(z.m.name)}</strong><span>${T('Step {0} of {1}, best set {2}', z.m.level + 1, P.list.length, TrainUI.amount(z.m, z.got))}${a.m !== z.m ? `. ${T('Started at {0}', a.m.name.toLowerCase())}` : ''}</span></p>
      ${Body.line(c.map(x => ({ date: x.date, v: x.v, t: `${x.m.name}, ${TrainUI.amount(x.m, x.got)}` })), { w: W, h: 200, l: 22, min: lo, max: hi, grid: Array.from({ length: hi - lo + 1 }, (_, i) => [lo + i, lo + i < P.list.length ? String(lo + i + 1) : '']), label: T('Your steps in {0} over time', P.name.toLowerCase()) })}<p class="note">${T('Each line is a step on the path. Between two lines you’re adding reps or seconds.')}</p>
      <button class="btn quiet edge" data-act="path" data-v="${path}">${T('See the whole path')}</button></section></div>
      <div><section><h2>${T('Muscle balance')}</h2><p class="lead">${T('Sets a week for each muscle, over the last four weeks. Helping muscles count as half a set.')}</p>${bodyMap(m)}<p class="tkey mkey"><span class="l1">${T('Under 4')}</span><span class="l2">4–7</span><span class="l3">${T('8 or more')}</span></p>
      <ul class="mbars">${order.map(([k, v]) => `<li><span>${M_NAME[k]}</span><i style="--v:${v / max * 100}%"></i><b>${n1(Math.round(v * 2) / 2)}</b></li>`).join('')}</ul>
      <p class="per">${low.length ? T('Getting little work: {0}.', low.join(', ')) : T('Every muscle group is getting some work.')} ${pull && push / pull > 2.2 ? T('You push far more than you pull. A row or pull-up more each week would even it out.') : ''}</p><p class="note">${T('Strength gains rise with weekly sets. Around 10 for each muscle is a common aim, and beginners do well on about half.')}</p></section></div></div>`;
  }

  const overview = () => {
    const t = Main.targetsFor(UI.today()), hide = t.mode === 'none' && t.reason !== 'missing', W = size(), wt = Store.all('weight'), from = UI.shift(UI.today(), -range + 1);
    const byDay = {}; Store.all('food').forEach(f => { if (f.kcal != null) byDay[f.date] = (byDay[f.date] || 0) + f.kcal; });
    const sl = {}; Store.all('sleep').forEach(s => sl[s.date] = Calc.sleepHours(s.bed, s.wake));
    const tr = Calc.trend(wt), inR = tr.filter(p => p.date >= from), days = Object.keys(byDay).filter(d => d >= from && d <= UI.today());
    const acts = Store.all('activity').filter(a => a.date >= from), nights = Object.keys(sl).filter(d => d >= from);
    const avg = days.length ? days.reduce((s, d) => s + byDay[d], 0) / days.length : null, sAvg = nights.length ? nights.reduce((s, d) => s + sl[d], 0) / nights.length : null;
    const diff = inR.length > 1 ? U.w(inR.at(-1).trend - inR[0].trend) : null;
    const eBars = bars(d => byDay[d] ?? null, 'kcal', W, t.kcal, 'b-e'), sBars = bars(d => sl[d] ?? null, 'hours', W, null, 'b-s');
    const mins = {}; acts.forEach(a => mins[a.date] = (mins[a.date] || 0) + a.minutes);
    const mBars = bars(d => mins[d] ?? null, 'min', W, null, 'b-m');
    const none = (txt, k, l) => `<div class="empty"><p>${txt}</p><button class="btn quiet edge" data-act="log" data-kind="${k}">${l}</button></div>`;
    return `${review(hide)}<div class="rangebar"><div class="seg-ctl" role="group" aria-label="${T('Period')}">${[[30, T('30 days')], [90, T('3 months')], [365, T('Year')]].map(([v, l]) => `<button data-act="range" data-v="${v}" aria-pressed="${v === range}">${l}</button>`).join('')}</div></div>
      ${hide ? '' : `<section><h2>${T('Weight')}</h2>
        ${tr.length ? `<p class="figure"><strong>${n1(U.w(tr.at(-1).trend))}</strong> ${T('{0} trend', U.kg)}${diff !== null ? `<span>${T('{0} in this period', Math.abs(diff) < .05 ? T('No change') : `${diff > 0 ? T('Up') : T('Down')} ${n1(Math.abs(diff))} ${U.kg}`)}</span>` : ''}</p>` : ''}
        <div id="chart-w">${weightChart(wt, W)}</div></section>
      <section><h2>${T('Energy')}</h2>${avg ? `<p class="figure"><strong>${n0(avg)}</strong> ${T('kcal on an average logged day')}<span>${T('{0} of {1} days logged', days.length, range)}</span></p>` : ''}${eBars || none(T('Log a meal to start this chart.'), 'food', T('Add food'))}</section>`}
      <div class="pair"><section><h2>${T('Sleep')}</h2>${sAvg ? `<p class="figure"><strong>${n1(sAvg)}</strong> ${T('hours a night')}<span>${T('{0} {1} logged', nights.length, T(nights.length === 1 ? 'night' : 'nights'))}</span></p>` : ''}${sBars ? sBars : none(T('Log a night to start this chart.'), 'sleep', T('Add sleep'))}</section>
      <section><h2>${T('Movement')}</h2>${acts.length ? `<p class="figure"><strong>${n0(acts.reduce((s, a) => s + a.minutes, 0))}</strong> ${T('minutes')}<span>${new Set(acts.map(a => a.date)).size} ${T('active days')}</span></p>` : ''}${mBars || none(T('Log a walk or workout to start this chart.'), 'activity', T('Add movement'))}</section></div>`;
  };
  const TABS = [['sum', 'progress', T('Overview')], ['body', 'weight', T('Body')], ['strength', 'activity', T('Strength')], ['rec', 'leaf', T('Recovery')]];
  Views.progress = () => { const W = innerWidth >= 900 ? 460 : Math.min(560, innerWidth - 36);
    return `<div class="page progress"><header class="page-top"><h1>${T('Progress')}</h1></header><div class="ftabs" data-slide="ptabs" role="group" aria-label="${T('Progress section')}">${TABS.map(([v, i, l]) => `<button class="${['strength', 'rec'].includes(v) ? 'adv' : ''}" data-act="p-tab" data-v="${v}" aria-pressed="${v === tab}">${icon(i, v === tab ? 'go' : '')}<span>${l}</span></button>`).join('')}</div>${{ sum: overview, body: () => Body.view(W), strength: () => strength(W), rec: () => Recovery.view(W) }[tab]()}</div>`; };
  Views.progress.after = root => { if (tab === 'body') Body.after(); const c = root.querySelector('.mchips [aria-pressed=true]'); if (c) c.parentNode.scrollLeft = c.offsetLeft - c.parentNode.offsetLeft - 60; };
  Act['p-tab'] = b => { tab = b.dataset.v; Main.draw(); }; Act['rev-wk'] = b => { week = Math.min(0, week + +b.dataset.v); Main.draw(); }; Act['st-path'] = b => { path = b.dataset.v; Main.draw(); };
  Act.range = b => { range = +b.dataset.v; Main.draw(); };
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => Main.view === 'progress' && Main.draw(), 150); });
  return v => { tab = v; };
})();
