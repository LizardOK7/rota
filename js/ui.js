/* Shared helpers: dates, units, icons, sheets, messages. */
var UI = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const calm = () => document.documentElement.dataset.calm !== undefined || matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Dates are always the person's local day */
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const today = () => iso(new Date());
  const shift = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
  const time = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const fmt = (s, o) => day(s).toLocaleDateString(LOC, o);
  const dayName = s => s === today() ? T('Today') : s === shift(today(), -1) ? T('Yesterday') : cap(fmt(s, { weekday: 'long' }));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  /* A number for an input box: no thousands mark, and a decimal comma in Swedish */
  const inp = (v, d = 1) => v == null || v === '' ? '' : String(+(+v).toFixed(d)).replace('.', LANG === 'sv' ? ',' : '.');
  const n0 = v => Math.round(v || 0).toLocaleString(LOC);
  const n1 = v => (Math.round(v * 10) / 10).toLocaleString(LOC, { maximumFractionDigits: 1 });

  /* Units. Everything is stored in metric and converted for display. */
  const imp = () => Store.get('settings')?.units === 'imperial';
  const U = {
    get kg() { return imp() ? 'lb' : 'kg'; }, get vol() { return imp() ? 'fl oz' : 'ml'; },
    w: kg => imp() ? kg * 2.20462 : kg, wIn: v => imp() ? v / 2.20462 : v,
    v: ml => imp() ? ml / 29.5735 : ml, vIn: v => imp() ? v * 29.5735 : v,
    weight: kg => `${n1(U.w(kg))} ${U.kg}`,
    volume: ml => imp() ? `${n0(ml / 29.5735)} fl oz` : ml >= 1000 ? `${(ml / 1000).toLocaleString(LOC, { maximumFractionDigits: 2 })} L` : `${n0(ml)} ml`,
    get imperial() { return imp(); }
  };

  const P = {
    today: '<g class="spin"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v3M20.5 12h-3M12 20.5v-3M3.5 12h3"/></g><path d="M12 12l2.6-3.4"/>',
    targets: '<circle cx="12" cy="12" r="8.5"/><circle class="pop" cx="12" cy="12" r="4"/><path class="fly" d="M12 12l8-8"/>',
    progress: '<path d="M4 20h16"/><path class="draw" pathLength="1" d="M4 15l5-5 4 3 7-8"/>',
    you: '<circle class="nod" cx="12" cy="8.2" r="3.9"/><path d="M4.5 20c.8-3.9 3.7-5.8 7.5-5.8s6.7 1.9 7.5 5.8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', check: '<path class="draw" pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/>',
    left: '<path d="M14.5 5.5L8 12l6.5 6.5"/>', right: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
    food: '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0zM8 21h8"/><path class="steam" d="M9 8c0-1.5 1.2-1.5 1.2-3M13.5 8c0-1.5 1.2-1.5 1.2-3"/>',
    water: '<path d="M12 3.5c3.3 4 6 6.9 6 10.5a6 6 0 0 1-12 0c0-3.6 2.7-6.5 6-10.5z"/><path class="slosh" d="M8 14.5c1.3-1 2.7-1 4 0s2.7 1 4 0"/>',
    weight: '<rect x="4" y="4.5" width="16" height="15.5" rx="3.5"/><path d="M8 10.5a5 5 0 0 1 8 0z"/><path class="needle" d="M12 10.5l1.5-2.3"/>',
    activity: '<g class="lift"><path d="M8 12h8M5.5 7.5v9M8 6v12M16 6v12M18.5 7.5v9M3 10.5v3M21 10.5v3"/></g>',
    sleep: '<path class="rock" d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>', down: '<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M4.5 20h15"/>', up: '<path d="M12 15.5v-11M7.5 9L12 4.5 16.5 9M4.5 20h15"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>'
  };
  Object.assign(P, {
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17"/>',
    plan: '<path d="M5 6.5h14v13H5zM5 10.500h14M9 4v4M15 4v4"/><path class="draw" pathLength="1" d="M9 15l2 2 4-4"/>', shop: '<g class="rock"><path d="M5 9h14l-1.5 10h-11zM9 9l2-5M15 9l-2-5"/><path d="M10 13v3M14 13v3"/></g>', clock: '<circle cx="12" cy="12" r="8.5"/><path class="turn" d="M12 7.500V12l3 2"/>', swap: '<g class="turn"><path d="M5 9.500h12l-3-3.500M19 14.500H7l3 3.5"/></g>', wand: '<path class="hop" d="M5 19L15 9M13.5 7.500l3 3M18 4v3M16.5 5.500h3M7 6v2M6 7h2M18 14v2M17 15h2"/>', cook: '<path d="M5 11h14v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM3 11h18"/><path class="steam" d="M9 8c0-1.5 1.2-1.5 1.2-3M13.5 8c0-1.5 1.2-1.5 1.2-3"/>', home: '<path d="M4.5 11L12 4.5 19.5 11M6.5 9.500V19h11V9.5"/>',
    leaf: '<g class="leafy"><path d="M5 19C5 9.5 11 5 19 5c0 8.5-4.5 14-14 14z"/><path d="M5 19l8-8"/></g>',
    best: '<path class="pop" d="M12 3.500l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/>', star: '<path class="fillable" d="M12 3.500l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/>',
    scan: '<path d="M4 8V5.500A1.5 1.5 0 0 1 5.5 4H8M16 4h2.500A1.5 1.5 0 0 1 20 5.500V8M20 16v2.500a1.5 1.5 0 0 1-1.5 1.500H16M8 20H5.500A1.5 1.5 0 0 1 4 18.500V16"/><path class="hop" d="M8 8.500v7M11 8.500v7M13.5 8.500v7M16 8.500v7"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.5 15.500L20 20"/>', filter: '<path d="M4 7h16M7 12h10M10 17h4"/>', compare: '<path d="M8 4v16M16 4v16"/><path class="hop" d="M4.5 9h7M12.5 15h7"/>',
    recipe: '<path d="M5 5.500C7.5 4 10 4.3 12 6c2-1.7 4.5-2 7-.5V18.500c-2.5-1.5-5-1.2-7 .5-2-1.7-4.5-2-7-.5z"/><path class="hop" d="M12 6v13"/>', bolt: '<path class="hop" d="M13 3.500L5.5 13.500H12l-1 7 7.5-10H12z"/>',
    palette: '<g class="turn"><path d="M12 3.500a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.800h1.700c2 0 3.3-1.5 3.3-3.7 0-4.7-3.8-8.3-8.5-8.300z"/><path d="M7.5 12h.01M9.5 8h.01M14.5 8h.01"/></g>', edit: '<path class="hop" d="M5 19l1-4L16 5l3 3L9 18z"/>', more: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>',
    breakfast: '<path d="M3.5 18.500h17"/><path class="rise" d="M7 18.500a5 5 0 0 1 10 0"/><path class="rise" d="M12 7v2.500M5.6 11.200l1.7 1.500M18.4 11.200l-1.7 1.5"/>',
    lunch: '<circle cx="12" cy="12" r="4"/><g class="rays"><path d="M12 3.500v2M12 18.500v2M3.5 12h2M18.5 12h2M6 6l1.4 1.400M16.6 16.600L18 18M18 6l-1.4 1.400M7.4 16.600L6 18"/></g>',
    dinner: '<path d="M3.5 11.500h17a8.5 8.5 0 0 1-17 0zM8 21h8"/><path class="steam" d="M9 8c0-1.5 1.2-1.5 1.2-3M13.5 8c0-1.5 1.2-1.5 1.2-3"/>',
    snack: '<g class="rise"><path d="M12 8.500c-2-2-7-1.5-7 4 0 4 2.5 8 5 8 .9 0 1.2-.5 2-.5s1.1.5 2 .5c2.5 0 5-4 5-8 0-5.5-5-6-7-4z"/><path d="M12 8.500c0-2 .8-3.5 2.5-4.5"/></g>',
    /* Food groups */
    F: '<path d="M12 8.500c-2-2-7-1.5-7 4 0 4 2.5 8 5 8 .9 0 1.2-.5 2-.5s1.1.5 2 .5c2.5 0 5-4 5-8 0-5.5-5-6-7-4z"/><path class="leafy" d="M12 8.500c0-2 .8-3.5 2.5-4.5"/>',
    B: '<g class="hop"><circle cx="8" cy="15.5" r="4"/><circle cx="16" cy="15.5" r="4"/><circle cx="12" cy="9.5" r="4"/></g><path d="M12 5.500c0-1 .8-2 2-2.5"/>',
    V: '<path class="leafy" d="M6.5 13.500a3.5 3.5 0 0 1 .5-6.8 5 5 0 0 1 9.8 0 3.5 3.5 0 0 1 .7 6.800z"/><path d="M10 13.500v3.500c0 2 4 2 4 0v-3.5"/>',
    L: '<g class="leafy"><path d="M5 19C5 9.5 11 5 19 5c0 8.5-4.5 14-14 14z"/><path d="M5 19l8-8"/></g>',
    R: '<path d="M15 9c2 2-2.5 7-11 11 4-8.5 9-13 11-11z"/><path class="leafy" d="M15 9c0-2.5 1-4 3-5M15 9c2.5 0 4-1 5-3"/><path d="M10 11.500l1.5 1.500M8 15.500l1 1"/>',
    U: '<path class="hop" d="M4 12c0-4.5 3.5-8 8-8s8 3.5 8 8z"/><path d="M9.5 12v5.500c0 3 5 3 5 0V12"/>',
    G: '<path d="M3.5 12h17a8.5 8.5 0 0 1-17 0z"/><path class="hop" d="M6.5 12c.5-3 2.5-4.5 5.5-4.500s5 1.5 5.5 4.5"/>',
    C: '<path class="hop" d="M6.5 11a3.2 3.2 0 0 1 .5-6h10a3.2 3.2 0 0 1 .5 6V19h-11z"/><path d="M10 15h4"/>',
    P: '<path class="hop" d="M6.5 5.500c4-2.5 5.5 1.5 7 3.500s6 1.5 5 5.5-7 6-11.5 2S2.5 8 6.5 5.500z"/><path d="M8 8.500c-1 2 0 4.5 2 6"/>',
    N: '<path d="M4.5 10.500C4.5 7 7.5 5.5 12 5.500s7.5 1.5 7.5 5z"/><path class="hop" d="M6 10.500c0 5 2.5 7.5 6 10 3.5-2.5 6-5 6-10M12 5.500v-2"/>',
    S: '<g class="hop"><path d="M8 5c2.5 2.5 2.5 5.5 0 7-2.5-1.5-2.5-4.5 0-7zM16 5c2.5 2.5 2.5 5.5 0 7-2.5-1.5-2.5-4.5 0-7zM12 13c2.5 2.5 2.5 5.5 0 7-2.5-1.5-2.5-4.5 0-7z"/></g>',
    M: '<path class="hop" d="M5 10c1-4 6-6 10-5s5.5 5 4 8.5-4 3-6 3.5-3 2.5-5.5 2.500S4 15 5 10z"/><circle cx="14" cy="9.5" r="2"/>',
    O: '<path class="hop" d="M10 14c-2-4 0-9.5 5-9.500s6.5 5 4 8.5-6 3-9 1z"/><path d="M10 14l-4 4M6 18c-1.5-1-3 .5-2 1.7.7.8 1.5.6 1.5.600s-.1 1 .7 1.200C7.5 22 8 19.5 6 18z"/>',
    H: '<g class="hop"><path d="M3.5 12c3-4.5 8-6 12.5-2.800L20.5 6v12L16 14.800C11.5 18 6.5 16.5 3.5 12z"/><path d="M7.5 11.500h.01"/></g>',
    X: '<path class="hop" d="M12 19.500L4 11c1-4.5 4.5-6.5 8-6.500s7 2 8 6.500z"/><path d="M12 19.500V5M12 19.500L7.5 6M12 19.500L16.5 6M9.5 20.500h5"/>',
    E: '<path class="hop" d="M12 3.500c3.5 0 6.3 5.5 6.3 10a6.3 6.3 0 0 1-12.6 0c0-4.5 2.8-10 6.3-10z"/><circle cx="12" cy="13.5" r="2.5"/>',
    D: '<path d="M7 4h10l-1 16.500H8z"/><path class="slosh" d="M7.5 10c1.5-1 3-1 4.5 0s3 1 4.5 0"/>', K: '<path class="hop" d="M3.5 14L14 5.500c4 0 6.5 3 6.5 8.500v5h-17z"/><path d="M3.5 14h17M9 17h.01M14 16.500h.01"/>',
    T: '<path class="hop" d="M4.5 8.500L12 5l7.5 3.500v7L12 19l-7.5-3.500z"/><path d="M4.5 8.500L12 12l7.5-3.500M12 12v7"/>', A: '<path d="M10 3.500h4M10.5 3.500V8L8 11.500v9h8v-9L13.5 8V3.5"/><path class="slosh" d="M8 15c1.3-1 2.7-1 4 0s2.7 1 4 0"/>',
    W: '<path d="M5 8.500h11.500V15a5 5 0 0 1-5 5h-1.500a5 5 0 0 1-5-5zM16.5 10h1.500a2.5 2.5 0 0 1 0 5.500h-1.5"/><path class="steam" d="M9 5.500c0-1 .8-1 .8-2M12.5 5.500c0-1 .8-1 .8-2"/>',
    Z: '<g class="turn"><path d="M20 12.500A8.2 8.2 0 1 1 11.5 4c0 2 1.5 3.2 3.2 3 0 2.3 1.8 3.7 3.5 3.2.3 1.2 1 2 1.8 2.300z"/><path d="M9 10h.01M8.5 15h.01M13 13h.01M14 17h.01"/></g>',
    Y: '<path d="M7.5 8.500h9c1.5 1.5 2 3 2 5v4a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3v-4c0-2 .5-3.5 2-5z"/><path class="hop" d="M7 4.500h10v4H7z"/>', J: '<circle cx="12" cy="12" r="8.5"/><circle class="pop" cx="12" cy="12" r="4.5"/>'
  });
  Object.assign(P, { train: '<g class="hop"><circle cx="17.5" cy="7.5" r="2.3"/><path d="M4 17.500l5-3.500 6-2.500M12.5 12.500l1 5h2.500"/></g><path d="M3 20.500h18"/>', sound: '<path d="M4.5 9.500v5h3.500l4.500 4v-13l-4.500 4z"/><path class="pop" d="M16 9.500a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/>', mute: '<path d="M4.5 9.500v5h3.500l4.500 4v-13l-4.500 4zM16 9.500l5 5M21 9.500l-5 5"/>' });
  Object.assign(P, { help: '<circle cx="12" cy="12" r="9"/><path class="pop" d="M9.500 9.600a2.600 2.600 0 1 1 3.700 2.300c-.8.4-1.200.9-1.200 1.900M12 17h.01"/>', text: '<path d="M3.500 18.500L8.500 6l5 12.500M5.300 14h6.400"/><path class="pop" d="M20.500 18.500v-7M20.500 15a2.900 3.400 0 1 1-5.800 0 2.900 3.400 0 0 1 5.800 0"/>', menu: '<path d="M4 6.500h16M4 12h16M4 17.500h16"/>', learn: P.recipe, wind: '<path class="slosh" d="M3.500 9h10a2.800 2.800 0 1 0-2.700-3.500M3.500 13h14a2.800 2.800 0 1 1-2.700 3.500M3.500 17h6.500"/>', pill: '<g class="rock"><path d="M10.500 19.500a4.200 4.200 0 0 1-6-6l8-8a4.200 4.200 0 0 1 6 6z"/><path d="M8.500 9.500l6 6"/></g>' });
  const icon = (n, c = '') => `<svg class="i i-${n} ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

  /* Sheets: slide up on a phone, centre on a PC. The browser's own dialog handles focus and Escape. */
  let sheetDone = null, sheetDir = 0;
  /* Moves the next sheet screen in from the right (1) or left (-1) */
  const turn = d => sheetDir = d;
  /* back: true uses the food screens' own history, or pass a function that redraws the previous screen */
  let backFn = null;
  function sheet(title, body, onClose, back) {
    backFn = typeof back === 'function' ? back : null;
    const s = $('#sheet');
    const msg = $('#toast'), inside = s.contains(msg); if (inside) document.body.append(msg);
    s.innerHTML = `<div class="sheet-in"><header data-drag><i class="grab"></i>${back ? `<button type="button" class="round back" data-act="back" aria-label="${T('Back')}">${icon('left')}</button>` : ''}<h2 id="sheet-title">${esc(title)}</h2><button class="round closer" data-act="close" aria-label="${T('Close')}">${icon('close')}</button></header>${body}</div>`;
    s.style.transform = ''; sheetDone = onClose || null;
    if (sheetDir && s.open && !calm()) s.firstChild.animate([{ opacity: 0, transform: `translateX(${sheetDir * 36}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
    sheetDir = 0; s.classList.remove('out');
    if (inside) s.append(msg);
    if (!s.open) { s.showModal(); }
    s.scrollTop = 0; slide(s);
  }
  function close() {
    const s = $('#sheet'); if (!s.open) return;
    const end = () => { if (s.contains($('#toast'))) document.body.append($('#toast')); s.close(); s.classList.remove('out'); const f = sheetDone; sheetDone = null; f && f(); };
    if (calm()) return end();
    s.classList.add('out'); setTimeout(end, 170);
  }
  document.addEventListener('DOMContentLoaded', () => {
    const s = $('#sheet');
    s.addEventListener('click', e => { if (e.target === s) close(); });
    /* Pull the top of a sheet down to close it */
    let y0 = null, dy = 0, t0 = 0;
    s.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || innerWidth > 699 || !e.target.closest('[data-drag]') || e.target.closest('button,input,a')) return; y0 = e.clientY; dy = 0; t0 = e.timeStamp; s.setPointerCapture(e.pointerId); s.style.transition = 'none'; });
    s.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); s.style.transform = `translateY(${dy}px)`; });
    const up = e => { if (y0 === null) return; const fast = dy / Math.max(1, e.timeStamp - t0) > .6; y0 = null; s.style.transition = 'transform .28s cubic-bezier(.2,.8,.2,1)';
      if (dy > 130 || (fast && dy > 30)) { s.style.transform = 'translateY(100%)'; setTimeout(() => { s.style.cssText = ''; if (s.contains($('#toast'))) document.body.append($('#toast')); s.close(); const f = sheetDone; sheetDone = null; f && f(); }, calm() ? 0 : 210); } else { s.style.transform = ''; setTimeout(() => s.style.transition = '', 300); } };
    s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
    s.addEventListener('cancel', e => { e.preventDefault(); close(); });
  });

  let tt;
  function toast(text, label, fn) {
    const t = $('#toast'); clearTimeout(tt);
    /* A modal dialog sits above everything, so the message moves inside it while one is open. */
    ($('#sheet').open && !$('#sheet').classList.contains('out') ? $('#sheet') : $('#player')?.open ? $('#player') : document.body).append(t);
    t.innerHTML = `<span>${esc(text)}</span>${label ? `<button>${esc(label)}</button>` : ''}`;
    if (label) t.lastChild.onclick = () => { t.className = ''; fn(); };
    requestAnimationFrame(() => t.className = 'on');
    tt = setTimeout(() => t.className = '', label ? 6500 : 3500);
  }

  /* Numbers count from their last value */
  const seen = {};
  function count(root) {
    root.querySelectorAll('[data-n]').forEach(el => {
      const k = el.dataset.k, to = +el.dataset.n, from = seen[k] ?? 0; seen[k] = to;
      if (from === to || calm() || document.hidden) { el.textContent = n0(to); return; }
      const t0 = performance.now();
      const step = t => { const x = Math.min(1, (t - t0) / 650), e = 1 - (1 - x) ** 4; el.textContent = n0(from + (to - from) * e); if (x < 1 && el.isConnected) requestAnimationFrame(step); };
      el.textContent = n0(from); requestAnimationFrame(step);
    });
  }

  /* Glides the marker behind whichever option is chosen, starting from where it last was */
  const spots = {};
  function slide(root) {
    root.querySelectorAll('[data-slide]').forEach(b => {
      const k = b.dataset.slide, a = b.querySelector(':scope > [aria-pressed=true], :scope > [aria-current]');
      let m = b.querySelector(':scope > .ind'); if (!m) { m = document.createElement('i'); m.className = 'ind'; b.prepend(m); }
      const put = p => { m.style.setProperty('--x', p[0] + 'px'); m.style.setProperty('--y', p[1] + 'px'); m.style.setProperty('--w', p[2] + 'px'); m.style.setProperty('--ht', p[3] + 'px'); };
      if (!a || !a.offsetWidth) { m.style.opacity = 0; return; }
      const to = [a.offsetLeft, a.offsetTop, a.offsetWidth, a.offsetHeight]; m.style.opacity = 1;
      const old = spots[k]; put(to); spots[k] = to; if (old && !calm()) { m.style.transition = 'none'; put(old); m.offsetWidth; m.style.transition = ''; put(to); }
    });
  }
  /* Form pieces */
  const choices = (name, opts, val, multi) => `<div class="choices ${opts.some(o => o[2]) ? 'tall' : ''}" role="group">${opts.map(([v, l, h]) =>
    `<label><input type="${multi ? 'checkbox' : 'radio'}" name="${name}" value="${esc(v)}" id="${name}-${esc(v)}" ${(multi ? (val || []).includes(v) : val === v) ? 'checked' : ''}><span><b>${esc(l)}</b>${h ? `<small>${esc(h)}</small>` : ''}</span></label>`).join('')}</div>`;
  const field = (label, id, attrs = '', val = '', unit = '', hint = '') => `<label class="field" for="${id}"><span>${label}</span><span class="box"><input id="${id}" name="${id}" ${attrs} value="${esc(val)}" autocomplete="off">${unit ? `<i>${T(unit)}</i>` : ''}</span>${hint ? `<small>${hint}</small>` : ''}</label>`;
  const num = 'type="text" inputmode="decimal"';
  /* Accepts both 72,5 and 72.5 */
  const read = v => { const x = String(v ?? '').trim().replace(/\s/g, '').replace(',', '.'); return x === '' ? null : /^\d*\.?\d+$|^\d+\.$/.test(x) ? parseFloat(x) : NaN; };
  function invalid(id, msg) {
    const el = document.getElementById(id), box = el.closest('.field') || el.closest('fieldset') || el.parentNode;
    box.querySelector('.err')?.remove();
    box.insertAdjacentHTML('beforeend', `<em class="err" id="${id}-err">${esc(msg)}</em>`);
    el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', id + '-err'); el.focus();
    box.addEventListener('input', () => { box.querySelector('.err')?.remove(); el.removeAttribute('aria-invalid'); }, { once: true });
    return false;
  }
  /* Saves a text file: through Claude's own save dialog in a preview, otherwise as a download */
  async function saveFile(name, text, type = 'text/plain') {
    const dl = window.claude?.use ? await window.claude.use('downloads') : null;
    if (dl) { try { await dl.save({ filename: name, data: text }); return true; } catch { toast(T('The file wasn’t saved.')); return false; } }
    if (window.claude?.use) { toast(T('Saving files isn’t available here.')); return false; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true;
  }
  return { saveFile, cap, inp, get backTo() { return backFn; }, loc: LOC, turn, slide, $, esc, calm, iso, day, today, shift, time, fmt, dayName, n0, n1, U, icon, sheet, close, toast, count, choices, field, num, read, invalid };
})();
var Act = {};      /* every button's data-act points at one of these */
var Views = {};
