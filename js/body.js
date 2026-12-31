/* Progress, body part: measurements, private photos and the goal forecast. */
var Body = (() => {
  const { $, esc, icon, n0, n1, U, field, num, read, invalid } = UI, prof = () => Store.get('profile') || {};
  const PARTS = [['waist', T('Waist')], ['hips', T('Hips')], ['chest', T('Chest')], ['arm', T('Upper arm')], ['thigh', T('Thigh')], ['neck', T('Neck')]];
  const HOW = { waist: T('Halfway between your lowest rib and your hip bone, after breathing out'), hips: T('Around the widest part'), chest: T('At nipple height, arms relaxed'), arm: T('Midway between shoulder and elbow, relaxed'), thigh: T('Midway between hip and knee'), neck: T('Just below the Adam’s apple or voice box') };
  let part = 'waist'; const len = cm => U.imperial ? cm / 2.54 : cm, lenIn = v => U.imperial ? v * 2.54 : v, unit = () => U.imperial ? 'in' : 'cm';
  const quietBody = () => Log.hidden() || (prof().conditions || []).includes('eating');

  /* ---------- a small line chart used in several places ---------- */
  function line(pts, o = {}) {
    if (!pts.length) return ''; const W = o.w || 340, H = o.h || 170, L = o.l ?? 40, B = 24, Tp = 12, v = pts.map(p => p.v), x0 = UI.day(pts[0].date), span = Math.max(1, (UI.day(pts[pts.length - 1].date) - x0) / 864e5);
    let lo = o.min ?? Math.min(...v), hi = o.max ?? Math.max(...v); if (o.min === undefined) { const pad = Math.max(o.pad || .5, (hi - lo) * .18); lo -= pad; hi += pad; }
    const x = d => pts.length === 1 ? (L + W) / 2 : L + 8 + (UI.day(d) - x0) / 864e5 / span * (W - L - 20), y = k => Tp + (hi - k) / (hi - lo) * (H - Tp - B), step = [.5, 1, 2, 5, 10, 20, 25, 50].find(s => (hi - lo) / s <= 4.5) || 100, g = [];
    if (!o.grid) for (let k = Math.ceil(lo / step) * step; k <= hi; k += step) g.push([k, n1(k)]);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || '')}">${(o.grid || g).map(([k, t]) => `<path class="grid" d="M${L} ${y(k).toFixed(1)}H${W}"/>${t ? `<text x="${L - 8}" y="${(y(k) + 4).toFixed(1)}" text-anchor="end">${t}</text>` : ''}`).join('')}
      <path class="trend" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.v).toFixed(1)}`).join('')}"/>${pts.map(p => `<circle class="end" cx="${x(p.date).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${pts.length > 40 ? 2 : 4}"><title>${UI.fmt(p.date, { day: 'numeric', month: 'short' })}: ${esc(p.t || n1(p.v))}</title></circle>`).join('')}
      <text x="${L}" y="${H - 5}">${UI.fmt(pts[0].date, { day: 'numeric', month: 'short' })}</text>${pts.length > 1 ? `<text x="${W}" y="${H - 5}" text-anchor="end">${UI.fmt(pts[pts.length - 1].date, { day: 'numeric', month: 'short' })}</text>` : ''}</svg>`;
  }

  /* ---------- forecast ---------- */
  function goalBox(W) {
    const p = prof(), t = Main.targetsFor(UI.today()); if (t.mode !== 'full' || (p.conditions || []).includes('pregnant') || !p.heightCm) return '';
    const set = b => `<button class="btn quiet edge" data-act="goal-set">${b}</button>`, tr = Calc.trend(Store.all('weight')).pop();
    if (!p.goalKg) return `<section class="fore"><h2>${T('Goal forecast')}</h2><p class="lead">${T('Set a goal weight and Rota estimates when you’d reach it, from your own weigh-ins.')}</p>${set(T('Set a goal weight'))}</section>`;
    const f = Insight.forecast(Store.all('weight'), p.goalKg, UI.today(), UI.shift), d = x => UI.fmt(x, { day: 'numeric', month: 'long', year: x.slice(0, 4) === UI.today().slice(0, 4) ? undefined : 'numeric' }), wk = f.weekly ? T('{0} {1} a week', n1(Math.abs(Math.round(U.w(f.weekly) * 10) / 10)), U.kg) : '';
    const plan = tr && Math.sign(p.goalKg - tr.trend) === Math.sign(t.weeklyKg) && Math.abs(t.weeklyKg) > .03 ? UI.shift(UI.today(), Math.round((p.goalKg - tr.trend) / t.weeklyKg * 7)) : null;
    const say = { few: plan ? T('With your calorie target alone it would be around {0}. After five weigh-ins over two weeks, the estimate uses your real pace.', d(plan)) : T('Weigh in at least five times over two weeks to get an estimate.'), there: T('You’re there. Your trend is within {0} of your goal.', U.weight(.3)), flat: T('Your weight is steady right now, so there’s no date to give. That’s useful to know: you’re eating about what you burn.'), away: T('Your weight is moving the other way at the moment, by about {0}.', wk), far: T('At this pace it would take more than two years. A closer goal may be more useful.'), ok: '' }[f.state];
    return `<section class="fore"><header class="head"><h2>${T('Goal forecast')}</h2><button class="round" data-act="goal-set" aria-label="${T('Change the goal weight')}">${icon('edit')}</button></header>
      <p class="figure"><strong>${f.state === 'ok' ? d(f.date) : U.weight(p.goalKg)}</strong><span>${f.state === 'ok' ? T('to reach {0}, at {1}', U.weight(p.goalKg), wk) : T('your goal weight')}</span></p>
      <p class="lead">${say || (f.late ? T('Probably between {0} and {1}. It shifts as you log, and weight change usually slows along the way.', d(f.early), d(f.late)) : T('{0} at the earliest. Your weight varies too much to say when at the latest.', d(f.early)))}</p></section>`;
  }
  function goalSheet() {
    const p = prof(), low = 18.5 * (p.heightCm / 100) ** 2;
    UI.sheet(T('Goal weight'), `<form id="gform" novalidate>${field(T('Goal weight'), 'g-kg', num, p.goalKg ? UI.inp(U.w(p.goalKg)) : '', U.kg, T('The healthy range for your height starts at about {0}.', U.weight(low)))}<footer>${p.goalKg ? `<button type="button" class="btn quiet" data-act="goal-clear">${T('Remove')}</button>` : ''}<button class="btn main">${T('Save')}</button></footer></form>`);
    $('#gform').onsubmit = async e => { e.preventDefault(); const v = read($('#g-kg').value), kg = v && U.wIn(v); if (!(kg > 0 && kg < 400)) return invalid('g-kg', T('Enter a weight.')); if (kg < low - .05) return invalid('g-kg', T('That’s below the healthy range for your height. Choose {0} or more, or talk to a doctor or dietitian.', U.weight(Math.ceil(low * 10) / 10))); UI.close(); await Main.saveProfile({ ...p, goalKg: Math.round(kg * 100) / 100 }, true); UI.toast(T('Goal saved')); };
  }

  /* ---------- measurements ---------- */
  const list = k => Store.all('measure').filter(m => m[k] > 0).sort((a, b) => a.date < b.date ? -1 : 1);
  function measures(W) {
    const have = PARTS.filter(([k]) => list(k).length); if (!have.length) return `<section><h2>${T('Measurements')}</h2><div class="empty"><p>${T('A tape measure often shows change before the scale does. Once every two to four weeks is enough.')}</p><button class="btn main" data-act="measure">${T('Add measurements')}</button></div></section>`;
    if (!have.some(([k]) => k === part)) part = have[0][0]; const l = list(part), a = l[0], z = l[l.length - 1], d = len(z[part] - a[part]), p = prof(), ratio = part === 'waist' && p.heightCm && !(p.conditions || []).includes('pregnant') && Calc.age(p) >= 18 ? z.waist / p.heightCm : null;
    return `<section><header class="head"><h2>${T('Measurements')}</h2><button class="btn quiet edge" data-act="measure">${T('Add')}</button></header><div class="chips mchips">${have.map(([k, n]) => `<button data-act="m-part" data-v="${k}" aria-pressed="${k === part}">${n}</button>`).join('')}</div>
      <p class="figure"><strong>${n1(Math.round(len(z[part]) * 10) / 10)}</strong> ${unit()}<span>${l.length > 1 ? `${Math.abs(d) < .05 ? T('No change') : `${d > 0 ? T('Up') : T('Down')} ${n1(Math.abs(Math.round(d * 10) / 10))} ${unit()}`} ${T('since {0}', UI.fmt(a.date, { day: 'numeric', month: 'long' }))}` : UI.fmt(z.date, { day: 'numeric', month: 'long' })}</span></p>
      ${line(l.map(m => ({ date: m.date, v: len(m[part]) })), { w: W, label: T('{0} over time', PARTS.find(x => x[0] === part)[1]) })}
      ${ratio ? `<p class="per">${T('Your waist is {0}% of your height.', n0(ratio * 100))} ${ratio < .5 ? T('Below half is linked to a lower risk of heart disease and type 2 diabetes.') : T('Keeping it below half your height is linked to a lower risk of heart disease and type 2 diabetes.')}</p>` : ''}
      <details><summary>${T('All measurements')}</summary>${Store.all('measure').sort((a, b) => a.date < b.date ? 1 : -1).map(m => `<button class="row" data-act="measure" data-id="${esc(m.id)}"><span><b>${UI.cap(UI.fmt(m.date, { day: 'numeric', month: 'long', year: 'numeric' }))}</b><small>${PARTS.filter(([k]) => m[k]).map(([k, n]) => `${n} ${n1(Math.round(len(m[k]) * 10) / 10)}`).join(', ')}</small></span>${icon('right')}</button>`).join('')}</details></section>`;
  }
  function measureSheet(id) {
    const m = id ? Store.get(id) : Store.get('measure-' + UI.today()) || {}, date = m.date || UI.today();
    UI.sheet(m.id ? T('Edit measurements') : T('Add measurements'), `<form id="mform" novalidate>${field(T('Date'), 'm-date', `type="date" max="${UI.today()}"`, date)}<div class="two">${PARTS.map(([k, n]) => field(n, 'm-' + k, num, m[k] ? UI.inp(Math.round(len(m[k]) * 10) / 10) : '', unit(), HOW[k])).join('')}</div><p class="note">${T('Fill in only what you measured. Same time of day and the same side each time gives the fairest comparison.')}</p><footer>${m.id ? `<button type="button" class="btn quiet" data-act="m-del" data-id="${esc(m.id)}">${icon('trash')}${T('Delete')}</button>` : ''}<button class="btn main">${T('Save')}</button></footer></form>`);
    $('#mform').onsubmit = async e => {
      e.preventDefault(); const r = {}, d = $('#m-date').value; if (!d || d > UI.today()) return invalid('m-date', T('Choose today or an earlier date.'));
      for (const [k] of PARTS) { const v = read($('#m-' + k).value); if (v === null) continue; const cm = lenIn(v); if (!(cm >= 10 && cm <= 250)) return invalid('m-' + k, T('Check this number and the unit ({0}).', unit())); r[k] = Math.round(cm * 10) / 10; }
      if (!Object.keys(r).length) return invalid('m-waist', T('Add at least one measurement.')); UI.close(); if (m.id && m.date !== d) await Store.remove(m.id); await Store.put({ id: 'measure-' + d, kind: 'measure', date: d, ...r }); UI.toast(T('Measurements saved'));
    };
  }

  /* ---------- photos ---------- */
  const POSE = [['front', T('From the front')], ['side', T('From the side')], ['back', T('From behind')]]; let shown = false, urls = [], cache = [], cmp = null;
  const url = p => { const u = URL.createObjectURL(p.blob); urls.push(u); return u; };
  const photoBox = () => `<section><header class="head"><h2>${T('Photos')}</h2><button class="btn quiet edge" data-act="ph-add">${T('Add')}</button></header><div id="photos" class="${shown ? 'shown' : ''}"><p class="lead">${T('Opening your photos')}</p></div></section>`;
  async function drawPhotos() {
    const box = $('#photos'); if (!box) return; urls.forEach(URL.revokeObjectURL); urls = []; cache = await Store.photos.all(); if (!box.isConnected) return;
    if (!cache.length) { box.innerHTML = `<div class="empty"><p>${T('Same place, same light, same pose, about once a month. Photos stay on this device and are left out of the normal backup.')}</p><button class="btn quiet edge" data-act="ph-add">${T('Add a photo')}</button></div>`; return; }
    const pairs = POSE.filter(([k]) => cache.filter(p => p.pose === k).length > 1);
    box.innerHTML = `<div class="btns"><button class="btn quiet edge" data-act="ph-show">${icon(shown ? 'close' : 'you')}${shown ? T('Hide photos') : T('Show photos')}</button>${pairs.length ? `<button class="btn quiet edge" data-act="ph-compare">${icon('compare')}${T('Compare')}</button>` : ''}</div><div class="pgrid">${cache.map(p => `<button data-act="ph-open" data-id="${esc(p.id)}"><img src="${url(p)}" alt="${T('Photo, {0}, {1}', (POSE.find(x => x[0] === p.pose)?.[1] || '').toLowerCase(), UI.fmt(p.date, { day: 'numeric', month: 'long' }))}" loading="lazy"><small>${UI.fmt(p.date, { day: 'numeric', month: 'short', year: '2-digit' })}</small></button>`).join('')}</div>
      <p class="note">${T('Anyone who can open Rota on this device can also show these photos.')} <button class="link" data-act="ph-backup">${T('Save or restore photos')}</button></p>`;
  }
  /* Redrawn through a canvas, which shrinks it and drops the location and camera details */
  async function shrink(file) {
    const im = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return new Promise(ok => c.toBlob(b => ok({ blob: b, w: c.width, h: c.height }), 'image/jpeg', .86));
  }
  function addPhoto() {
    UI.sheet(T('Add a photo'), `<form id="phform" novalidate><label class="drop"><input type="file" id="ph-file" accept="image/*">${icon('up')}<b>${T('Choose or take a photo')}</b></label><div id="ph-prev"></div><fieldset><legend>${T('Pose')}</legend>${UI.choices('ph-pose', POSE, 'front')}</fieldset>${field(T('Date'), 'ph-date', `type="date" max="${UI.today()}"`, UI.today())}<footer><button class="btn main">${T('Save photo')}</button></footer></form>`);
    let ready = null; $('#ph-file').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { ready = await shrink(f); $('#ph-prev').innerHTML = `<img class="prev" src="${url(ready)}" alt="">`; } catch { ready = null; $('#ph-prev').innerHTML = `<p class="care">${T('That file couldn’t be opened as a photo. Try a JPEG or PNG.')}</p>`; } };
    $('#phform').onsubmit = async e => { e.preventDefault(); if (!ready) return invalid('ph-file', T('Choose a photo first.')); const d = $('#ph-date').value; if (!d || d > UI.today()) return invalid('ph-date', T('Choose today or an earlier date.'));
      try { await Store.photos.put([{ id: 'ph-' + Date.now().toString(36), date: d, at: Date.now(), pose: $('[name=ph-pose]:checked').value, ...ready }]); UI.close(); UI.toast(T('Photo saved on this device')); drawPhotos(); } catch { UI.toast(T('That couldn’t be saved. Your device may be out of storage.')); } };
  }
  function openPhoto(id) {
    const p = cache.find(x => x.id === id); if (!p) return; UI.sheet(UI.cap(UI.fmt(p.date, { day: 'numeric', month: 'long', year: 'numeric' })), `<img class="prev" src="${url(p)}" alt=""><footer><button class="btn quiet edge" data-act="ph-del" data-id="${esc(id)}">${icon('trash')}${T('Delete photo')}</button></footer>`);
  }
  function compare(pose) {
    const ok = POSE.filter(([k]) => cache.filter(p => p.pose === k).length > 1); pose = pose || cmp?.pose || ok[0][0]; const l = cache.filter(p => p.pose === pose).slice().reverse(); if (!cmp || cmp.pose !== pose) cmp = { pose, a: l[0].id, b: l[l.length - 1].id };
    const A = l.find(p => p.id === cmp.a) || l[0], B = l.find(p => p.id === cmp.b) || l[l.length - 1], opt = s => l.map(p => `<option value="${esc(p.id)}" ${p.id === s ? 'selected' : ''}>${UI.fmt(p.date, { day: 'numeric', month: 'short', year: 'numeric' })}</option>`).join(''), days = Math.round((UI.day(B.date) - UI.day(A.date)) / 864e5);
    UI.sheet(T('Compare photos'), `${ok.length > 1 ? `<div class="seg-ctl wide">${ok.map(([k, n]) => `<button data-act="ph-pose" data-v="${k}" aria-pressed="${k === pose}">${n}</button>`).join('')}</div>` : ''}<div class="cmp" style="--c:50%;--ar:${(B.w / B.h).toFixed(3)};aspect-ratio:${B.w}/${B.h}"><img src="${url(B)}" alt="${T('After')}"><img class="a" src="${url(A)}" alt="${T('Before')}"><i></i><input type="range" min="0" max="100" value="50" aria-label="${T('Slide between the two photos')}"></div>
      <div class="two"><label class="field"><span>${T('Before')}</span><span class="box"><select id="c-a">${opt(A.id)}</select></span></label><label class="field"><span>${T('After')}</span><span class="box"><select id="c-b">${opt(B.id)}</select></span></label></div><p class="note">${T('{0} days between them.', n0(Math.abs(days)))}</p>`);
    const s = $('.cmp input'); s.oninput = () => s.parentNode.style.setProperty('--c', s.value + '%'); $('#c-a').onchange = e => { cmp.a = e.target.value; compare(pose); }; $('#c-b').onchange = e => { cmp.b = e.target.value; compare(pose); };
  }
  const b64 = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
  function photoBackup() {
    UI.sheet(T('Save or restore photos'), `<p>${T('Photos have a file of their own, so your normal backup stays small and has no pictures in it.')}</p><div class="btns col">${cache.length ? `<button class="btn main" data-act="ph-save">${icon('down')}${T('Save {0} photos to a file', cache.length)}</button>` : ''}<label class="drop"><input type="file" id="ph-in" accept=".json,application/json">${icon('up')}<b>${T('Restore from a photo file')}</b></label></div><p class="note">${T('The file isn’t encrypted. Anyone who opens it can see the photos.')}</p>`);
    $('#ph-in').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); if (j.format !== 'rota-photos' || !Array.isArray(j.photos)) throw 0; const l = []; for (const p of j.photos) { if (typeof p.id !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(p.date) || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.data)) continue; const bin = Uint8Array.from(atob(p.data.split(',')[1]), c => c.charCodeAt(0)); l.push({ id: p.id.slice(0, 40), date: p.date, at: +p.at || 0, pose: POSE.some(x => x[0] === p.pose) ? p.pose : 'front', w: +p.w || 1, h: +p.h || 1, blob: new Blob([bin], { type: 'image/jpeg' }) }); } await Store.photos.put(l); UI.close(); UI.toast(T('{0} photos restored', l.length)); drawPhotos(); } catch { UI.toast(T('That isn’t a Rota photo file.')); } };
  }

  Object.assign(Act, {
    'goal-set': goalSheet, 'goal-clear': async () => { const p = { ...prof() }; p.goalKg = null; UI.close(); await Main.saveProfile(p, true); }, measure: b => measureSheet(b.dataset.id), 'm-part': b => { part = b.dataset.v; Main.draw(); },
    'm-del': async b => { const old = await Store.remove(b.dataset.id); UI.close(); UI.toast(T('Deleted'), T('Undo'), () => { const { deleted, ...r } = old; Store.put(r); }); },
    'ph-add': addPhoto, 'ph-open': b => { if (!shown) { shown = true; $('#photos').classList.add('shown'); drawPhotos(); } else openPhoto(b.dataset.id); }, 'ph-show': () => { shown = !shown; $('#photos').classList.toggle('shown', shown); drawPhotos(); },
    'ph-del': async b => { const p = cache.find(x => x.id === b.dataset.id); await Store.photos.remove(p.id); UI.close(); drawPhotos(); UI.toast(T('Photo deleted'), T('Undo'), async () => { await Store.photos.put([p]); drawPhotos(); }); },
    'ph-compare': () => { cmp = null; compare(); }, 'ph-pose': b => { cmp = null; compare(b.dataset.v); }, 'ph-backup': photoBackup,
    'ph-save': async () => { const photos = []; for (const p of cache) photos.push({ id: p.id, date: p.date, at: p.at, pose: p.pose, w: p.w, h: p.h, data: await b64(p.blob) }); if (await UI.saveFile(`rota-photos-${UI.today()}.json`, JSON.stringify({ format: 'rota-photos', version: 1, photos }), 'application/json')) { UI.close(); UI.toast(T('Photo file saved')); } }
  });
  const view = W => quietBody() ? `<div class="empty"><p>${T('Body numbers and photos are hidden, as you chose. You can change that under More.')}</p></div>` : `<div class="tcols"><div>${goalBox(W)}${measures(W)}</div><div>${photoBox()}</div></div>`;
  return { view, after: drawPhotos, line, quietBody, PARTS, len, unit };
})();
