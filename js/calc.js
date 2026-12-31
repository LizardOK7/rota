/* Pure calculations. No screen code here, so every formula can be tested on its own. */
var Calc = (() => {
  const ACTIVITY = {
    low: { f: 1.2, name: T('Mostly sitting'), hint: T('Desk work, little walking, no regular training') },
    light: { f: 1.375, name: T('Lightly active'), hint: T('Some walking, or training 1 to 3 days a week') },
    moderate: { f: 1.55, name: T('Active'), hint: T('On your feet a lot, or training 3 to 5 days a week') },
    high: { f: 1.725, name: T('Very active'), hint: T('Hard training most days, or physical work') },
    extreme: { f: 1.9, name: T('Extremely active'), hint: T('Physical work and hard training every day') }
  };
  const GOALS = {
    lose: { name: T('Lose fat'), protein: 1.8 },
    build: { name: T('Build muscle'), protein: 1.8 },
    maintain: { name: T('Maintain weight'), protein: 1.4 },
    health: { name: T('General health'), protein: 1.2 }
  };
  /* Share of body weight per week, in percent */
  const PACE = {
    lose: { gentle: 0.25, steady: 0.5, faster: 0.75 },
    build: { gentle: 0.1, steady: 0.2, faster: 0.3 }
  };
  const KCAL_PER_KG = 7700, r10 = n => Math.round(n / 10) * 10;

  const age = (p, now = new Date()) => {
    if (!p.age) return null;
    if (!p.ageSetOn) return p.age;
    const [y, m, d] = p.ageSetOn.split('-').map(Number);
    let yrs = now.getFullYear() - y;
    if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) yrs--;
    return p.age + Math.max(0, yrs);
  };
  const bmi = (kg, cm) => kg / (cm / 100) ** 2;

  function bmr(p, years) {
    if (p.bodyFat >= 4 && p.bodyFat <= 65)
      return { value: 370 + 21.6 * p.weightKg * (1 - p.bodyFat / 100), formula: 'Katch-McArdle' };
    const s = p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78;
    return { value: 10 * p.weightKg + 6.25 * p.heightCm - 5 * years + s, formula: 'Mifflin-St Jeor' };
  }

  function water(p) {
    if (p.waterGoalMl) return p.waterGoalMl;
    return p.sex === 'male' ? 2000 : p.sex === 'female' ? 1600 : 1800;
  }

  /* Returns every step so the app can explain each number. */
  function targets(p, now = new Date()) {
    const has = c => (p.conditions || []).includes(c), years = age(p, now), notes = [];
    const none = reason => ({ mode: 'none', reason, waterMl: water(p), notes });
    if (years && years < 18) return none('minor');
    if (has('eating')) return none('eating');
    if (p.hideNumbers) return none('choice');
    if (!years || !p.heightCm || !p.weightKg) return none('missing');

    const b = bmr(p, years), act = ACTIVITY[p.activity] || ACTIVITY.light;
    const formula = b.value * act.f, measured = p.burn && Math.abs(p.burn / formula - 1) < .35;
    const tdee = measured ? p.burn : formula, index = bmi(p.weightKg, p.heightCm);
    let goal = GOALS[p.goal] ? p.goal : 'maintain', delta = 0;
    const pct = PACE[goal] && (PACE[goal][p.pace] || PACE[goal].steady);
    if (pct) delta = p.weightKg * pct / 100 * KCAL_PER_KG / 7 * (goal === 'lose' ? -1 : 1);

    if (goal === 'lose' && index < 18.5) {
      delta = 0; notes.push(T('Your weight is already below the healthy range for your height, so this stays at maintenance. A doctor or dietitian can help you decide what comes next.'));
    }
    if (has('pregnant') && delta < 0) {
      delta = 0; notes.push(T('No calorie deficit is set during pregnancy or breastfeeding. Needs also rise at this time, so ask your midwife or doctor what is right for you.'));
    }
    if (delta < -0.25 * tdee) {
      delta = -0.25 * tdee; notes.push(T('The pace was slowed so you never eat more than 25% below what you burn.'));
    }
    if (delta > 0.15 * tdee) delta = 0.15 * tdee;
    let kcal = tdee + delta;
    const floor = p.sex === 'male' ? 1500 : p.sex === 'female' ? 1200 : 1350;
    if (delta < 0 && kcal < floor) {
      kcal = Math.min(floor, tdee); delta = kcal - tdee;
      notes.push(`${T('The target was raised to {0} kcal. Going lower makes it hard to get enough nutrients without medical support.', r10(kcal).toLocaleString(LOC))}`);
    }
    kcal = r10(kcal);

    /* Protein uses an adjusted weight above BMI 25, so it doesn't climb with body fat. */
    const ideal = 25 * (p.heightCm / 100) ** 2;
    const ref = p.weightKg > ideal ? ideal + 0.25 * (p.weightKg - ideal) : p.weightKg;
    let perKg = GOALS[goal].protein;
    if (has('kidney')) { perKg = 0.8; notes.push(T('Protein is kept at 0.8 g per kg because you mentioned kidney disease. Follow your care team if they gave you another number.')); }
    if (has('diabetes')) notes.push(T('Changing how much you eat can change your blood sugar. If you take insulin or other diabetes medicine, talk to your care team before starting.'));
    const protein = Math.round(Math.min(ref * perKg, kcal * 0.35 / 4));
    const fat = Math.round(Math.max(kcal * 0.3 / 9, ref * 0.6));
    const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
    return {
      mode: 'full', goal, years, bmi: index, bmr: Math.round(b.value), formula: b.formula, factor: act.f,
      tdee: Math.round(tdee), formulaTdee: Math.round(formula), measured: !!measured, delta: Math.round(kcal - tdee), kcal, protein, fat, carbs, perKg,
      refKg: ref, adjusted: ref !== p.weightKg, fibre: Math.round(kcal * 14 / 1000), waterMl: water(p),
      weeklyKg: (kcal - tdee) * 7 / KCAL_PER_KG, notes
    };
  }

  /* Smoothed weight: moves 10% towards each day's reading, more after a gap. */
  function trend(list) {
    let t = null, prev = null;
    return list.slice().sort((a, b) => a.date < b.date ? -1 : 1).map(w => {
      if (t === null) t = w.kg;
      else {
        const days = Math.max(1, Math.round((Date.parse(w.date) - Date.parse(prev)) / 864e5));
        t += (w.kg - t) * (1 - 0.9 ** days);
      }
      prev = w.date;
      return { date: w.date, kg: w.kg, trend: t };
    });
  }

  /* What you really burn: average intake, minus the energy that went into (or out of) your weight.
     Uses the last 28 full days and only answers when there's enough to go on. */
  function measured(weights, intake, today, shift) {
    const from = shift(today, -28), days = []; for (let d = from; d < today; d = shift(d, 1)) days.push(d);
    const logged = days.filter(d => intake[d] > 600), w = weights.filter(x => x.date >= from && x.date <= today).sort((a, b) => a.date < b.date ? -1 : 1);
    const out = { days: logged.length, weighIns: w.length, needDays: 18, needWeighIns: 6, ready: false };
    if (!w.length) return out;
    const x = w.map(p => Math.round((Date.parse(p.date) - Date.parse(from)) / 864e5)), span = x[x.length - 1] - x[0];
    if (logged.length < out.needDays || w.length < out.needWeighIns || span < 14) return out;
    const mx = x.reduce((a, b) => a + b, 0) / x.length, my = w.reduce((a, b) => a + b.kg, 0) / w.length;
    const slope = x.reduce((s, v, i) => s + (v - mx) * (w[i].kg - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0);
    const eaten = logged.reduce((s, d) => s + intake[d], 0) / logged.length;
    return { ...out, ready: true, eaten: Math.round(eaten), weekly: slope * 7, burn: r10(eaten - slope * KCAL_PER_KG) };
  }

  /* Counts active days back from today. One quiet day in any seven never breaks it. */
  function streak(active, today, shift) {
    let n = 0, sinceMiss = 7, d = active.has(today) ? today : shift(today, -1);
    for (let i = 0; i < 4000; i++, d = shift(d, -1)) {
      if (active.has(d)) { n++; sinceMiss++; }
      else if (sinceMiss >= 6 && n > 0) sinceMiss = 0;
      else break;
    }
    return n;
  }

  const sleepHours = (bed, wake) => {
    const m = t => { const [h, x] = t.split(':').map(Number); return h * 60 + x; };
    return ((m(wake) - m(bed) + 1440) % 1440) / 60;
  };
  return { ACTIVITY, GOALS, PACE, age, bmi, bmr, targets, water, trend, measured, streak, sleepHours };
})();
if (typeof module !== 'undefined') module.exports = Calc;
