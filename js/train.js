/* Training rules: which exercise, how many sets and reps, when to move on, and when to go lighter. No screens here. */
var Train = (() => {
  const get = Moves.get, path = Moves.path, prof = () => Store.get('profile') || {}, state = () => Store.get('train'), today = () => UI.today();
  const logs = () => Store.all('workout').sort((a, b) => (a.date + (a.at || '')) < (b.date + (b.at || '')) ? -1 : 1);
  const monday = d => UI.shift(d, -((UI.day(d).getDay() + 6) % 7)), gapDays = (a, b) => Math.round((UI.day(b) - UI.day(a)) / 864e5);

  /* ---------- what this person can do ---------- */
  const gear = () => { const e = new Set(prof().equipment || []); if (e.has('rings')) ['bar', 'dip', 'low'].forEach(x => e.add(x)); return e; };
  const allowed = (m, g = gear(), s = state()) => (!m.equip || g.has(m.equip)) && !m.load.some(j => (s?.sore || []).includes(j));
  /* Every set of one exercise, newest workout last */
  const history = id => logs().map(w => ({ w, date: w.date, light: w.light, sets: (w.sets || []).filter(x => x.m === id) })).filter(h => h.sets.length);
  function best(id) { let b = state()?.best?.[id] || 0; Store.all('workout').forEach(w => (w.sets || []).forEach(x => { if (x.m === id && x.v > b) b = x.v; })); return b; }
  const levelOf = p => Math.min(state()?.levels?.[p] || 0, path(p).list.length - 1);
  /* Someone who is already past an exercise has met anything that asks for it */
  const met = (id, n) => levelOf(get(id).path) > get(id).level || best(id) >= n;
  const missing = m => Object.entries(m.needs).filter(([id, n]) => !met(id, n)).map(([id, n]) => ({ m: get(id), n }));
  const open = m => !missing(m).length;
  /* The hardest exercise at or below the current level that suits their equipment and joints */
  const current = (p, below = 99, s = state()) => { const g = gear(), l = path(p).list; for (let i = Math.min(levelOf(p), below); i >= 0; i--) if (allowed(l[i], g, s) && (state()?.levels?.[p] !== undefined || open(l[i]))) return l[i]; return null; };
  const next = m => { const g = gear(); return path(m.path).list.slice(m.level + 1).find(x => allowed(x, g)) || null; };
  const easier = m => { const g = gear(); return path(m.path).list.slice(0, m.level).reverse().find(x => allowed(x, g)) || null; };

  /* ---------- progress ---------- */
  const avg = a => a.reduce((s, x) => s + x, 0) / (a.length || 1), round = v => Math.max(1, Math.round(v));
  const stepUp = m => m.type === 'h' ? m.hi >= 30 ? 5 : m.hi >= 15 ? 2 : 1 : 1;
  const effort = sets => { const l = sets.map(x => x.left).filter(Number.isFinite); return l.length ? avg(l) : null; };
  /* Ready to move on: every set at the top of the range, with something left */
  const ready = (m, sets) => sets.length >= 2 && sets.every(x => x.v >= m.hi) && (effort(sets) ?? 1) >= 1;
  function target(m, light) {
    const h = history(m.id).filter(x => !x.light), last = h[h.length - 1]; let v, why;
    if (!last) { const b = state()?.best?.[m.id]; v = b ? Math.max(1, Math.min(m.hi, round(b * .7))) : m.lo; why = 'new'; }
    else {
      /* Aim for the best set of last time, and add to it only once every set got there */
      const a = last.sets.map(x => x.v), top = Math.max(...a), e = effort(last.sets), gap = gapDays(last.date, today()); v = Math.max(top, Math.ceil(m.lo * .6)); why = 'same';
      if ((e ?? 1) >= 1 && Math.min(...a) >= top - (m.type === 'h' ? 3 : 1) && top >= v && v < m.hi) { v = Math.min(m.hi, v + stepUp(m) * (e >= 3 ? 2 : 1)); why = 'up'; }
      v = Math.min(m.hi, v); if (gap > 28) { v = round(v * .7); why = 'back'; } else if (gap > 14) { v = round(v * .85); why = 'back'; }
    }
    if (light) { v = round(v * .7); why = 'light'; }
    return { v, why };
  }
  /* Two sessions in a row below the range means the step was too big */
  const struggling = m => { const h = history(m.id).filter(x => !x.light).slice(-2); return h.length === 2 && h.every(x => Math.max(...x.sets.map(y => y.v)) < m.lo * .8); };

  /* Every sixth week in a row is lighter. A week off starts the count again. */
  function weeks() {
    const l = logs(); if (!l.length) return { run: 0, light: false }; const by = {}; l.forEach(w => (by[monday(w.date)] = by[monday(w.date)] || []).push(w)); const now = monday(today()); let run = 0, light = false;
    for (let w = monday(l[0].date); w <= now; w = UI.shift(w, 7)) { light = run >= 5 && state()?.skipLight !== w; if (light) run = 0; else if (by[w] || w === now) run++; else run = 0; }
    return { run, light, week: now };
  }

  /* ---------- the week ---------- */
  const SPLIT = { 2: ['fullA', 'fullB'], 3: ['fullA', 'fullB', 'fullC'], 4: ['upperA', 'lowerA', 'upperB', 'lowerB'], 5: ['push', 'pull', 'legs', 'upperB', 'lowerB'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] };
  const DAYS = { 2: ['1', '4'], 3: ['1', '3', '5'], 4: ['1', '2', '4', '5'], 5: ['1', '2', '3', '5', '6'], 6: ['1', '2', '3', '4', '5', '6'] };
  /* Each place: the paths to try in order, how early it is dropped when time is short, and the most sets */
  const PLACES = {
    fullA: [['push', 1, 4], ['pull row', 1, 4], ['squat', 1, 4], ['hinge', 2, 3], ['core', 3, 3]],
    fullB: [['press push', 1, 4], ['row pull', 1, 4], ['squat', 1, 4], ['calf', 4, 3], ['core', 3, 3]],
    fullC: [['dip push', 1, 4], ['pull row', 1, 4], ['hinge', 1, 4], ['squat', 2, 3], ['core', 3, 3]],
    upperA: [['push', 1, 4], ['pull row', 1, 4], ['press dip', 2, 3], ['row', 2, 3], ['core', 3, 3]],
    upperB: [['dip press', 1, 4], ['row', 1, 4], ['push', 2, 3], ['pull row', 2, 3], ['core', 3, 3]],
    lowerA: [['squat', 1, 4], ['hinge', 1, 4], ['calf', 2, 4], ['core', 2, 4]], lowerB: [['hinge', 1, 4], ['squat', 1, 4], ['calf', 2, 4], ['core', 2, 4]],
    push: [['push', 1, 4], ['press', 1, 4], ['dip', 2, 4], ['core', 3, 3]], pull: [['pull row', 1, 4], ['row', 1, 4], ['core', 2, 4]], legs: [['squat', 1, 4], ['hinge', 1, 4], ['calf', 2, 4], ['core', 3, 3]]
  };
  const EXTRA = { push: 'dip push press lsit core calf', pull: 'row pull core lsit calf hinge', low: 'squat hinge lsit core calf', up: 'dip press row push core lsit', full: 'press row dip calf lsit' };
  const SKILLS = ['hand', 'lsit', 'planche', 'lever', 'mu'], FITS = { push: ['hand', 'planche', 'lsit'], pull: ['lever', 'mu'], upperA: ['hand', 'planche', 'lsit', 'lever', 'mu'], upperB: ['lever', 'mu', 'hand', 'planche', 'lsit'], legs: ['hand', 'lsit'], lowerA: ['hand', 'lsit'], lowerB: ['lsit', 'hand'] };
  const rest = m => { const b = 'core calf lsit'.includes(m.path) ? 60 : SKILLS.includes(m.path) && m.level < 2 && m.path === 'hand' ? 75 : SKILLS.includes(m.path) || m.hi <= 8 ? 150 : m.hi <= 12 ? 120 : 90; const t = state()?.minutes || 35; return t <= 20 ? Math.max(45, Math.round(b * .6 / 15) * 15) : b; };
  const setTime = i => { const m = get(i.id); return (m.type === 'h' ? i.v + 6 : i.v * 3.5 + 6) * (m.side ? 2 : 1); };
  const cost = i => i.sets * setTime(i) + (i.sets - 1) * i.rest + 60;

  function build(day, over = {}) {
    const s = { ...(state() || {}), ...over }, split = SPLIT[s.days] || SPLIT[3], n = ((day % split.length) + split.length) % split.length, name = split[n], light = weeks().light || !!over.easy, budget = (s.minutes || 35) * 60, used = new Set(), items = [];
    const add = (m, prio, max, skill) => { used.add(m.id); const t = target(m, light); items.push({ id: m.id, v: t.v, why: t.why, sets: 2, max: light ? 2 : max, prio, rest: rest(m), skill: !!skill }); };
    /* Skills first, while fresh */
    const want = (s.skills || []).filter(k => !FITS[name] || FITS[name].includes(k)).map(k => current(k)).filter(m => m && open(m));
    if (want.length && budget > 1300) { const m = want[n % want.length]; add(m, 2, 4, true); items[0].sets = light ? 2 : 3; }
    PLACES[name].forEach(([ps, prio, max]) => {
      let m = null; for (const p of ps.split(' ')) { m = current(p, 99, s); if (m && !used.has(m.id)) break; if (m && ps.split(' ').length === 1 && m.level) { m = current(p, m.level - 1, s); if (m && !used.has(m.id)) break; } m = null; }
      if (m) add(m, prio, max);
    });
    const warm = warmup(items, budget), cool = budget > 1300 ? cooldown(name) : [], fixed = [...warm, ...cool].reduce((a, x) => a + x.secs * (get(x.id).side ? 2 : 1) + 5, 0), total = () => fixed + items.reduce((a, i) => a + cost(i), 0);
    while (items.length > 3 && total() > budget * 1.08) { let k = -1; items.forEach((i, x) => { if (k < 0 || i.prio >= items[k].prio) k = x; }); items.splice(k, 1); }
    const fill = () => { for (let more = true; more && !light;) { more = false; for (const i of [...items].sort((a, b) => a.sets - b.sets || a.prio - b.prio)) if (i.sets < i.max && total() + setTime(i) + i.rest <= budget * 1.04) { i.sets++; more = true; break; } } };
    fill();
    /* Time to spare: another angle on the same muscles, or an easier version of a main exercise */
    for (const p of EXTRA[/push/.test(name) ? 'push' : /pull/.test(name) ? 'pull' : /lower|legs/.test(name) ? 'low' : /upper/.test(name) ? 'up' : 'full'].split(' ')) {
      if (light || total() > budget * .86) break; let m = current(p, 99, s); if (m && used.has(m.id)) m = m.level ? current(p, m.level - 1, s) : null;
      if (m && !used.has(m.id)) { add(m, 4, 3); if (total() > budget * 1.06) items.pop(); else fill(); }
    }
    return { day: n, name, light, items, warm, cool, minutes: Math.round(total() / 60) };
  }
  function warmup(items, budget) {
    const load = new Set(items.flatMap(i => get(i.id).load)), ps = new Set(items.map(i => get(i.id).path)), w = [['march', 45]];
    if (['push', 'dip', 'press', 'pull', 'row', 'hand', 'planche', 'lever', 'mu'].some(p => ps.has(p))) w.push(['armcirc', 30]); w.push(['catcow', 30]); if (load.has('wr')) w.push(['wrists', 30]); if (ps.has('squat') || ps.has('hinge')) w.push(['deepsq', 30]);
    const sore = state()?.sore || []; return w.map(([id, secs]) => ({ id, secs })).filter(x => !get(x.id).load.some(j => sore.includes(j))).slice(0, budget < 1300 ? 3 : 5);
  }
  const cooldown = name => { const sore = state()?.sore || [], up = /upper|push|pull/.test(name), low = /lower|legs/.test(name); return (up ? ['child', 'chest'] : low ? ['hipflex', 'fold'] : ['child', 'hipflex']).filter(id => !get(id).load.some(j => sore.includes(j))).map(id => ({ id, secs: 30 })); };

  /* ---------- when ---------- */
  const lastPlanned = () => logs().filter(w => Number.isFinite(w.day)).pop();
  const nextDay = () => { const l = lastPlanned(), n = (SPLIT[state()?.days] || SPLIT[3]).length; return l ? (l.day + 1) % n : 0; };
  const isDay = d => (state()?.weekdays || []).includes(String(UI.day(d).getDay()));
  function when() { const done = Store.on('workout', today()).length > 0; if (isDay(today()) && !done) return today(); for (let i = 1; i < 8; i++) if (isDay(UI.shift(today(), i))) return UI.shift(today(), i); return null; }

  /* ---------- placement ---------- */
  const TESTS = [['pushup', 'r'], ['pullup', 'r', 'bar'], ['dip', 'r', 'dip'], ['row', 'r', 'low'], ['squat', 'r'], ['bulg', 'r'], ['slbridge', 'r'], ['hollow', 'h'], ['wallhs', 'h']];
  const STEPS = { /* from what someone can do, to where they start: [at least, level] */
    pushup: { push: [[1, 2], [6, 3], [15, 4], [22, 5], [35, 6]], press: [[10, 0], [22, 1]], dip: [[0, 0]], planche: [[12, 0]] },
    pullup: { pull: [[1, 4], [5, 5], [12, 6], [16, 7]], row: [[1, 2], [4, 3], [10, 4]], lever: [[6, 0]] },
    dip: { dip: [[1, 2], [5, 3], [14, 4]] }, row: { row: [[1, 2], [6, 3], [15, 4]], pull: [[8, 2]] },
    squat: { squat: [[8, 1], [25, 2]] }, bulg: { squat: [[6, 3], [12, 4], [18, 5]] }, slbridge: { hinge: [[1, 1], [6, 2], [12, 3], [18, 4]] },
    hollow: { core: [[1, 3], [15, 4], [40, 5]], lsit: [[20, 0]] }, wallhs: { hand: [[1, 1], [15, 2], [45, 3]], press: [[30, 1]] }
  };
  function place(v) {
    const levels = {}, b = {}; Object.entries(v).forEach(([id, n]) => { if (!(n >= 0)) return; if (n) b[id] = n; Object.entries(STEPS[id]).forEach(([p, l]) => l.forEach(([min, lv]) => { if (n >= min) levels[p] = Math.max(levels[p] || 0, lv); })); });
    return { levels, best: b };
  }

  /* ---------- finishing ---------- */
  /* What changed because of these sets: records, and exercises to move up or back on */
  function review(sets, light) {
    const ids = [...new Set(sets.map(x => x.m))], out = { records: [], up: [], locked: [], back: [], top: [] };
    ids.forEach(id => { const m = get(id); if (!m || m.path === 'mob') return; const mine = sets.filter(x => x.m === id), b = Math.max(...mine.map(x => x.v)), old = best(id); if (b > old && (old || history(id).length)) out.records.push({ m, v: b, old });
      if (light || m.id !== current(m.path)?.id) return;
      if (ready(m, mine)) { const n = next(m); if (!n) out.top.push(m); else { const miss = missing(n).filter(x => !sets.some(y => y.m === x.m.id && y.v >= x.n)); miss.length ? out.locked.push({ m, n, miss }) : out.up.push({ m, n }); } } });
    return out;
  }
  async function finish(ses) {
    const sets = ses.done, minutes = Math.max(1, Math.round((ses.ended - ses.start - (ses.away || 0)) / 6e4)), res = review(sets, ses.light), at = ses.at, id = `wo-${ses.start}`;
    await Store.put({ id, kind: 'workout', date: ses.date, at, minutes, day: ses.day, name: ses.name, light: !!ses.light, sets });
    const e = effort(sets); await Store.put({ id: 'act-' + id, kind: 'activity', date: ses.date, at, minutes, type: 'strength', effort: e === null ? 'moderate' : e < 1.5 ? 'hard' : e < 3 ? 'moderate' : 'easy' });
    if (state()) { const levels = { ...(state().levels || {}) }; res.up.forEach(x => levels[x.n.path] = x.n.level); [...new Set(sets.map(x => x.m))].forEach(i => { const m = get(i); if (m && !ses.light && struggling(m) && m.id === current(m.path)?.id && easier(m)) { const b = easier(m); levels[m.path] = b.level; res.back.push({ m, n: b }); } }); await Store.put({ ...state(), levels }); }
    return { ...res, id, minutes, sets: sets.length };
  }
  const setLevel = async m => { const s = state() || { id: 'train', kind: 'train' }; await Store.put({ ...s, levels: { ...(s.levels || {}), [m.path]: m.level } }); };
  const remove = async id => { const w = Store.get(id), a = Store.get('act-' + id); await Store.remove(id); if (a) await Store.remove(a.id); return async () => { const { deleted, ...r } = w; await Store.put(r); if (a) { const { deleted: _, ...q } = a; await Store.put(q); } }; };
  return { state, prof, gear, logs, allowed, history, best, levelOf, met, missing, open, current, next, easier, target, ready, weeks, build, nextDay, isDay, when, place, TESTS, SPLIT, DAYS, SKILLS, finish, review, setLevel, remove, rest, monday, effort };
})();
