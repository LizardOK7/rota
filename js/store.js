/* All data lives on this device in IndexedDB. Everything is one kind of record:
   { id, kind, date?, ..., updatedAt, deleted? } which keeps backup and merging simple. */
var Merge = (() => {
  const NUM = 'n', STR = 's', LIST = 'l', BOOL = 'b', MAP = 'm', ITEMS = 'i', SETS = 'x';
  const ITEM = { name: STR, food: STR, grams: NUM, qty: NUM, unit: STR, kcal: NUM, protein: NUM, carbs: NUM, fat: NUM, n: MAP };
  const FIELDS = {
    food: { ...ITEM, meal: STR, at: STR },
    myfood: { name: STR, brand: STR, barcode: STR, serve: NUM, serveName: STR, n: MAP, source: STR, flags: STR, may: STR },
    recipe: { name: STR, servings: NUM, weight: NUM, items: ITEMS, steps: STR },
    meal: { name: STR, items: ITEMS },
    fav: { food: STR },
    plan: { food: STR, name: STR, meal: STR, qty: NUM, left: BOOL, done: BOOL, fixed: BOOL },
    pantry: { food: STR },
    shop: { name: STR, food: STR, got: BOOL },
    water: { at: STR, ml: NUM },
    weight: { at: STR, kg: NUM },
    activity: { type: STR, at: STR, minutes: NUM, effort: STR },
    sleep: { bed: STR, wake: STR },
    habit: { name: STR, order: NUM },
    habitlog: { habit: STR },
    target: { mode: STR, kcal: NUM, protein: NUM, carbs: NUM, fat: NUM, fibre: NUM, waterMl: NUM },
    profile: { name: STR, age: NUM, ageSetOn: STR, sex: STR, heightCm: NUM, weightKg: NUM, bodyFat: NUM, goal: STR, pace: STR,
      activity: STR, goalKg: NUM, experience: STR, days: NUM, equipment: LIST, diet: STR, allergies: LIST, dislikes: STR, country: STR,
      conditions: LIST, injuries: STR, hideNumbers: BOOL, waterGoalMl: NUM, burn: NUM, burnOn: STR },
    /* Training: the plan and current levels, and one record for each finished workout */
    train: { days: NUM, minutes: NUM, weekdays: LIST, skills: LIST, sore: LIST, levels: MAP, best: MAP, since: STR, skipLight: STR, quiet: BOOL },
    workout: { at: STR, minutes: NUM, day: NUM, name: STR, light: BOOL, sets: SETS },
    /* Body, recovery and small extras */
    measure: { waist: NUM, hips: NUM, chest: NUM, arm: NUM, thigh: NUM, neck: NUM },
    checkin: { energy: NUM, sore: NUM, stress: NUM },
    caff: { at: STR, mg: NUM, name: STR },
    supp: { name: STR, dose: STR, when: STR, order: NUM },
    supplog: { supp: STR },
    breath: { at: STR, minutes: NUM, type: STR },
    settings: { bed: STR, units: STR, theme: STR, skin: STR, glassMl: NUM, lookup: STR, motion: STR, lang: STR, people: NUM, view: STR, text: STR }
  };
  const DATE = /^\d{4}-\d\d-\d\d$/, TIME = /^\d\d:\d\d$/;

  /* Keeps only known fields of the right type, so a damaged file can't break the app. */
  function clean(r) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || r.id.length > 120 || !FIELDS[r.kind]) return null;
    if (!Number.isFinite(r.updatedAt)) return null;
    const o = { id: r.id, kind: r.kind, updatedAt: Math.min(r.updatedAt, Date.now()) };
    if (r.date !== undefined) { if (!DATE.test(r.date)) return null; o.date = r.date; }
    if (r.deleted) { o.deleted = true; return o; }
    fill(o, r, FIELDS[r.kind]);
    if (r.kind === 'sleep' && !(o.bed && o.wake)) return null;
    if (r.kind === 'weight' && !(o.kg > 0)) return null;
    if (['recipe', 'meal'].includes(r.kind) && !o.items) o.items = [];
    if (r.kind === 'recipe' && !(o.servings > 0)) o.servings = 1;
    if (r.kind === 'myfood' && !o.n) o.n = {};
    if (r.kind === 'workout' && !(o.sets && o.date)) return null;
    if (r.kind === 'train') { o.levels = o.levels || {}; o.best = o.best || {}; }
    return o;
  }
  function fill(o, r, fields) {
    for (const [k, t] of Object.entries(fields)) {
      const v = r[k];
      if (v === undefined || v === null) continue;
      if (t === NUM && Number.isFinite(v)) o[k] = v;
      if (t === STR && typeof v === 'string') { if (!['at', 'bed', 'wake'].includes(k) || TIME.test(v)) o[k] = v.slice(0, k === 'steps' ? 6000 : 300); }
      if (t === BOOL) o[k] = v === true;
      if (t === LIST && Array.isArray(v)) o[k] = v.filter(x => typeof x === 'string').slice(0, 50).map(x => x.slice(0, 80));
      if (t === MAP && typeof v === 'object') { o[k] = {}; for (const [a, b] of Object.entries(v).slice(0, 60)) if (/^[a-z0-9]{1,8}$/.test(a) && Number.isFinite(b) && b >= 0) o[k][a] = b; }
      if (t === SETS && Array.isArray(v)) o[k] = v.filter(x => x && typeof x.m === 'string' && Number.isFinite(x.v) && x.v >= 0).slice(0, 120).map(x => ({ m: x.m.slice(0, 12), v: Math.min(x.v, 5000), ...(Number.isFinite(x.left) ? { left: x.left } : {}) }));
      if (t === ITEMS && Array.isArray(v)) o[k] = v.filter(x => x && typeof x === 'object').slice(0, 80).map(x => { const y = {}; fill(y, x, ITEM); return y; });
    }
  }

  function parse(text) {
    let j; try { j = JSON.parse(text); } catch { throw Error(T('This isn’t a Rota backup. Choose the file that ends in .json and starts with “rota-backup”.')); }
    if (!j || j.format !== 'rota-backup' || !Array.isArray(j.records)) throw Error(T('This file opens, but it isn’t a Rota backup.'));
    if (j.version > 2) throw Error(T('This backup comes from a newer version of Rota. Update the app here first.'));
    const records = j.records.map(clean).filter(Boolean);
    return { records, skipped: j.records.length - records.length, madeAt: j.madeAt };
  }

  /* Per item, the most recent edit wins. Nothing newer on this device is ever replaced. */
  function plan(localMap, incoming) {
    const out = { add: [], update: [], keep: 0, same: 0 };
    for (const r of incoming) {
      const mine = localMap.get(r.id);
      if (!mine) { if (!r.deleted) out.add.push(r); }
      else if (r.updatedAt > mine.updatedAt) out.update.push(r);
      else if (r.updatedAt < mine.updatedAt) out.keep++;
      else out.same++;
    }
    return out;
  }
  return { clean, parse, plan };
})();

