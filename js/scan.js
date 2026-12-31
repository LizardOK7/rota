/* Barcodes: reads them with the camera or a photo, then checks your own foods first and Open Food Facts second. */
var Scan = (() => {
  const { $, esc, icon } = UI; let stream = null;
  const preview = () => !!window.claude?.use;
  const same = (a, b) => a && b && a.replace(/^0+/, '') === b.replace(/^0+/, '');
  /* Checks the last digit, so a misread never brings up the wrong food */
  function valid(c) { if (!/^(\d{8}|\d{12,14})$/.test(c)) return false; const d = [...c].map(Number), k = d.pop(); return (10 - d.reverse().reduce((s, x, i) => s + x * (i % 2 ? 1 : 3), 0) % 10) % 10 === k; }

  let engine = null;
  function reader() {
    return engine = engine || (async () => {
      if ('BarcodeDetector' in window) try { const f = await BarcodeDetector.getSupportedFormats(); if (f.includes('ean_13')) { const d = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'].filter(x => f.includes(x)) }); return async src => (await d.detect(src)).map(x => x.rawValue); } } catch {}
      await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/zxing-reader.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
      ZXingWASM.prepareZXingModule({ overrides: { locateFile: p => 'lib/' + p } });
      const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
      return async src => { const w = src.videoWidth || src.width, h = src.videoHeight || src.height, k = Math.min(1, 1280 / w); c.width = w * k; c.height = h * k; x.drawImage(src, 0, 0, c.width, c.height); return (await ZXingWASM.readBarcodes(x.getImageData(0, 0, c.width, c.height), { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 })).map(r => r.text); };
    })().catch(e => { engine = null; throw e; });
  }
  const stop = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };

  function screen() {
    UI.sheet(T('Scan a barcode'), `${preview() ? `<p class="care">${T('The camera and online lookup are blocked in this preview. They work once Rota has its own web address. Here you can still read a barcode from a photo or type the number.')}</p>` : `<div class="cam"><video id="cam" playsinline muted></video><i></i><p id="cam-msg" role="status">${T('Starting the camera')}</p></div>`}
      <label class="drop small"><input type="file" id="s-file" accept="image/*">${icon('scan')}<b>${T('Use a photo instead')}</b></label>
      <form id="s-form" class="inline" novalidate>${UI.field(T('Or type the number'), 's-code', 'inputmode="numeric" maxlength="14"')}<button class="btn main">${T('Find')}</button></form><div id="s-out" role="status"></div>`, stop, true);
    $('#s-form').onsubmit = e => { e.preventDefault(); const c = $('#s-code').value.replace(/\D/g, ''); if (!valid(c)) return UI.invalid('s-code', T('Check the digits. The last one doesn’t match the rest.')); found(c); };
    $('#s-file').onchange = async e => { const f = e.target.files[0], out = $('#s-out'); if (!f) return; out.innerHTML = `<p>${T('Reading the photo')}</p>`; try { const b = await createImageBitmap(f), r = (await (await reader())(b)).find(valid); r ? found(r) : out.innerHTML = `<p class="care">${T('No barcode found in that photo. Get closer, keep it flat and avoid glare.')}</p>`; } catch { out.innerHTML = `<p class="care">${T('The photo couldn’t be read here. Type the number instead.')}</p>`; } };
    if (!preview()) camera();
  }
  async function camera() {
    const v = $('#cam'), msg = t => { const m = $('#cam-msg'); if (m) m.textContent = t; };
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error('none');
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (!v.isConnected) return st.getTracks().forEach(t => t.stop());
      stream = st; v.srcObject = st; await v.play(); msg(T('Hold the barcode inside the frame')); const read = await reader();
      let last = '';
      while (stream === st && v.isConnected) {
        const c = (await read(v).catch(() => [])).find(valid);
        if (c && c === last) { navigator.vibrate?.(40); stop(); return found(c); }   /* two matching reads in a row */
        last = c || ''; await new Promise(r => setTimeout(r, 120));
      }
      if (stream === st) stop();
    } catch (e) { stop(); msg(e.name === 'NotAllowedError' ? T('Camera access is off. Allow it in your browser’s site settings, or use a photo.') : T('No camera is available here. Use a photo or type the number.')); }
  }

  function found(code) {
    stop(); const own = Store.all('myfood').find(f => same(f.barcode, code));
    if (own) return Eat.swap(() => Eat.detail(Foods.find(own.id)));
    const blank = note => Eat.swap(() => Eat.foodForm({ barcode: code }, note));
    if (preview()) return blank(T('This barcode isn’t in your foods. Copy the numbers from the label once, and next time a scan will find it.'));
    const ok = Store.get('settings')?.lookup;
    if (ok === 'yes') return look(code, blank);
    if (ok === 'no') return blank(T('This barcode isn’t in your foods yet. Copy the numbers from the label once, and next time a scan will find it.'));
    Eat.swap(() => { UI.sheet(T('Look it up online?'), `<p>${T('This barcode isn’t in your foods. Open Food Facts is a free public database that may have it.')}</p><p>${T('Only the barcode number is sent, never your profile or diary. As with any website, they can see your internet address.')}</p><div class="btns col"><button class="btn main" id="l-yes">${T('Look it up, and remember this')}</button><button class="btn quiet edge" id="l-no">${T('Never look things up online')}</button></div><p class="note">${T('You can change this under More.')}</p>`, null, true);
      const set = v => Store.put({ units: 'metric', ...(Store.get('settings') || {}), id: 'settings', kind: 'settings', lookup: v });
      $('#l-yes').onclick = async () => { await set('yes'); look(code, blank); }; $('#l-no').onclick = async () => { await set('no'); found(code); }; });
  }

  /* Open Food Facts gives grams for everything; our vitamins and minerals use mg or µg. */
  const MAP = { 'energy-kcal': ['kcal', 1], proteins: ['protein', 1], carbohydrates: ['carbs', 1], fat: ['fat', 1], fiber: ['fibre', 1], sugars: ['sugar', 1], 'saturated-fat': ['sat', 1], sodium: ['na', 1e3], 'vitamin-a': ['a', 1e6], 'vitamin-c': ['c', 1e3], 'vitamin-d': ['d', 1e6], 'vitamin-e': ['e', 1e3], 'vitamin-k': ['k', 1e6], 'vitamin-b1': ['b1', 1e3], 'vitamin-b2': ['b2', 1e3], 'vitamin-pp': ['b3', 1e3], 'pantothenic-acid': ['b5', 1e3], 'vitamin-b6': ['b6', 1e3], 'vitamin-b9': ['fol', 1e6], 'vitamin-b12': ['b12', 1e6], calcium: ['ca', 1e3], iron: ['fe', 1e3], magnesium: ['mg', 1e3], phosphorus: ['ph', 1e3], potassium: ['pot', 1e3], zinc: ['zn', 1e3], copper: ['cu', 1e3], manganese: ['mn', 1e3], selenium: ['se', 1e6], caffeine: ['caf', 1e3], 'alpha-linolenic-acid': ['ala', 1] };
  const ALLERGEN = { 'en:milk': 'm', 'en:gluten': 'g', 'en:eggs': 'e', 'en:fish': 'f', 'en:crustaceans': 'c', 'en:molluscs': 'c', 'en:nuts': 'n', 'en:peanuts': 'p', 'en:soybeans': 's', 'en:sesame-seeds': 'q', 'en:lupin': 'l' };
  function convert(p, code) {
    const n = {}, s = p.nutriments || {}; for (const k in MAP) { const v = parseFloat(s[k + '_100g']); if (Number.isFinite(v) && v >= 0) n[MAP[k][0]] = +(v * MAP[k][1]).toPrecision(5); }
    if (n.kcal == null) { const kj = parseFloat(s['energy-kj_100g'] ?? s.energy_100g); if (Number.isFinite(kj)) n.kcal = Math.round(kj / 4.184); }
    if (n.na == null) { const salt = parseFloat(s.salt_100g); if (Number.isFinite(salt)) n.na = salt * 400; }
    const serve = parseFloat(p.serving_quantity), tag = l => [...new Set((l || []).map(x => ALLERGEN[x] || ''))].join(''), an = p.ingredients_analysis_tags || [];
    const flags = tag(p.allergens_tags) + (an.includes('en:non-vegetarian') && !/[fc]/.test(tag(p.allergens_tags)) ? 'M' : an.includes('en:non-vegan') || an.includes('en:non-vegetarian') ? 'v' : ''), may = tag(p.traces_tags);
    return { name: String(p.product_name || p.generic_name || '').slice(0, 80), brand: String(p.brands || '').split(',')[0].trim().slice(0, 60), barcode: code, serve: serve > 0 && serve <= 5000 ? serve : undefined, n, source: 'Open Food Facts', ...(flags ? { flags } : {}), ...(may ? { may } : {}) };
  }
  async function look(code, blank) {
    Eat.swap(() => UI.sheet(T('Looking it up'), `<div class="skeleton">${'<i></i>'.repeat(5)}</div>`, null, true));
    const quit = new AbortController(), t = setTimeout(() => quit.abort(), 9000);
    try {
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,generic_name,brands,serving_quantity,nutriments,allergens_tags,traces_tags,ingredients_analysis_tags`, { signal: quit.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); clearTimeout(t);
      if (!$('#sheet .skeleton')) return;
      if (r.status === 404) return blank(T('Open Food Facts doesn’t have this product. Copy the numbers from the label once, and next time a scan will find it.'));
      const j = await r.json(); if (!$('#sheet .skeleton')) return;
      if (!j.product || j.status === 0) return blank(T('Open Food Facts doesn’t have this product. Copy the numbers from the label once, and next time a scan will find it.'));
      const f = convert(j.product, code); Eat.swap(() => Eat.foodForm(f, Object.keys(f.n).length ? T('Found on Open Food Facts, which anyone can edit. Compare these numbers with the label before you save.') : T('The product was found, but without nutrition numbers. Copy them from the label.')));
    } catch { clearTimeout(t); if ($('#sheet .skeleton')) blank(T('The lookup didn’t work. You may be offline. You can fill in the label by hand.')); }
  }
  Object.assign(Act, { scan: () => Eat.go(screen) });
  return { valid, convert, reader };
})();
