/* Recovery: the daily check-in and score, breathing, caffeine timing and short routines. */
var Recovery = (() => {
  const { $, esc, icon, n0, n1 } = UI, today = () => UI.today(), hour = t => { const [h, m] = t.split(':').map(Number); return h + m / 60; }, clock = h => { h = (h % 24 + 24) % 24; const m = Math.round(h * 60 / 5) * 5 % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const night = d => { const s = Store.on('sleep', d)[0]; return s ? Calc.sleepHours(s.bed, s.wake) : null; };
  const score = d => Insight.recovery({ nights: [0, 1, 2].map(i => night(UI.shift(d, -i))), check: Store.get('check-' + d), load: Insight.load(Store.all('workout'), d, UI.shift) });
  const BAND = { go: [T('Ready'), T('Train as planned.')], ok: [T('Steady'), T('Train, but stop each set with one more left than usual.')], easy: [T('Take it easy'), T('A lighter workout, a walk or a rest day will do more for you today.')] };
  const ring = (v, band, big) => `<svg class="rring ${band} ${big ? 'big' : ''}" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50"/><circle class="v" cx="60" cy="60" r="50" pathLength="100" stroke-dasharray="${v} 100" transform="rotate(-90 60 60)"/><text x="60" y="${big ? 71 : 73}">${v}</text></svg>`;

  /* ---------- check-in ---------- */
  const ASK = [['energy', T('Energy'), T('Drained'), T('Full of energy')], ['sore', T('Muscle soreness'), T('None'), T('Very sore')], ['stress', T('Stress'), T('Calm'), T('Very stressed')]];
  function checkSheet() {
    const c = Store.get('check-' + today()) || {};
    UI.sheet(T('How do you feel today?'), `<form id="cform">${ASK.map(([k, l, a, b]) => `<fieldset class="scale"><legend>${l}</legend><div role="group">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="c-${k}" id="c-${k}-${n}" value="${n}" ${c[k] === n ? 'checked' : ''} aria-label="${n}, ${n === 1 ? a : n === 5 ? b : ''}"><span>${n}</span></label>`).join('')}</div><p><small>${a}</small><small>${b}</small></p></fieldset>`).join('')}
      <p class="note">${T('In athletes, simple questions like these have tracked training strain better than many lab measures. Go with your first answer.')}</p><footer><button class="btn main">${T('Save')}</button></footer></form>`);
    $('#cform').onsubmit = async e => { e.preventDefault(); const r = {}; for (const [k] of ASK) { const v = $(`[name=c-${k}]:checked`)?.value; if (!v) return UI.invalid(`c-${k}-1`, T('Choose a number.')); r[k] = +v; } UI.close(); await Store.put({ id: 'check-' + today(), kind: 'checkin', date: today(), ...r }); };
  }
  function card(d) {
    if (d !== today()) return ''; const s = score(d), c = Store.get('check-' + d);
    if (!s) return `<button class="row ex tcard adv" data-act="checkin"><span class="rhint">${icon('leaf')}</span><span><b>${T('How do you feel today?')}</b><small>${T('Three taps, and Rota suggests how hard to go')}</small></span>${icon('right')}</button>`;
    return `<button class="row ex tcard adv" data-act="${c ? 'go-rec' : 'checkin'}">${ring(s.score, s.band)}<span><b>${BAND[s.band][0]}</b><small>${c ? BAND[s.band][1] : T('From your sleep. Add how you feel for a better answer.')}</small></span>${icon('right')}</button>`;
  }
  const PARTN = { sleep: T('Sleep'), feel: T('How you feel'), load: T('Recent training') };
  function view(W) {
    const d = today(), s = score(d), c = Store.get('check-' + d), hist = []; for (let i = 27; i >= 0; i--) { const x = UI.shift(d, -i), v = score(x); if (v) hist.push({ date: x, v: v.score }); }
    const plan = s && s.band === 'easy' && Train.state() && Train.isDay(d) && !Store.on('workout', d).length && !Player.session();
    return `<div class="tcols"><div><section><h2>${T('Recovery today')}</h2>${s ? `<div class="rtop">${ring(s.score, s.band, true)}<div><h3>${BAND[s.band][0]}</h3><p>${BAND[s.band][1]}</p>${plan ? `<button class="btn main" data-act="tr-easy">${T('Start a lighter workout')}</button>` : ''}</div></div>
        <dl class="rparts">${['sleep', 'feel', 'load'].map(k => `<div><dt>${PARTN[k]}</dt><dd>${s.parts[k] === undefined ? `<small>${{ sleep: T('Not logged'), feel: T('Not answered'), load: T('Too few workouts yet') }[k]}</small>` : `<i style="--v:${Math.round(s.parts[k])}%"></i><b>${Math.round(s.parts[k])}</b>`}</dd></div>`).join('')}</dl>` : `<div class="empty"><p>${T('Log last night’s sleep or answer three quick questions to see how ready you are.')}</p></div>`}
        <div class="btns">${`<button class="btn ${c ? 'quiet edge' : 'main'}" data-act="checkin">${c ? T('Change my answers') : T('Answer three questions')}</button>`}${night(d) === null ? `<button class="btn quiet edge" data-act="log" data-kind="sleep">${T('Add sleep')}</button>` : ''}</div>
        <details><summary>${T('How the score works')}</summary><p>${T('Sleep and how you feel count for 40% each, and the last two days of training for 20%. Missing parts are left out. The weights are Rota’s own judgement, not a medical measurement, so if your body says something else, trust your body.')}</p></details></section>
      ${hist.length > 2 ? `<section><h2>${T('Last four weeks')}</h2>${Body.line(hist, { w: W, min: 0, max: 100, grid: [[0, '0'], [50, '50'], [100, '100']], label: T('Recovery score over the last four weeks') })}</section>` : ''}</div>
      <div><section><h2>${T('Wind down')}</h2>${TOOLS()}</section></div></div>`;
  }
  const tool = (act, ic, t, s) => `<button class="row" data-act="${act}">${icon(ic, 'cat')}<span><b>${t}</b><small>${s}</small></span>${icon('right')}</button>`;
  const TOOLS = () => tool('breathe', 'wind', T('Breathing'), T('One to ten calm minutes')) + tool('caffeine', 'W', T('Caffeine'), last() ? T('Last coffee today by {0}', last()) : T('Find your last coffee of the day')) + ROUT.map(r => `<button class="row" data-act="routine" data-v="${r.id}">${icon('train', 'cat')}<span><b>${r.name}</b><small>${T('{0} min', mins(r))}, ${r.hint}</small></span>${icon('right')}</button>`).join('');

  /* ---------- routines ---------- */
  const ROUT = [{ id: 'morning', name: T('Morning wake-up'), hint: T('gentle, whole body'), m: [['march', 45], ['catcow', 40], ['openup', 25], ['deepsq', 40], ['armcirc', 30]] }, { id: 'desk', name: T('Desk reset'), hint: T('chest, hips and wrists'), m: [['chest', 30], ['wrists', 30], ['hipflex', 30], ['armcirc', 30]] }, { id: 'hips', name: T('Hips and ankles'), hint: T('for deeper squats'), m: [['ankle', 30], ['hipflex', 35], ['deepsq', 60], ['fold', 40]] }, { id: 'evening', name: T('Before bed'), hint: T('slow and easy'), m: [['child', 60], ['catcow', 40], ['hipflex', 35], ['fold', 45]] }];
  const mins = r => Math.round(r.m.reduce((s, [id, x]) => s + x * (Moves.get(id).side ? 2 : 1) + 6, 0) / 60);
  const routine = id => { const r = ROUT.find(x => x.id === id), sore = Train.state()?.sore || [], m = r.m.filter(([k]) => !Moves.get(k).load.some(j => sore.includes(j))); if (Player.session()) return UI.toast(T('Finish or discard the workout you’ve started first.')); UI.close(); Player.start({ name: r.name, mob: true, light: false, items: [], warm: [], cool: m.map(([k, secs]) => ({ id: k, secs })) }); };

  /* ---------- breathing ---------- */
  const WAYS = [{ id: 'even', name: T('Slow and even'), hint: T('In 5, out 5. The most studied pace, about six breaths a minute'), p: [['in', 5], ['out', 5]] }, { id: 'long', name: T('Long exhale'), hint: T('In 4, out 6. Good before sleep'), p: [['in', 4], ['out', 6]] }, { id: 'box', name: T('Box'), hint: T('In 4, hold 4, out 4, hold 4. Good before something hard'), p: [['in', 4], ['hold', 4], ['out', 4], ['rest', 4]] }];
  const WORD = { in: T('Breathe in'), hold: T('Hold'), out: T('Breathe out'), rest: T('Hold') }; let B = null;
  function breatheSheet() {
    const w = Store.local.get('breath') || ['even', 3];
    UI.sheet(T('Breathing'), `<form id="bform"><fieldset><legend>${T('Pattern')}</legend>${UI.choices('b-way', WAYS.map(x => [x.id, x.name, x.hint]), w[0])}</fieldset><fieldset><legend>${T('Minutes')}</legend>${UI.choices('b-min', ['1', '3', '5', '10'].map(x => [x, x]), String(w[1]))}</fieldset><p class="note">${T('In studies, slow breathing lowers stress a little, and blood pressure a little while you do it. Breathe normally if you feel dizzy, and never do this in water or while driving.')}</p><footer><button class="btn main">${T('Start')}</button></footer></form>`);
    $('#bform').onsubmit = e => { e.preventDefault(); const a = $('[name=b-way]:checked').value, m = +$('[name=b-min]:checked').value; Store.local.set('breath', [a, m]); UI.close(); setTimeout(() => breathe(WAYS.find(x => x.id === a), m), 200); };
  }
  function breathe(way, m) {
    let d = $('#breathe'); if (!d) { d = document.createElement('dialog'); d.id = 'breathe'; d.className = 'full'; d.addEventListener('cancel', e => { e.preventDefault(); stop(false); }); document.body.append(d); }
    d.innerHTML = `<div class="pin">${Nature.scene()}<header class="pbar"><button class="round" data-act="b-stop" aria-label="${T('Close')}">${icon('close')}</button><span class="bleft"></span></header><div class="pmain"><div class="lung"><i></i><div><b role="status" aria-live="off">${T('Get comfortable')}</b><span></span></div></div></div><footer class="pfoot"><button class="btn ghost" data-act="b-stop">${T('Finish')}</button></footer></div>`;
    d.showModal(); B = { way, m, start: Date.now() + 2500, end: Date.now() + 2500 + m * 6e4, i: -1, timer: setInterval(beat, 100) }; try { navigator.wakeLock?.request('screen').then(l => B ? B.lock = l : l.release()).catch(() => {}); } catch {}
  }
  function beat() {
    if (!B) return; const now = Date.now(), d = $('#breathe'), t = (now - B.start) / 1000; if (t < 0) return; const cyc = B.way.p.reduce((s, x) => s + x[1], 0), whole = Math.floor(t / cyc);
    if (now >= B.end && t % cyc < .3) return stop(true); let x = t % cyc, i = 0; while (x >= B.way.p[i][1]) { x -= B.way.p[i][1]; i++; } const [k, s] = B.way.p[i], id = whole * 10 + i;
    if (id !== B.i) { B.i = id; const o = d.querySelector('.lung i'); o.style.transitionDuration = s + 's'; if (k === 'in') o.className = 'full'; if (k === 'out') o.className = ''; d.querySelector('.lung b').textContent = WORD[k]; try { navigator.vibrate?.(k === 'in' ? 35 : k === 'out' ? 15 : 0); } catch {} }
    d.querySelector('.lung span').textContent = Math.max(1, Math.ceil(s - x)); const left = Math.max(0, (B.end - now) / 1000); d.querySelector('.bleft').textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
  }
  async function stop(done) {
    if (!B) return; clearInterval(B.timer); B.lock?.release?.(); const m = Math.round((Date.now() - B.start) / 6e4 * 10) / 10, w = B.way.id; B = null; $('#breathe').close();
    if (m >= .5) { await Store.put({ kind: 'breath', date: today(), at: UI.time(), minutes: m, type: w }); UI.toast(done ? T('Done. Notice how you feel now.') : T('{0} minutes logged', n1(m))); }
  }

  /* ---------- caffeine ---------- */
  const DRINKS = [[T('Coffee'), 107, 'W'], [T('Espresso'), 80, 'W'], [T('Black tea'), 47, 'W'], [T('Energy drink'), 160, 'bolt']];
  const bed = () => Store.get('settings')?.bed || usual() || '23:00';
  /* Their usual bedtime, from the last two weeks of logged sleep */
  function usual() { const l = Store.all('sleep').filter(s => s.date > UI.shift(today(), -14)).map(s => { const h = hour(s.bed); return h < 12 ? h + 24 : h; }).sort((a, b) => a - b); return l.length >= 3 ? clock(l[Math.floor(l.length / 2)]) : null; }
  const taken = d => [...Store.on('caff', d).map(c => ({ h: hour(c.at), mg: c.mg, name: c.name, id: c.id, at: c.at })), ...Store.on('food', d).filter(f => f.n?.caf > 3).map(f => ({ h: hour(f.at || '12:00'), mg: f.n.caf, name: Foods.label(f), at: f.at }))].sort((a, b) => a.h - b.h);
  const last = () => Store.get('settings')?.bed || usual() || Store.all('caff').length ? clock(hour(bed()) + (hour(bed()) < 12 ? 24 : 0) - Insight.hoursBefore(107)) : null;
  function caffeine() {
    const b = bed(), bh = hour(b) + (hour(b) < 12 ? 24 : 0), l = taken(today()), sum = l.reduce((s, c) => s + c.mg, 0), max = (Store.get('profile')?.conditions || []).includes('pregnant') ? 200 : 400, young = Calc.age(Store.get('profile') || {}) < 18, at = Insight.remaining(l, bh), cut = mg => { const h = Insight.hoursBefore(mg); return h ? clock(bh - h) : T('any time'); };
    UI.sheet(T('Caffeine'), `<div class="two">${UI.field(T('When do you want to fall asleep?'), 'cf-bed', 'type="time"', b)}</div><dl class="cuts">${[[T('Black tea'), 47], [T('Coffee'), 107], [T('Large energy drink or pre-workout'), 217]].map(([n, mg]) => `<div><dt>${n}<small>${T('about {0} mg', mg)}</small></dt><dd>${cut(mg)}</dd></div>`).join('')}</dl><p class="lead">${T('The latest time for each, so it doesn’t shorten your night on average. People differ a lot, so adjust it if you sleep fine or badly.')}</p>
      <h3>${T('Today')}</h3><div class="chips">${DRINKS.map(([n, mg], i) => `<button data-act="cf-add" data-v="${i}">+ ${n}</button>`).join('')}</div>${l.map(c => `<div class="row still"><span><b>${esc(c.name)}</b><small>${esc(c.at || '')}</small></span><em>${n0(c.mg)} mg</em>${c.id ? `<button class="round" data-act="cf-del" data-id="${esc(c.id)}" aria-label="${T('Delete {0}', esc(c.name))}">${icon('trash')}</button>` : ''}</div>`).join('')}
      ${l.length ? `<p class="per"><b>${n0(sum)} mg</b> ${T('so far today.')} ${young ? T('For under-18s, up to 3 mg per kg of body weight a day is considered safe.') : sum > max ? T('That’s over {0} mg, the daily limit most people in your situation are advised to keep to.', max) : (max === 200 ? T('Up to 200 mg a day raises no safety concerns in pregnancy or while breastfeeding.') : T('Up to 400 mg a day raises no safety concerns for most healthy adults.'))} ${T('About {0} mg may still be in your body at bedtime.', n0(at))}</p>` : ''}<p class="note">${T('Coffee and tea you log as food count here too, so add each cup only once. Cut-offs: Gardiner and others, 2023. Safe amounts: EFSA, 2015.')}</p>`);
    $('#cf-bed').onchange = async e => { if (!e.target.value) return; await Store.put({ units: 'metric', ...(Store.get('settings') || {}), id: 'settings', kind: 'settings', bed: e.target.value }); caffeine(); };
  }

  Object.assign(Act, { checkin: checkSheet, 'go-rec': () => { ProgressTab('rec'); Main.go('progress'); }, breathe: breatheSheet, 'b-stop': () => stop(false), routine: b => routine(b.dataset.v), caffeine,
    'tr-easy': () => Player.start(Train.build(Train.nextDay(), { easy: true })),
    'cf-add': async b => { const [n, mg] = DRINKS[+b.dataset.v]; await Store.put({ kind: 'caff', date: today(), at: UI.time(), mg, name: n }); caffeine(); }, 'cf-del': async b => { await Store.remove(b.dataset.id); caffeine(); } });
  return { card, view, score, TOOLS, BAND, last, taken, ROUT, night };
})();
