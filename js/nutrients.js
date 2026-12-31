/* What each nutrient is, how much to aim for, and how to absorb it well.
   Goals: US and Canadian Dietary Reference Intakes for adults (RDA or AI), plus EFSA for EPA + DHA and caffeine. */
var Nutri = (() => {
  const mf = (m, f) => p => p.sex === 'male' ? m : p.sex === 'female' ? f : Math.max(m, f);
  const L = [
    ['protein', T('Protein'), 'g', 'o', (p, a, t) => t.protein, T('Builds and repairs muscle, skin and enzymes.'), T('Spread it over the day. Around 20 to 40 g at each meal suits most adults, and beans with grains cover all the amino acids.')],
    ['fibre', T('Fibre'), 'g', 'o', (p, a, t) => t.fibre, T('Feeds gut bacteria, steadies blood sugar and keeps digestion moving.'), T('Raise it slowly over a week or two and drink enough, or your stomach may complain.')],
    ['ala', T('Omega-3, plant (ALA)'), 'g', 'o', mf(1.6, 1.1), T('An essential fat from seeds, walnuts and rapeseed oil.'), T('Grind flaxseed, because whole seeds mostly pass straight through. The body turns only a little ALA into EPA and DHA.')],
    ['lc', T('Omega-3, marine (EPA and DHA)'), 'g', 'o', () => .25, T('Supports the heart, brain and eyes.'), T('Two portions of fish a week, one of them oily, usually covers it. Algae oil is the plant-based source.')],
    ['a', T('Vitamin A'), 'µg', 'v', mf(900, 700), T('Needed for sight in dim light, skin and immunity.'), T('Orange and green vegetables give more when cooked and eaten with a little fat.'), T('Liver is extremely rich in it. Avoid liver during pregnancy, and otherwise keep it to about once a week.')],
    ['c', T('Vitamin C'), 'mg', 'v', mf(90, 75), T('Helps make collagen and absorb iron from plants.'), T('Heat and water destroy it, so eat some fruit and vegetables raw, or steam them briefly.')],
    ['d', T('Vitamin D'), 'µg', 'v', (p, a) => a > 70 ? 20 : 15, T('Helps you absorb calcium, for bones and muscles.'), T('Skin makes it in summer sun. Few foods hold much, so many people in northern countries are advised to take a supplement in winter. Eat it with some fat.')],
    ['e', T('Vitamin E'), 'mg', 'v', () => 15, T('Protects cell membranes from damage.'), T('It comes with fat: nuts, seeds and plant oils are the easy sources.')],
    ['k', T('Vitamin K'), 'µg', 'v', mf(120, 90), T('Needed for blood to clot and for bones.'), T('Dress leafy greens with oil to absorb more.'), T('If you take warfarin, keep your intake steady and talk to your doctor before changing it.')],
    ['b1', T('Thiamin (B1)'), 'mg', 'v', mf(1.2, 1.1), T('Helps turn carbohydrate into energy.'), T('It leaks into cooking water. Whole grains, pork and beans are good sources.')],
    ['b2', T('Riboflavin (B2)'), 'mg', 'v', mf(1.3, 1.1), T('Helps release energy from food.'), T('Light breaks it down, which is one reason milk comes in cartons.')],
    ['b3', T('Niacin (B3)'), 'mg', 'v', mf(16, 14), T('Helps release energy and supports skin and nerves.'), T('Your body also makes some from protein, so the real figure is higher than shown here.')],
    ['b5', T('Pantothenic acid (B5)'), 'mg', 'v', () => 5, T('Helps make and break down fats.'), T('It’s in nearly every food, so a shortage is very rare.')],
    ['b6', T('Vitamin B6'), 'mg', 'v', (p, a) => a > 50 ? mf(1.7, 1.5)(p) : 1.3, T('Helps use protein and make brain messengers.'), T('Fish, poultry, potatoes, chickpeas and bananas are reliable.'), T('High-dose supplements can damage nerves. Food can’t.')],
    ['fol', T('Folate'), 'µg', 'v', () => 400, T('Needed to make DNA and red blood cells.'), T('Heat destroys it, so steam greens lightly or eat them raw.'), T('Anyone who could become pregnant is usually advised to take 400 µg of folic acid a day as a supplement.')],
    ['b12', T('Vitamin B12'), 'µg', 'v', () => 2.4, T('Keeps nerves healthy and helps make red blood cells.'), T('It’s found naturally in animal foods only. If you eat vegan, you need fortified foods or a supplement. Absorption can also drop after 50.')],
    ['cho', T('Choline'), 'mg', 'v', mf(550, 425), T('Supports the liver, memory and cell walls.'), T('Eggs are the easiest source. Soya, fish and meat add to it. The USDA has no figure for some foods.')],
    ['ca', T('Calcium'), 'mg', 'm', (p, a) => a > 70 || (a > 50 && p.sex !== 'male') ? 1200 : 1000, T('Builds bones and lets muscles contract.'), T('You absorb smaller amounts better, so spread it out. The calcium in spinach is mostly locked up by oxalate. Kale, pak choi and dairy are better.')],
    ['fe', T('Iron'), 'mg', 'm', (p, a) => p.sex === 'male' || a > 50 ? 8 : 18, T('Carries oxygen in the blood.'), T('Eat plant iron with something rich in vitamin C. Keep coffee and tea at least an hour away from iron-rich meals.'), T('Take iron supplements only if a blood test shows you need them.')],
    ['mg', T('Magnesium'), 'mg', 'm', (p, a) => a > 30 ? mf(420, 320)(p) : mf(400, 310)(p), T('Helps muscles, nerves and blood sugar.'), T('Whole grains, nuts, seeds and beans hold far more than refined foods.')],
    ['ph', T('Phosphorus'), 'mg', 'm', () => 700, T('Works with calcium in bones and teeth.'), T('Almost everyone gets enough from protein foods.'), T('People with kidney disease may need to limit it.')],
    ['pot', T('Potassium'), 'mg', 'm', mf(3400, 2600), T('Balances fluid and helps keep blood pressure down.'), T('Potatoes, beans, fruit and vegetables add up. Boiling moves some into the water, so use it in soup.'), T('If you have kidney disease or take certain blood pressure medicines, ask your doctor before raising it.')],
    ['zn', T('Zinc'), 'mg', 'm', mf(11, 8), T('Supports immunity, healing and hormones.'), T('Soaking beans, or choosing sourdough or sprouted grains, frees more zinc from plants.')],
    ['cu', T('Copper'), 'mg', 'm', () => .9, T('Helps you use iron and make connective tissue.'), T('Nuts, seeds, cocoa and whole grains cover it easily. Long-term high-dose zinc can lower it.')],
    ['mn', T('Manganese'), 'mg', 'm', mf(2.3, 1.8), T('Helps build bone and process nutrients.'), T('Whole grains, nuts and tea supply plenty.')],
    ['se', T('Selenium'), 'µg', 'm', () => 55, T('Protects cells and supports the thyroid.'), T('Fish, eggs and meat are steady sources. Plant levels depend on the soil and are often low in northern Europe.'), T('Brazil nuts vary hugely. One or two a day is plenty.')],
    ['sat', T('Saturated fat'), 'g', 'x', (p, a, t) => Math.round((t.kcal || 2000) * .1 / 9), T('Raises LDL cholesterol when it replaces unsaturated fat.'), T('Swap some butter, cheese and fatty meat for oils, nuts and fish.')],
    ['na', T('Sodium'), 'mg', 'x', () => 2300, T('Needed in small amounts. Too much can raise blood pressure.'), T('Most of it comes from bread, cured meat, cheese and ready meals. 2,300 mg is about 6 g of salt.')],
    ['caf', T('Caffeine'), 'mg', 'x', p => (p.conditions || []).includes('pregnant') ? 200 : 400, T('Sharpens focus, and can cost you sleep.'), T('It can linger for 8 hours or more, so stop early if sleep is a problem.')],
    ['sugar', T('Sugars, all kinds'), 'g', 'i', null, T('Includes the natural sugar in fruit and milk, so there’s no single limit.'), T('It’s added sugar that’s worth keeping low.')],
    ['chol', T('Cholesterol'), 'mg', 'i', null, T('Your liver makes most of what you need.'), T('For most people, saturated fat affects blood cholesterol more than this does.')],
    ['alc', T('Alcohol'), 'g', 'i', null, T('Gives energy but no nutrients.'), T('Less is better for health, and none is safest in pregnancy.')]
  ].map(([k, name, unit, group, goal, role, tip, care]) => ({ k, name, unit, group, goal, role, tip, care }));
  const by = Object.fromEntries(L.map(n => [n.k, n])), MACRO = ['kcal', 'protein', 'carbs', 'fat'];

  /* Reads one nutrient from an entry or a food. undefined means unknown. */
  function get(r, k) {
    const n = r.n || {};
    if (k === 'lc') return n.epa == null && n.dha == null ? undefined : (n.epa || 0) + (n.dha || 0);
    const v = MACRO.includes(k) && r[k] != null ? r[k] : n[k];
    return v == null ? undefined : v;
  }
  function goal(k, p, t) { const n = by[k]; return n && n.goal ? n.goal(p, Calc.age(p) || 30, t) : null; }
  /* Total for a list of entries, plus how much of the food (by energy) has a known value */
  function total(list, k) {
    let v = 0, known = 0, all = 0;
    list.forEach(r => { const x = get(r, k), e = r.kcal || 0; all += e; if (x !== undefined) { v += x; known += e; } });
    return { v, known: all ? known / all : list.length ? list.filter(r => get(r, k) !== undefined).length / list.length : 0 };
  }
  /* Tips name foods, so they change with the diet and allergies */
  function advice(n, p) {
    const ok = fl => Foods.allows(p, fl), all = (...l) => l.every(ok), o = { tip: n.tip, care: n.care }, FIT = T('The sources listed here are picked to fit what you eat.');
    const swap = {
      lc: () => ok('f') || T('Algae oil is the plant-based source of these fats, usually sold as a supplement.'),
      e: () => ok('n') || T('It comes with fat: seeds and plant oils are the easy sources.'),
      b1: () => ok('M') || T('It leaks into cooking water. Whole grains and beans are good sources.'),
      b6: () => all('M', 'f') || T('Potatoes, chickpeas and bananas are reliable.'),
      cho: () => all('ev', 'M', 'f', 's') || `${T('Many foods give a little each. The USDA has no figure for some of them.')} ${FIT}`,
      ca: () => ok('mv') || T('You absorb smaller amounts better, so spread it out. The calcium in spinach is mostly locked up by oxalate. Kale and pak choi are better, and so are plant drinks with added calcium.'),
      mg: () => ok('n') || T('Whole grains, seeds and beans hold far more than refined foods.'),
      cu: () => ok('n') || T('Seeds, cocoa and whole grains cover it easily. Long-term high-dose zinc can lower it.'),
      mn: () => ok('n') || T('Whole grains and tea supply plenty.'),
      se: () => all('ev', 'M', 'f') || `${T('Plant levels depend on the soil and are often low in northern Europe.')} ${FIT}`,
      sat: () => all('M', 'mv', 'f', 'n') || T('Swap some of it for plant oils, seeds and beans.')
    }[n.k]; const x = swap && swap(); if (typeof x === 'string') o.tip = x;
    if (n.k === 'se' && !ok('n')) o.care = ''; if (n.k === 'a' && !ok('M')) o.care = ''; return o;
  }
  const show = v => v > 0 && v < .01 ? T('under 0.01') : v.toLocaleString(LOC, { maximumFractionDigits: v >= 100 ? 0 : v >= 1 ? 1 : 2 });
  return { advice, L, by, get, goal, total, show, wheel: L.filter(n => 'vmo'.includes(n.group)).sort((a, b) => 'ovm'.indexOf(a.group) - 'ovm'.indexOf(b.group)) };
})();
if (typeof module !== 'undefined') module.exports = Nutri;
