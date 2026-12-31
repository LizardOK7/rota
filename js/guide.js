/* Finding your way: quick buttons, first steps, help, the simple view and the phone's own back button. */
var Guide = (() => {
  const { $, esc, icon, U } = UI;
  const set = () => Store.get('settings') || {}, simple = () => set().view === 'simple';
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || !!Store.local.get('installed');
  const preview = () => !!window.claude?.use;

  /* ---------- Today: the things people do most, always in the same place ---------- */
  function quick(d) {
    const ml = Store.on('water', d).reduce((s, w) => s + w.ml, 0), sl = Store.on('sleep', d)[0], h = sl && Calc.sleepHours(sl.bed, sl.wake);
    const w = Store.on('weight', d).pop(), mv = Store.on('activity', d).reduce((s, a) => s + (a.minutes || 0), 0);
    const tile = (at, i, l, v) => `<button ${at}>${icon(i, 'go-tap')}<b>${l}</b><small>${v || '&nbsp;'}</small></button>`;
    return `<div class="quick" role="group" aria-label="${T('Quick buttons')}"><button class="big" data-act="log" data-kind="food">${icon('plus')}<b>${T('Add food')}</b></button>
      ${tile(`data-act="glass" aria-label="${T('Add a glass, {0}', U.volume(set().glassMl || 250))}"`, 'water', T('Water'), ml ? U.volume(ml) : '')}
      ${tile(sl ? `data-act="edit" data-id="${esc(sl.id)}"` : 'data-act="log" data-kind="sleep"', 'sleep', T('Sleep'), sl ? T('{0} h {1} min', Math.floor(h), Math.round(h % 1 * 60)) : '')}
      ${Log.hidden() ? tile('data-act="log" data-kind="activity"', 'activity', T('Movement'), mv ? `${mv} min` : '') : tile('data-act="log" data-kind="weight"', 'weight', T('Weight'), w ? U.weight(w.kg) : '')}</div>`;
  }

  /* ---------- First steps, until they're done or put away ---------- */
  function first(d) {
    const from = Store.local.get('startedAt'); if (d !== UI.today() || !from || Date.now() - from > 21 * 864e5 || Store.local.get('firstOff')) return '';
    const L = [
      [Store.all('food').length, T('Add your first food'), T('Anything you’ve eaten today. A rough guess is fine.'), 'data-act="log" data-kind="food"'],
      [Store.all('water').length, T('Add a glass of water'), T('One tap on Water, just above.'), 'data-act="glass"'],
      [Train.state(), T('Set up your workouts'), T('A few questions, then Rota picks the exercises.'), 'data-act="go" data-v="train"'],
      ...(preview() ? [] : [[installed(), T('Put Rota on your home screen'), T('So it opens like any other app.'), 'data-act="install"']])];
    const n = L.filter(x => x[0]).length; if (n === L.length) return '';
    return `<section class="first" aria-label="${T('First steps')}"><header><h2>${T('First steps')}</h2><span>${T('{0} of {1}', n, L.length)}</span></header><ol>${L.map(([ok, a, b, at]) => `<li class="${ok ? 'ok' : ''}">${ok ? `<div><i>${icon('check')}</i><span><b>${a}</b></span></div>` : `<button ${at}><i></i><span><b>${a}</b><small>${b}</small></span>${icon('right')}</button>`}</li>`).join('')}</ol><button class="link" data-act="first-off">${T('Hide this list')}</button></section>`;
  }

  /* ---------- Help ---------- */
  const tab = v => () => Act['open-tab']({ dataset: { v } }), go = v => () => { UI.close(); Main.go(v); }, ptab = v => () => { ProgressTab(v); Main.go('progress'); Main.draw(); }, act = (a, d = {}) => () => Act[a]({ dataset: d });
  /* [question, answer, button, what the button does] */
  const Q = {
    food: [T('Food'), [
      [T('How do I add something I ate?'), T('Tap the yellow Add food button on Today. Search for the food with one simple word, tap it, choose how much, and tap Add.'), T('Add food'), act('log', { kind: 'food' })],
      [T('I don’t know how much it weighed'), T('You don’t need grams. When you open a food you can choose a portion, like a slice, a cup or a piece. If you only know the calories, choose Just calories. A rough guess is better than nothing.'), T('Add food'), act('log', { kind: 'food' })],
      [T('Can I scan a barcode?'), T('Yes. Open Add food and tap the barcode symbol beside the search box. Hold the packet in front of the camera. The first time, your phone asks if Rota may use the camera.'), T('Add food'), act('log', { kind: 'food' })],
      [T('How do I change or delete something?'), T('Go to Today and tap the line you want to change. You can edit it there or tap Delete. If you delete the wrong thing, tap Undo in the message that appears.'), T('Go to Today'), go('today')],
      [T('I forgot to add things yesterday'), T('On Today, tap yesterday’s date in the row at the top. Everything you add then lands on that day. Tap Go to today when you’re done.'), T('Go to Today'), go('today')]]],
    plan: [T('Meals and shopping'), [
      [T('What should I eat?'), T('Open Food and tap Plan my week. Rota picks recipes that fit your targets and your diet. You can swap any of them.'), T('Open the meal plan'), tab('plan')],
      [T('How do I get a shopping list?'), T('Plan your meals first. Then open Food and tap Shopping. The list adds up what you need, and you tick things off in the shop.'), T('Open the shopping list'), tab('shop')]]],
    train: [T('Workouts'), [
      [T('How do I start a workout?'), T('Open Train and tap Start workout. The screen shows one exercise at a time and tells you what to do next. The first time, Rota asks a few questions to find your level.'), T('Open Train'), go('train')],
      [T('An exercise is too hard'), T('During the workout, tap Swap and choose an easier one, or tap Skip exercise. Stop if something hurts.'), T('Open Train'), go('train')]]],
    body: [T('Weight and progress'), [
      [T('How do I add my weight?'), T('Tap Weight near the top of Today. Once or twice a week is enough. Weight moves up and down from day to day, so look at the line over a few weeks instead.'), T('Add weight'), act('log', { kind: 'weight' })],
      [T('Where do my calories come from?'), T('From your age, height, weight, activity and goal. Targets shows every step, and you can change your goal there.'), T('Open Targets'), go('targets')]]],
    app: [T('The app and your data'), [
      [T('The text is too small, or there’s too much on the screen'), T('Choose larger text, or the simple view with only the basics. You can switch back whenever you like, and nothing is deleted.'), T('Text size and view'), act('view-set')],
      [T('How do I put Rota on my home screen?'), T('It takes about a minute, and then it opens like any other app, even without internet.'), T('Show me how'), act('install')],
      [T('How do I get a new phone or computer up to date?'), T('Tap Back up on the old one and save the file somewhere you can reach from both, like your email. Open Rota on the new one, tap Restore or merge, and choose the file.'), T('Back up'), act('backup')],
      [T('Can anyone else see what I write?'), T('No. There’s no account, and everything stays on this device. That also means nobody can recover it for you, so make a backup now and then.'), T('Back up'), act('backup')],
      [T('I tapped something by mistake'), T('Close any window with the cross at the top, or with your phone’s own back button. Most things you add or delete can be undone right away in the message that appears.'), '', null],
      [T('How do I change the language, colours or units?'), T('Open More and scroll down to Language and Look. Animations can be turned off there too.'), T('Open More'), go('you')]]]
  };
  const item = (q, k, i, open) => `<details ${open ? 'open' : ''}><summary>${q[0]}</summary><p>${q[1]}</p>${q[2] ? `<button class="btn quiet edge" data-act="help-do" data-k="${k}" data-i="${i}">${q[2]}</button>` : ''}</details>`;
  Views.help = () => `<div class="page help"><button class="btn quiet crumb" data-act="go" data-v="you">${icon('left')}${T('More')}</button><header class="page-top"><h1>${T('Help')}</h1></header>
    <ul class="know"><li><i class="k-y">${icon('plus')}</i><span><b>${T('Yellow means start here')}</b><small>${T('The yellow button is the main thing to do on each page.')}</small></span></li><li><i>${icon('edit')}</i><span><b>${T('Tap anything to open it')}</b><small>${T('Things you’ve added can be changed or deleted by tapping them.')}</small></span></li><li><i>${icon('help')}</i><span><b>${T('Look for the question mark')}</b><small>${T('It explains the page you’re on.')}</small></span></li></ul>
    <div class="qs">${Object.entries(Q).map(([k, [n, l]]) => `<section><h2>${n}</h2>${l.map((q, i) => item(q, k, i)).join('')}</section>`).join('')}</div></div>`;

  /* What's on each page, and the questions that belong to it. A line with a function works as a shortcut. */
  const PAGE = {
    today: [T('Today'), [['plus', T('Add food'), T('For everything you eat and drink with calories.')], ['today', T('The wheel'), T('Your day as a clock, with noon at the top. The number in the middle is what’s left to eat today.')], ['left', T('The dates'), T('Tap a day to see it or fill it in. The arrows move a week at a time.')], ['train', T('Further down'), T('Your meals, water, habits, movement and sleep. Tap a line to change it.')]], ['food', 0, 3, 4]],
    food: [T('Food'), [['plan', T('Plan'), T('Meals for the whole week, picked for you or by you.'), tab('plan')], ['recipe', T('Recipes'), T('With amounts that fit your calories, and a step-by-step cooking mode.'), tab('recipes')], ['shop', T('Shopping'), T('Everything you need for the planned meals.'), tab('shop')], ['leaf', T('Nutrients'), T('Which vitamins and minerals you’ve reached, and what would help.'), tab('nutrients')], ['best', T('Best foods'), T('The richest foods for each nutrient.'), tab('best')], ['star', T('My foods'), T('Foods, meals and recipes you’ve saved.'), tab('mine')]], ['plan', 0, 1]],
    train: [T('Train'), [['plan', T('Workout'), T('Today’s exercises. Tap Start workout to begin.'), () => Act['tr-tab']({ dataset: { v: 'plan' } })], ['leaf', T('Skill tree'), T('How each exercise leads to the next, from easy to very hard.'), () => Act['tr-tab']({ dataset: { v: 'skills' } })], ['search', T('Exercises'), T('Every exercise, with a moving figure that shows how.'), () => Act['tr-tab']({ dataset: { v: 'library' } })], ['progress', T('History'), T('Workouts you’ve finished.'), () => Act['tr-tab']({ dataset: { v: 'history' } })]], ['train', 0, 1]],
    progress: [T('Progress'), [['progress', T('Overview'), T('Your week, and how weight, food, sleep and movement change over time.'), ptab('sum')], ['weight', T('Body'), T('A goal weight, measurements and private photos.'), ptab('body')], ['activity', T('Strength'), T('Your best results and which muscles you train most.'), ptab('strength')], ['leaf', T('Recovery'), T('If your body is ready for a hard day or needs rest.'), ptab('rec')]], ['body', 0]],
    learn: [T('Learn'), [['leaf', T('Hormones'), T('What each one does, and what you can influence.')], ['food', T('Food tips'), T('Short tips that are backed by research.')], ['check', T('The coloured labels'), T('How strong the evidence is behind each claim.')]], []],
    targets: [T('Targets'), [['edit', T('Try things out'), T('Change your goal, activity or weight and see what it does. Nothing is saved until you tap Save.')], ['targets', T('How it was worked out'), T('Each step is shown, so you can see where the number comes from.')]], ['body', 1]],
    you: [T('More'), [['help', T('Help'), T('Answers to common questions.'), go('help')], ['you', T('Your profile'), T('Your age, goal, training and food choices. Your targets follow along.')], ['down', T('Your data'), T('Save a copy, or move to another device.')], ['edit', T('Look'), T('Colours, text size, language and units.'), act('view-set')]], ['app', 2, 5]]
  };
  let jump = [];
  function page(v = Main.view) {
    const [n, l, qs] = PAGE[v] || PAGE.today, [k, ...is] = qs; jump = [];
    const line = ([i, a, b, f]) => { if (f) jump.push(f); const x = `${icon(i, 'cat')}<span><b>${a}</b><small>${b}</small></span>`; return f ? `<button class="row" data-act="help-jump" data-i="${jump.length - 1}">${x}${icon('right')}</button>` : `<div class="row still">${x}</div>`; };
    UI.sheet(T('Help: {0}', n), `<div class="phelp">${l.map(line).join('')}</div>${k ? `<h3>${T('Common questions')}</h3>${is.map(i => item(Q[k][1][i], k, i)).join('')}` : ''}<div class="btns"><button class="btn main" data-act="help-all">${T('See all help')}</button></div>`);
  }
  /* For the search box */
  const find = (s, has) => Object.entries(Q).flatMap(([, [n, l]]) => l.filter(q => has(q[0]) || (s.length > 3 && has(q[1]))).map(q => [q[0], 'help', n, () => UI.sheet(q[0], `<p>${q[1]}</p>${q[2] ? `<div class="btns"><button class="btn main" data-act="help-do" data-k="${Object.keys(Q).find(k => Q[k][1].includes(q))}" data-i="${Q[Object.keys(Q).find(k => Q[k][1].includes(q))][1].indexOf(q)}">${q[2]}</button></div>` : ''}`)]));

  /* ---------- Simple view and text size ---------- */
  const VIEWS = [['full', T('Everything'), T('All tools and numbers')], ['simple', T('Simple'), T('Only the basics, with larger text')]], SIZE = [['m', T('Normal')], ['l', T('Large')], ['xl', T('Largest')]];
  const size = s => s.text || (s.view === 'simple' ? 'l' : 'm');
  function viewSheet() {
    const s = set();
    UI.sheet(T('Text size and view'), `<form id="vform"><fieldset><legend>${T('How much to show')}</legend>${UI.choices('view', VIEWS, s.view || 'full')}</fieldset><fieldset><legend>${T('Text size')}</legend>${UI.choices('text', SIZE, size(s))}</fieldset></form><p class="note">${T('The simple view hides extra tools. It never deletes anything, and you can switch back at any time.')}</p><footer><button class="btn main" data-act="close">${T('Done')}</button></footer>`);
    $('#vform').onchange = async e => { await pickView({ [e.target.name]: e.target.value }); const t = $(`#text-${size(set())}`); if (t) t.checked = true; };
  }
  async function pickView(x) {
    const s = { units: 'metric', ...set(), id: 'settings', kind: 'settings', ...x };
    if (x.view) delete s.text; await Store.put(s); Main.theme();
  }

  /* Runs after every page is drawn: help and the page's main button at the top, and the way out of the simple view */
  const MAIN = { food: ['food', T('Add food')], progress: ['weight', T('Add weight')] };
  let io;
  function dress(m, v) {
    const top = m.querySelector('.page-top');
    if (top && v !== 'help') { const b = MAIN[v] && !(v === 'progress' && Log.hidden()) ? MAIN[v] : null;
      top.insertAdjacentHTML('beforeend', `<div class="ptools"><button class="round" data-act="page-help" aria-label="${T('Help with this page')}">${icon('help')}</button>${b ? `<button class="btn sun" data-act="log" data-kind="${b[0]}">${icon('plus')}${b[1]}</button>` : ''}</div>`); }
    if (simple() && v !== 'help' && (m.querySelector('.adv') || ['today', 'food', 'progress'].includes(v))) (m.querySelector('.log') || m.querySelector('.page')).insertAdjacentHTML('beforeend', `<p class="simple-note">${T('You’re using the simple view.')} <button class="link" data-act="view-full">${T('Show everything')}</button></p>`);
    /* The floating button appears once the quick buttons have scrolled away */
    io?.disconnect(); document.body.classList.remove('fab'); const q = m.querySelector('.quick');
    if (q) { io = new IntersectionObserver(e => document.body.classList.toggle('fab', !e[0].isIntersecting && e[0].boundingClientRect.top < 0)); io.observe(q); }
  }

  /* ---------- The back button closes what's open instead of leaving the page ---------- */
  const open = () => [...document.querySelectorAll('dialog[open]:not(.out)')].pop(), guard = () => { try { if (!history.state?.rota) history.pushState({ rota: 1 }, ''); } catch {} };
  const show = HTMLDialogElement.prototype.showModal; HTMLDialogElement.prototype.showModal = function () { show.call(this); guard(); atGuard = true; };
  let atGuard = false, was = location.hash;
  addEventListener('popstate', () => {
    const here = !!history.state?.rota, same = location.hash === was, d = open(); was = location.hash;
    if (d) { const b = d.querySelector('.back'); b ? b.click() : d.dispatchEvent(new Event('cancel', { cancelable: true })); setTimeout(() => { if (open()) { guard(); atGuard = true; } }, 260); atGuard = here; return; }
    /* Skip the empty step that a closed window leaves behind */
    if (atGuard && !here && same) { atGuard = false; history.back(); return; }
    atGuard = here;
  });
  addEventListener('hashchange', () => { was = location.hash; atGuard = !!history.state?.rota; });
  addEventListener('appinstalled', () => { Store.local.set('installed', 1); Main.installer = null; Main.draw(); });

  Object.assign(Act, {
    'first-off': () => { Store.local.set('firstOff', 1); Main.draw(); UI.toast(T('Hidden. You’ll find help under More.')); },
    'page-help': () => page(), 'help-all': go('help'), 'help-jump': b => { const f = jump[b.dataset.i]; UI.close(); setTimeout(f, 190); },
    'help-do': b => { const f = Q[b.dataset.k][1][b.dataset.i][3]; if ($('#sheet').open) { UI.close(); setTimeout(f, 190); } else f(); },
    'view-set': viewSheet, 'view-full': async () => { await pickView({ view: 'full' }); UI.toast(T('Everything is showing'), T('Undo'), () => pickView({ view: 'simple' })); }
  });
  return { quick, first, dress, find, simple, size, installed, VIEWS, viewSheet, pickView, page };
})();
