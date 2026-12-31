/* What the numbers mean together: forecasts, recovery, muscle balance and the weekly review.
   No screen code and no language here, so each rule can be tested on its own. */
var Insight = (() => {
  const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), diff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

  /* ---------- weight forecast ---------- */
  /* Straight line through the last four weeks of weigh-ins, with its own uncertainty. */
  function forecast(list, goal, today, shift) {
    const from = shift(today, -28), w = list.filter(x => x.date >= from && x.date <= today).sort((a, b) => a.date < b.date ? -1 : 1), out = { n: w.length, need: 5 };
    if (w.length < 5 || diff(w[0].date, w[w.length - 1].date) < 14) return { ...out, state: 'few' };
    const x = w.map(p => diff(from, p.date)), mx = mean(x), my = mean(w.map(p => p.kg)), sxx = x.reduce((s, v) => s + (v - mx) ** 2, 0), slope = x.reduce((s, v, i) => s + (v - mx) * (w[i].kg - my), 0) / sxx;
    const se = Math.sqrt(x.reduce((s, v, i) => s + (w[i].kg - my - slope * (v - mx)) ** 2, 0) / (x.length - 2) / sxx), now = my + slope * (diff(from, today) - mx), left = goal - now;
    const r = { ...out, now, weekly: slope * 7, left };
    if (Math.abs(left) < .3) return { ...r, state: 'there' };
    if (Math.abs(slope * 7) < now * .0007) return { ...r, state: 'flat' };
    if (Math.sign(left) !== Math.sign(slope)) return { ...r, state: 'away' };
    const days = left / slope, fast = left / (slope + Math.sign(slope) * se), low = slope - Math.sign(slope) * se, slow = Math.sign(low) === Math.sign(slope) ? left / low : null;
    if (days > 730) return { ...r, state: 'far' };
    return { ...r, state: 'ok', date: shift(today, Math.round(days)), early: shift(today, Math.round(fast)), late: slow !== null && slow < 1095 ? shift(today, Math.round(slow)) : null };
  }

  /* ---------- recovery ---------- */
  const CURVE = [[3, 0], [4, 12], [5, 35], [6, 60], [7, 86], [7.5, 95], [8, 100], [9, 100], [10, 90], [12, 75]];
  const sleepScore = h => { if (h <= 3) return 0; for (let i = 1; i < CURVE.length; i++) if (h <= CURVE[i][0]) { const [a, x] = CURVE[i - 1], [b, y] = CURVE[i]; return x + (y - x) * (h - a) / (b - a); } return 75; };
  /* nights: newest first, null where nothing is logged. check: 1 to 5, high soreness and stress are bad.
     load: recent hard sets compared with a normal training day, or null when there's too little history. */
  function recovery({ nights = [], check = null, load = null }) {
    const p = {}, last = nights[0] ?? null, three = nights.slice(0, 3).filter(x => x != null);
    if (last !== null) p.sleep = sleepScore(last) * .6 + sleepScore(mean(three)) * .4;
    if (check) p.feel = mean([(check.energy - 1) / 4, (5 - check.sore) / 4, (5 - check.stress) / 4]) * 100;
    if (load !== null) p.load = 100 - 45 * clamp(load, 0, 1.6);
    if (p.sleep === undefined && p.feel === undefined) return null;
    const W = { sleep: .4, feel: .4, load: .2 }, k = Object.keys(p), t = k.reduce((s, x) => s + W[x], 0), score = Math.round(k.reduce((s, x) => s + p[x] * W[x], 0) / t);
    return { score, parts: p, basis: k.length, band: score >= 75 ? 'go' : score >= 50 ? 'ok' : 'easy' };
  }
  /* Yesterday counts fully and the day before by half, against the average training day in the last four weeks */
  function load(workouts, today, shift) {
    const from = shift(today, -28), by = {}; workouts.filter(w => w.date > from && w.date <= today).forEach(w => by[w.date] = (by[w.date] || 0) + w.sets.length);
    const past = Object.entries(by).filter(([d]) => d < today); if (past.length < 3) return null; return ((by[shift(today, -1)] || 0) + (by[shift(today, -2)] || 0) * .5) / mean(past.map(x => x[1]));
  }

  /* ---------- training ---------- */
  /* Sets for each muscle. The main muscle gets a whole set and helpers get half. */
  function muscles(workouts, get) { const o = {}; workouts.forEach(w => w.sets.forEach(s => { const m = get(s.m); if (!m || m.path === 'mob') return; m.muscles.filter(Boolean).forEach((k, i) => o[k] = (o[k] || 0) + (i ? .5 : 1)); })); return o; }
  /* How far along a path each workout reached: the step, plus how far into its range */
  function climb(workouts, path, get) {
    return workouts.map(w => { let v = null, top = null; w.sets.forEach(s => { const m = get(s.m); if (!m || m.path !== path) return; const x = m.level + clamp((s.v - m.lo) / (m.hi - m.lo || 1), 0, 1) * .92; if (v === null || x > v) { v = x; top = { m, got: s.v }; } }); return v === null ? null : { date: w.date, v, ...top }; }).filter(Boolean);
  }

  /* ---------- caffeine ---------- */
  /* Hours needed before bed. The points come from Gardiner et al. 2023: none for a cup of tea (47 mg),
     8.8 h for a coffee (107 mg) and 13.2 h for 217.5 mg. In between is a straight line. */
  const hoursBefore = mg => mg <= 47 ? 0 : mg <= 107 ? 8.8 * (mg - 47) / 60 : Math.min(14, 8.8 + 4.4 * (mg - 107) / 110.5);
  /* EFSA: half is gone after about four hours, ranging from two to eight */
  const remaining = (list, at, half = 4) => list.reduce((s, c) => s + (c.h <= at ? c.mg * .5 ** ((at - c.h) / half) : 0), 0);

  return { forecast, recovery, sleepScore, load, muscles, climb, hoursBefore, remaining, mean };
})();
if (typeof module !== 'undefined') module.exports = Insight;
