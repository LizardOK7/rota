/* You: the whole profile, app settings, backup and restore. */
var You = (() => {
  const { $, esc, icon, field, num, choices, U, n1, read, invalid } = UI;
  const OPT = {
    sex: [['female', T('Female')], ['male', T('Male')], ['avg', T('Use an average')]],
    experience: [['new', T('New to it'), T('Little or no strength training')], ['some', T('Some experience'), T('Can do push-ups and hold a plank')], ['good', T('Experienced'), T('Pull-ups and dips feel solid')], ['advanced', T('Advanced'), T('Working on skills like levers or handstands')]],
    equipment: [['bar', T('Pull-up bar')], ['dip', T('Dip bars')], ['low', T('Sturdy table or low bar')], ['rings', T('Rings')], ['bands', T('Resistance bands')], ['weights', T('Dumbbells or kettlebells')]],
    diet: [['any', T('No restrictions')], ['pescatarian', T('Pescatarian')], ['vegetarian', T('Vegetarian')], ['vegan', T('Vegan')]],
    allergies: [['milk', T('Milk')], ['lactose', T('Lactose')], ['eggs', T('Eggs')], ['fish', T('Fish')], ['shellfish', T('Shellfish')], ['peanuts', T('Peanuts')], ['nuts', T('Tree nuts')], ['gluten', T('Wheat or gluten')], ['soy', T('Soy')], ['sesame', T('Sesame')]],
    conditions: [['pregnant', T('Pregnant or breastfeeding'), T('No calorie deficit is set')], ['diabetes', T('Diabetes'), T('Adds a note about blood sugar')], ['kidney', T('Kidney disease'), T('Keeps protein lower')], ['eating', T('A difficult history with food or eating'), T('Hides calories and body numbers')]],
    days: [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']]
  };
  /* Each part is used here and in onboarding, so the two can never drift apart. */
  const PART = {
    body: p => {
      const inch = p.heightCm ? Math.round(p.heightCm / 2.54) : 0;
      return `${field(T('What should we call you?'), 'p-name', 'maxlength="40"', p.name, '', T('Optional'))}
      <fieldset><legend>${T('Sex, for the energy formula')}</legend>${choices('sex', OPT.sex, p.sex)}</fieldset>
      ${field(T('Age'), 'p-age', 'type="text" inputmode="numeric"', Calc.age(p), 'years')}
      <div class="two">${U.imperial ? `<div class="two tight">${field(T('Height'), 'p-ft', num, inch ? Math.floor(inch / 12) : '', 'ft')}${field('&nbsp;', 'p-in', num + ` aria-label="${T('Inches')}"`, inch ? inch % 12 : '', 'in')}</div>` : field(T('Height'), 'p-height', num, p.heightCm ? UI.inp(p.heightCm) : '', 'cm')}
      ${field(T('Weight'), 'p-weight', num, p.weightKg ? UI.inp(U.w(p.weightKg)) : '', U.kg)}</div>
      ${field(T('Body fat'), 'p-fat', num, UI.inp(p.bodyFat), '%', T('Optional. Leave it blank unless you have a decent estimate'))}`;
    },
    goal: p => `<fieldset><legend>${T('Main goal')}</legend>${choices('goal', Object.entries(Calc.GOALS).map(([k, v]) => [k, v.name]), p.goal || 'health')}</fieldset>
      <fieldset><legend>${T('Your days, including training')}</legend>${choices('activity', Object.entries(Calc.ACTIVITY).map(([k, v]) => [k, v.name, v.hint]), p.activity || 'light')}</fieldset>`,
    training: p => `<fieldset><legend>${T('Strength training')}</legend>${choices('experience', OPT.experience, p.experience || 'new')}</fieldset>
      <fieldset><legend>${T('Active days you want each week')}</legend>${choices('days', OPT.days, String(p.days || 3))}</fieldset>
      <fieldset><legend>${T('Equipment at home')}</legend>${choices('equipment', OPT.equipment, p.equipment, true)}<small>${T('Leave all of these off if you have none.')}</small></fieldset>
      ${field(T('Injuries or movements to avoid'), 'p-injuries', 'maxlength="200"', p.injuries, '', T('Optional'))}`,
    food: p => `<fieldset><legend>${T('Diet')}</legend>${choices('diet', OPT.diet, p.diet || 'any')}</fieldset>
      <fieldset><legend>${T('Allergies and intolerances')}</legend>${choices('allergies', OPT.allergies, p.allergies, true)}<small>${T('Rota leaves these out of its suggestions. Always check the label yourself.')}</small></fieldset>
      ${field(T('Foods you don’t like'), 'p-dislikes', `maxlength="200" placeholder="${T('Separate with commas')}"`, p.dislikes)}
      ${field(T('Country'), 'p-country', 'maxlength="60"', p.country, '', T('Optional. For foods that are easy to find near you'))}`,
    care: p => `<fieldset><legend>${T('Does any of this apply to you?')}</legend>${choices('conditions', OPT.conditions, p.conditions, true)}<small>${T('Optional. It only changes how your targets are set, and it stays on this device.')}</small></fieldset>`
  };
  const pick = n => document.querySelector(`[name=${n}]:checked`)?.value;
  const picks = n => [...document.querySelectorAll(`[name=${n}]:checked`)].map(e => e.value);
  const v = id => document.getElementById(id)?.value.trim();

  /* Reads one part of the form. Returns false after pointing at the first problem. */
  function readPart(k) {
    if (k === 'body') {
      if (!pick('sex')) return invalid('sex-female', T('Choose one so the formula can work.'));
      const age = read(v('p-age')); if (!(age >= 13 && age <= 110)) return invalid('p-age', age === null ? T('Enter your age.') : T('Enter an age from 13 to 110.'));
      let h = U.imperial ? (read(v('p-ft')) || 0) * 30.48 + (read(v('p-in')) || 0) * 2.54 : read(v('p-height'));
      if (!(h >= 100 && h <= 250)) return invalid(U.imperial ? 'p-ft' : 'p-height', U.imperial ? T('Enter a height from 3 ft 4 to 8 ft 2.') : T('Enter a height from 100 to 250 cm.'));
      const w = read(v('p-weight')), kg = w && U.wIn(w); if (!(kg >= 25 && kg <= 400)) return invalid('p-weight', `${T('Enter a weight from {0} to {1} {2}.', n1(U.w(25)), n1(U.w(400)), U.kg)}`);
      const bf = read(v('p-fat')); if (bf !== null && !(bf >= 4 && bf <= 65)) return invalid('p-fat', T('Enter a number from 4 to 65, or leave it blank.'));
      const old = Store.get('profile') || {}, a = Math.floor(age), same = Calc.age(old) === a;
      /* Skip tiny changes that only come from rounding on screen */
      const near = (x, y, e) => y && Math.abs(x - y) < e ? y : x;
      return { name: v('p-name'), sex: pick('sex'), age: same ? old.age : a, ageSetOn: same ? old.ageSetOn : UI.today(), heightCm: near(h, old.heightCm, U.imperial ? 1.3 : .05), weightKg: near(kg, old.weightKg, .05), bodyFat: bf };
    }
    if (k === 'goal') return { goal: pick('goal'), activity: pick('activity') };
    if (k === 'training') return { experience: pick('experience'), days: +pick('days'), equipment: picks('equipment'), injuries: v('p-injuries') };
    if (k === 'food') return { diet: pick('diet'), allergies: picks('allergies'), dislikes: v('p-dislikes'), country: v('p-country') };
    if (k === 'care') return { conditions: picks('conditions') };
  }
  const NAMES = { body: T('About you'), goal: T('Goal and activity'), training: T('Training'), food: T('Food'), care: T('Health') };
  const label = (k, val) => (OPT[k].find(o => o[0] === val) || [])[1];
  function brief(k, p) {
    if (k === 'body') return p.age ? [`${T('{0} years', Calc.age(p))}`, U.imperial ? `${T('{0} ft {1}', Math.floor(Math.round(p.heightCm / 2.54) / 12), Math.round(p.heightCm / 2.54) % 12)}` : `${n1(p.heightCm)} cm`, ...(Log.hidden() ? [] : [U.weight(p.weightKg)])].join(', ') : T('Not filled in');
    if (k === 'goal') return `${Calc.GOALS[p.goal]?.name || T('Not set')}, ${(Calc.ACTIVITY[p.activity]?.name || '').toLowerCase()}`;
    if (k === 'training') return `${T('{0}, {1} days a week', label('experience', p.experience) || T('Not set'), p.days || 3)}`;
    if (k === 'food') return [label('diet', p.diet) || T('No restrictions'), ...(p.allergies || []).map(a => T('no {0}', label('allergies', a).toLowerCase()))].join(', ');
    return (p.conditions || []).length ? T('Adjustments are on') : T('No adjustments');
  }

  const SKINS = [['beetroot', T('Beetroot')], ['blueberry', T('Blueberry')], ['fjord', T('Fjord')], ['spruce', T('Spruce')], ['rowan', T('Rowan')], ['espresso', T('Espresso')], ['liquorice', T('Liquorice')], ['elderflower', T('Elderflower')]];
  const skins = () => `<div class="skins" role="group" aria-label="${T('Colour theme')}">${SKINS.map(([k, l]) => `<button type="button" data-act="skin" data-v="${k}" aria-pressed="${(document.documentElement.dataset.skin || 'beetroot') === k}"><span class="thumb" data-skin="${k}">${Nature.scene(k, true)}<svg class="ringlet" viewBox="0 0 60 60" aria-hidden="true"><g fill="none" stroke-width="7"><circle cx="30" cy="30" r="24" stroke="var(--ring)"/><path d="M30 6a24 24 0 0 1 23 17" stroke="var(--fp)"/><path d="M53 23a24 24 0 0 1-15 30" stroke="var(--fc)"/><path d="M38 53a24 24 0 0 1-24-5" stroke="var(--ff)"/></g></svg></span>${l}</button>`).join('')}</div>`;

  Views.you = () => {
    const p = Store.get('profile') || {}, s = Store.get('settings') || {}, at = Store.local.get('backupAt'), th = s.theme || 'auto';
    const row = (act, k, b, sm) => `<button class="row ${['csv-open', 'keys'].includes(act) ? 'adv' : ''}" data-act="${act}" data-v="${k}"><span><b>${b}</b><small>${esc(sm)}</small></span>${icon('right')}</button>`;
    return `<div class="page you"><header class="page-top"><h1>${T('More')}</h1></header><button class="helpcard" data-act="go" data-v="help">${icon('help')}<span><b>${T('Help')}</b><small>${T('Answers to common questions')}</small></span>${icon('right')}</button><button class="helpcard" data-act="view-set">${icon('text')}<span><b>${T('Text size and view')}</b><small>${Guide.VIEWS.find(x => x[0] === (s.view || 'full'))[1]}, ${T('text size')} ${({ m: T('normal'), l: T('large'), xl: T('largest') })[Guide.size(s)]}</small></span>${icon('right')}</button><div class="tools">${[['go', 'learn', 'recipe', T('Learn')], ['supps', '', 'pill', T('Supplements')], ['breathe', '', 'wind', T('Breathing')], ['caffeine', '', 'W', T('Caffeine')], ['awards', '', 'star', T('Achievements')], ['search', '', 'search', T('Search')]].map(([a, v, i, l]) => `<button class="${['supps', 'caffeine', 'awards'].includes(a) ? 'adv' : ''}" data-act="${a}" data-v="${v}">${icon(i, 'go-tap')}<span>${l}</span></button>`).join('')}</div><div class="pair">
      <section><h2>${T('Your profile')}</h2>${row('go', 'targets', T('Targets'), (() => { const t = Main.targetsFor(UI.today()); return t.mode === 'full' ? `${T('{0} kcal, {1} g protein', UI.n0(t.kcal), t.protein)}` : T('How your numbers are set'); })())}${Object.keys(NAMES).map(k => row('part', k, NAMES[k], brief(k, p))).join('')}</section>
      <div><section><h2>${T('Your data')}</h2><p class="lead">${T('Everything stays on this device. {0}', at ? `${T('Last backup: {0}.', UI.fmt(UI.iso(new Date(at)), { day: 'numeric', month: 'long' }))}` : T('You haven’t made a backup yet.'))}</p>${Store.memoryOnly ? `<p class="care">${T('This browser is blocking storage, so entries will be lost when you close the page. Private windows often do this.')}</p>` : ''}
        <div class="btns"><button class="btn main" data-act="backup">${icon('down')}${T('Back up')}</button><button class="btn quiet edge" data-act="restore">${icon('up')}${T('Restore or merge')}</button></div>
        ${row('csv-open', '', T('Export to a spreadsheet'), T('Food, weight, workouts and more as CSV files'))}<p class="note">${T('To move between phone and PC, back up on one and restore on the other. If both have changes, the newest version of each item is kept.')}</p></section>
      <section><h2>${icon('globe')}${T('Language')}</h2>${UI.choices('lang', [['en', 'English'], ['sv', 'Svenska']], LANG)}</section><section><h2>${T('Look')}</h2>${skins()}<form id="app-set"><fieldset><legend>${T('Light or dark')}</legend>${choices('theme', [['auto', T('Match device')], ['light', T('Light')], ['dark', T('Dark')]], th)}</fieldset>
        <fieldset><legend>${T('Units')}</legend>${choices('units', [['metric', T('Metric')], ['imperial', T('Imperial')]], s.units || 'metric')}</fieldset>
        <div class="two">${field(T('Glass size'), 's-glass', num, Math.round(U.v(s.glassMl || 250)), U.vol)}${field(T('Water goal'), 's-water', num, Math.round(U.v(Calc.water(p))), U.vol)}</div>
        <label class="switch"><input type="checkbox" id="s-calm" ${s.motion === 'calm' ? '' : 'checked'}><i></i><span><b>${T('Animations')}</b><small>${T('Turn off for a completely still screen')}</small></span></label>
        <label class="switch"><input type="checkbox" id="s-hide" ${p.hideNumbers ? 'checked' : ''}><i></i><span><b>${T('Hide calories and body numbers')}</b><small>${T('Meals, water, sleep and habits still work')}</small></span></label>
        <label class="switch"><input type="checkbox" id="s-look" ${s.lookup === 'yes' ? 'checked' : ''}><i></i><span><b>${T('Look up barcodes online')}</b><small>${T('Sends only the barcode number to Open Food Facts')}</small></span></label></form></section>
      <section>${Guide.installed() ? '' : row('install', '', T('Put Rota on your home screen'), T('Opens like an app and works offline'))}${row('keys', '', T('Keyboard shortcuts'), T('For faster logging on a PC'))}<button class="row danger" data-act="erase"><span><b>${T('Erase everything')}</b><small>${T('Removes all data from this device')}</small></span></button></section></div></div></div>`;
  };
  /* The page restarts in the new language, because every text is chosen as it loads */
  async function speak(l) { if (l === LANG) return; Store.local.set('lang', l); if (Store.get('settings') || Store.get('profile')) await Store.put({ units: 'metric', ...(Store.get('settings') || {}), id: 'settings', kind: 'settings', lang: l }); location.reload(); }

  Views.you.after = root => {
    root.querySelectorAll('[name=lang]').forEach(x => x.onchange = () => speak(x.value));
    const f = $('#app-set', root); f.onsubmit = e => e.preventDefault();
    f.onchange = async e => {
      const s = { id: 'settings', kind: 'settings', units: 'metric', ...(Store.get('settings') || {}) }, p = Store.get('profile') || {}, { name, id, value } = e.target;
      if (name === 'theme') { Main.look(null, value); return Store.put({ ...s, theme: value }); }
      if (name === 'units') return Store.put({ ...s, units: value });
      if (id === 's-calm') { await Store.put({ ...s, motion: e.target.checked ? 'full' : 'calm' }); return Main.theme(); }
      if (id === 's-look') return Store.put({ ...s, lookup: e.target.checked ? 'yes' : 'no' });
      if (id === 's-hide') return Main.saveProfile({ ...p, hideNumbers: e.target.checked }, true);
      const x = U.vIn(read(value));
      if (id === 's-glass') { if (!(x >= 50 && x <= 1500)) return invalid(id, `${T('Enter {0} to {1} {2}.', Math.round(U.v(50)), Math.round(U.v(1500)), U.vol)}`); await Store.put({ ...s, glassMl: Math.round(x) }); UI.toast(T('Glass size saved')); }
      if (id === 's-water') {
        if (!String(value).trim()) return Main.saveProfile({ ...p, waterGoalMl: null }, true);
        if (!(x >= 500 && x <= 5000)) return invalid(id, `${T('Enter {0} to {1} {2}, or clear it to use the default.', Math.round(U.v(500)), Math.round(U.v(5000)), U.vol)}`);
        await Main.saveProfile({ ...p, waterGoalMl: Math.round(x) }, true); UI.toast(T('Water goal saved'));
      }
    };
  };

  /* Backup works three ways, because phones, PCs and previews each allow different things. */
  async function save(how) {
    const text = Store.backup(), name = `rota-backup-${UI.today()}.json`; let ok = false;
    if (how === 'copy') { try { await navigator.clipboard.writeText(text); ok = true; UI.toast(T('Backup copied. Paste it somewhere safe.')); } catch { UI.toast(T('Your browser blocked copying. Try saving the file.')); } }
    else {
      const dl = window.claude?.use ? await window.claude.use('downloads') : null;
      if (dl) { try { await dl.save({ filename: name, data: text }); ok = true; } catch { UI.toast(T('The file wasn’t saved.')); } }
      else if (how === 'share') { try { await navigator.share({ files: [new File([text], name, { type: 'application/json' })] }); ok = true; } catch {} }
      else if (window.claude?.use) UI.toast(T('Saving files isn’t available here. Use Copy instead.'));
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); ok = true; }
      if (ok) UI.toast(T('Backup saved'));
    }
    if (ok) { Store.local.set('backupAt', Date.now()); UI.close(); setTimeout(Main.draw, 200); }
  }
  function canShare() { try { return !window.claude?.use && navigator.canShare?.({ files: [new File(['{}'], 'a.json', { type: 'application/json' })] }); } catch { return false; } }

  let pending = null;
  function restoreSheet(done) {
    UI.sheet(T('Restore or merge'), `<p>${T('Choose a Rota backup. You’ll see what changes before anything happens.')}</p>
      <label class="drop"><input type="file" id="r-file" accept=".json,application/json,text/plain">${icon('up')}<b>${T('Choose a backup file')}</b></label>
      <details><summary>${T('Paste a copied backup instead')}</summary><textarea id="r-text" rows="4" aria-label="${T('Backup text')}"></textarea><button class="btn quiet edge" data-act="paste">${T('Check this backup')}</button></details><div id="r-out" role="status"></div>`);
    $('#r-file').onchange = async e => { const f = e.target.files[0]; if (f) check(await f.text()); };
    restoreSheet.done = done || null;
  }
  function check(text) {
    const out = $('#r-out');
    try {
      const b = Merge.parse(text), p = Merge.plan(Store.map, b.records); pending = p;
      const n = p.add.length + p.update.length, made = b.madeAt && !isNaN(new Date(b.madeAt)) ? ` ${T('made on {0}', UI.fmt(UI.iso(new Date(b.madeAt)), { day: 'numeric', month: 'long' }))}` : '';
      const prof = p.update.find(r => r.id === 'profile');
      out.innerHTML = `<h3>${T('This backup{0}', made)}</h3><ul class="plain"><li><b>${p.add.length}</b> ${T('new items to add')}</li><li><b>${p.update.length}</b> ${T('items that are newer in the backup{0}', prof ? ', including your profile' : '')}</li><li><b>${p.keep}</b> ${T('items that are newer here and won’t change')}</li>${b.skipped ? `<li><b>${b.skipped}</b> ${T('damaged items that will be skipped')}</li>` : ''}</ul>
        ${n ? `<button class="btn main" data-act="merge">${T('Merge this backup')}</button>` : `<p>${T('Everything in this backup is already here.')}</p>`}`;
    } catch (e) { pending = null; out.innerHTML = `<p class="care">${esc(e.message)}</p>`; }
  }

  /* The steps for the device in hand come first. The others are folded away. */
  function installGuide() {
    const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua), safari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS/.test(ua), fire = /Firefox/.test(ua), web = /^https:$/.test(location.protocol);
    const ol = l => `<ol class="howto">${l.map(x => `<li>${x}</li>`).join('')}</ol>`;
    const G = {
      ios: [T('iPhone or iPad'), ol([T('Open this page in Safari.'), T('Tap Share, the square with an arrow pointing up. If you don’t see it, tap the three dots beside the address bar first.'), T('Scroll down and tap Add to Home Screen.'), T('If you see “Open as Web App”, leave it on. Tap Add, and Rota has its own icon.')]) + `<p class="note">${T('Do this before you log much. Safari can clear data from websites you haven’t opened for a week, but apps on the home screen keep theirs. What you’ve logged in Safari doesn’t follow along, so make a backup first if you’ve already started.')}</p>`],
      android: [T('Android'), ol([T('Tap the three dots in the corner of the browser.'), T('Tap Add to Home screen or Install app.'), T('Tap Install. Rota now has its own icon.')])],
      mac: [T('Mac'), ol([T('Open this page in Safari.'), T('Open the File menu and choose Add to Dock.')]) + `<p class="note">${T('In Chrome or Edge, use the install icon at the end of the address bar instead.')}</p>`],
      pc: [T('PC'), ol([T('Open this page in Chrome or Edge.'), T('Click the install icon at the end of the address bar.'), T('Click Install. Rota opens in its own window.')]) + (fire ? `<p class="note">${T('Firefox on a PC may not offer this. Rota still works in it, also offline, so a bookmark does the job.')}</p>` : '')]
    };
    const me = ios ? 'ios' : android ? 'android' : /Macintosh/.test(ua) && safari ? 'mac' : 'pc';
    return `${Main.installer ? `<p>${T('Your browser can do this for you.')}</p><div class="btns"><button class="btn sun big" data-act="doinstall">${icon('down')}${T('Install Rota')}</button></div>` : !web && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1' ? `<p class="care">${T('Installing needs a web address that starts with https. The guide that comes with the files shows how to get one for free.')}</p>` : ''}<h3>${G[me][0]}</h3>${G[me][1]}
      <details><summary>${T('Another device')}</summary>${Object.keys(G).filter(k => k !== me).map(k => `<h3>${G[k][0]}</h3>${G[k][1]}`).join('')}</details>`;
  }

  Object.assign(Act, {
    skin: async b => { const v = b.dataset.v; Main.look(v); document.querySelectorAll('.skins button').forEach(x => x.setAttribute('aria-pressed', x === b)); await Store.put({ units: 'metric', ...(Store.get('settings') || {}), id: 'settings', kind: 'settings', skin: v }); },
    part: b => {
      const k = b.dataset.v; UI.sheet(NAMES[k], `<form id="pform" novalidate>${PART[k](Store.get('profile') || {})}<footer><button class="btn main">${T('Save changes')}</button></footer></form>`);
      $('#pform').onsubmit = async e => { e.preventDefault(); const r = readPart(k); if (r === false) return; UI.close(); await Main.saveProfile({ ...(Store.get('profile') || {}), ...r }); };
    },
    backup: () => UI.sheet(T('Back up your data'), `<p>${T('One file holds your whole profile and every entry, but not your progress photos. Keep it somewhere other than this device, like your email or a cloud folder.')}</p>
      <div class="btns col">${canShare() ? `<button class="btn main" data-act="dobackup" data-v="share">${icon('up')}${T('Share or save the file')}</button>` : ''}<button class="btn ${canShare() ? 'quiet edge' : 'main'}" data-act="dobackup" data-v="file">${icon('down')}${T('Save the file')}</button><button class="btn quiet edge" data-act="dobackup" data-v="copy">${icon('copy')}${T('Copy as text')}</button></div>
      <p class="note">${T('The file isn’t encrypted. Anyone who opens it can read your entries.')}</p>`),
    dobackup: b => save(b.dataset.v),
    restore: () => restoreSheet(), paste: () => check($('#r-text').value.trim()),
    merge: async () => { const f = restoreSheet.done, p = pending; pending = null; await Store.apply(p); UI.close(); Main.theme(); UI.toast(T('Backup merged')); f && f(); },
    erase: () => {
      UI.sheet(T('Erase everything?'), `<p>${T('This removes your profile and all {0} saved items from this device. It can’t be undone without a backup.', Store.size.toLocaleString(LOC))}</p>${UI.field(T('Type ERASE to confirm'), 'e-word', 'autocapitalize="characters"')}<div class="btns"><button class="btn quiet edge" data-act="backup">${T('Back up first')}</button><button class="btn danger" data-act="doerase">${T('Erase everything')}</button></div>`);
    },
    doerase: async () => { if (!['ERASE', 'RADERA'].includes($('#e-word').value.trim().toUpperCase())) return invalid('e-word', T('Type the word ERASE.')); await Store.erase(); ['backupAt', 'startedAt', 'hint', 'draft', 'recipe', 'look', 'lang', 'medals', 'session', 'breath', 'firstOff', 'installed'].forEach(k => Store.local.set(k, null)); location.reload(); },
    install: () => UI.sheet(T('Put Rota on your home screen'), window.claude?.use ? `<p>${T('This preview runs inside Claude, so it can’t be installed. Put the app’s files on your own free web address first. The guide that comes with the files shows how.')}</p>` :
      installGuide()),
    doinstall: async () => { UI.close(); await Main.installer?.prompt(); Main.installer = null; },
    keys: () => UI.sheet(T('Keyboard shortcuts'), `<dl class="keys">${[['N', T('Add food')], ['W', T('Add a glass of water')], ['M', T('Add movement')], ['F', T('Open food')], ['P', T('Open the meal plan')], ['R', T('Open training')], ['← →', T('Previous or next day')], ['T', T('Go to today')], ['/', T('Search')], [T('1 to 7'), T('Switch section')], ['?', T('Show this list')]].map(([k, l]) => `<div><dt>${k}</dt><dd>${l}</dd></div>`).join('')}</dl>`)
  });
  return { speak, PART, readPart, restoreSheet, skins };
})();