var Store = (() => {
  const map = new Map(); let db = null, memoryOnly = false, onChange = () => {}, chan = null;
  const wrap = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });

  async function open(cb) {
    onChange = cb;
    try {
      const q = indexedDB.open('rota', 2);
      q.onupgradeneeded = () => ['records', 'photos'].forEach(n => q.result.objectStoreNames.contains(n) || q.result.createObjectStore(n, { keyPath: 'id' }));
      db = await wrap(q);
      db.onversionchange = () => db.close();
      await load();
    } catch { memoryOnly = true; }
    try {
      chan = new BroadcastChannel('rota');
      chan.onmessage = async () => { await load(); onChange(true); };
    } catch {}
  }
  async function load() {
    const all = await wrap(db.transaction('records').objectStore('records').getAll());
    map.clear(); all.forEach(r => map.set(r.id, r));
  }
  function write(list) {
    list.forEach(r => map.set(r.id, r));
    if (!db) return Promise.resolve();
    return new Promise((ok, no) => {
      const t = db.transaction('records', 'readwrite'), s = t.objectStore('records');
      list.forEach(r => s.put(r));
      t.oncomplete = () => { chan && chan.postMessage(1); ok(); };
      t.onerror = t.onabort = () => no(t.error);
    });
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  async function put(r) {
    const o = { ...r, id: r.id || uid(), updatedAt: Date.now() };
    for (const k in o) if (o[k] === undefined || o[k] === null || o[k] === '') delete o[k];
    try { await write([o]); } catch { UI.toast(T('That couldn’t be saved. Your device may be out of storage.')); }
    onChange(); return o;
  }
  async function remove(id) {
    const old = map.get(id); if (!old) return;
    const o = { id, kind: old.kind, updatedAt: Date.now(), deleted: true }; if (old.date) o.date = old.date;
    await write([o]); onChange(); return old;
  }
  const get = id => { const r = map.get(id); return r && !r.deleted ? r : null; };
  const all = kind => [...map.values()].filter(r => r.kind === kind && !r.deleted);
  const on = (kind, date) => all(kind).filter(r => r.date === date);
  const backup = () => JSON.stringify({ format: 'rota-backup', version: 2, madeAt: new Date().toISOString(), records: [...map.values()] });
  async function apply(p) { await write([...p.add, ...p.update]); onChange(); }
  async function erase() {
    map.clear();
    if (db) await new Promise(ok => { const t = db.transaction(['records', 'photos'], 'readwrite'); t.objectStore('records').clear(); t.objectStore('photos').clear(); t.oncomplete = ok; });
    chan && chan.postMessage(1);
  }
  /* Photos are kept apart from everything else. They never go into the normal backup. */
  const photos = {
    all: async () => db ? (await wrap(db.transaction('photos').objectStore('photos').getAll())).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at) : [],
    put: list => new Promise((ok, no) => { if (!db) return no(Error('no storage')); const t = db.transaction('photos', 'readwrite'); list.forEach(p => t.objectStore('photos').put(p)); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }),
    remove: id => new Promise((ok, no) => { const t = db.transaction('photos', 'readwrite'); t.objectStore('photos').delete(id); t.oncomplete = ok; t.onerror = () => no(t.error); })
  };
  /* Small per-device notes that shouldn't travel in a backup */
  const local = {
    get(k) { try { return JSON.parse(localStorage.getItem('rota.' + k)); } catch { return null; } },
    set(k, v) { try { v === null ? localStorage.removeItem('rota.' + k) : localStorage.setItem('rota.' + k, JSON.stringify(v)); } catch {} }
  };
  return { photos, open, put, remove, get, all, on, backup, apply, erase, local, map, get memoryOnly() { return memoryOnly; }, get size() { return map.size; } };
})();
if (typeof module !== 'undefined') module.exports = Merge;
