/* First run. Starts blank, saves each step as a draft, and fills the wheel as you go. */
var Onboarding = (() => {
  const { $, esc, icon, n0, U } = UI;
  const STEPS = [
    ['hello'], ['body', T('About you'), T('Your sex, age, height and weight set your energy needs.')], ['goal', T('What you’re after'), T('You can change this whenever you like.')],
    ['training', T('How you train'), T('This sets your weekly goal, and your workout level later.')], ['food', T('What you eat'), T('So suggestions fit your plate.')],
    ['care', T('Anything to plan around'), T('Rota adjusts its numbers to be safer for you.')], ['done']];
  let i = 0, draft = null;
  const wheel = () => `<svg class="ob-wheel" viewBox="0 0 200 200" aria-hidden="true">${[92, 78, 64, 50, 36].map((r, n) => `<circle class="bg" cx="100" cy="100" r="${r}"/><circle class="fg ${n < i ? 'on' : ''}" cx="100" cy="100" r="${r}" pathLength="100" transform="rotate(-90 100 100)"/>`).join('')}<circle class="core ${i > 5 ? 'on' : ''}" cx="100" cy="100" r="20"/></svg>`;

  function draw() {
    const [k, title, sub] = STEPS[i], p = draft.p; let body;
    if (k === 'hello') body = `<h1>${T('A calmer way to look after yourself')}</h1><p>${T('Rota keeps track of food, movement, sleep and habits on one wheel. There’s no account, and nothing leaves your device.')}</p>
      <fieldset><legend>${icon('globe')}${T('Language')}</legend>${UI.choices('ob-lang', [['en', 'English'], ['sv', 'Svenska']], LANG)}</fieldset><fieldset><legend>${T('How much to show')}</legend>${UI.choices('view', Guide.VIEWS, Store.get('settings')?.view || 'full')}</fieldset><fieldset><legend>${T('Units')}</legend>${UI.choices('units', [['metric', T('Metric'), T('kg, cm, ml')], ['imperial', T('Imperial'), T('lb, ft, fl oz')]], Store.get('settings')?.units || 'metric')}</fieldset><fieldset><legend>${T('Pick a colour')}</legend>${You.skins()}</fieldset>
      <footer><button class="btn main">${T('Set up Rota')}</button><button type="button" class="btn quiet" data-act="ob-restore">${T('I have a backup')}</button></footer>`;
    else if (k === 'done') {
      const t = Calc.targets(p);
      body = `<h1>${p.name ? `${T('You’re set, {0}', esc(p.name))}` : T('You’re set')}</h1>${t.mode === 'full' ? `<div class="answer"><strong>${n0(t.kcal)}</strong><span>${T('kcal a day')}</span></div><ul class="trio"><li class="p"><b>${t.protein} g</b>${T('protein')}</li><li class="c"><b>${t.carbs} g</b>${T('carbs')}</li><li class="f"><b>${t.fat} g</b>${T('fat')}</li></ul>
        <p>${T('This is a starting estimate. The Targets screen shows how it was worked out.')}</p>${t.notes.map(n => `<p class="care">${esc(n)}</p>`).join('')}` : `<p>${Targets.WHY[t.reason]}</p>`}
        <footer><button class="btn main">${T('Open today')}</button><button type="button" class="btn quiet" data-act="ob-back">${T('Back')}</button></footer>`;
    } else body = `<h1>${title}</h1><p>${sub}</p>${You.PART[k](p)}<footer><button class="btn main">${T('Continue')}</button><button type="button" class="btn quiet" data-act="ob-back">${T('Back')}</button></footer>`;
    $('#app').className = 'onboard';
    $('#app').innerHTML = `<div class="ob-side">${Nature.scene()}${wheel()}<p>${i && i < 6 ? `${T('Step {0} of 5', i)}` : 'Rota'}</p></div><form class="ob-main" id="obform" novalidate>${body}</form>`;
    scrollTo(0, 0); $('.ob-main').scrollTop = 0;
    $('#obform').onsubmit = next;
    document.querySelectorAll('.ob-main [name=view]').forEach(x => x.onchange = () => Guide.pickView({ view: x.value }));
    document.querySelectorAll('[name=ob-lang]').forEach(x => x.onchange = () => { keep(); You.speak(x.value); });
  }
  async function next(e) {
    e.preventDefault(); const k = STEPS[i][0];
    if (k === 'hello') await Store.put({ ...(Store.get('settings') || {}), id: 'settings', kind: 'settings', units: $('[name=units]:checked').value });
    else if (k === 'done') return finish();
    else { const r = You.readPart(k); if (r === false) return; Object.assign(draft.p, r); }
    i++; keep(); draw();
  }
  const keep = () => { draft.i = i; Store.local.set('draft', draft); };
  async function finish() {
    const p = draft.p; Store.local.set('startedAt', Date.now());
    if (Calc.targets(p).mode === 'full') await Store.put({ id: 'weight-' + UI.today(), kind: 'weight', date: UI.today(), at: UI.time(), kg: p.weightKg });
    await Main.saveProfile({ ...p, pace: 'steady' }, true); Store.local.set('draft', null);
    try { navigator.storage?.persist?.(); } catch {}
    Main.start();
  }
  Object.assign(Act, {
    'ob-back': () => { i = Math.max(0, i - 1); keep(); draw(); },
    'ob-restore': () => You.restoreSheet(() => Store.get('profile') ? Main.start() : draw())
  });
  return { start() { draft = Store.local.get('draft') || { i: 0, p: {} }; i = Math.min(6, draft.i || 0); draw(); } };
})();
