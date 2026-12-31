/* The training figure. Each exercise is stored as a few poses, and the limbs are worked out in between. */
var Figure = (() => {
  const TORSO = 42, ARM = 22, LEG = 29, R = Math.PI / 180, F = v => v.toFixed(1), dir = a => [Math.cos(a * R), -Math.sin(a * R)];
  const cache = {};
  function limb(s, kind) {
    if (!s) return null; if (s.includes('/')) { const [a, b] = s.split('/').map(Number); return { a, b }; }
    const [x, y, k, toe] = s.split(',').map(Number); return { x, y, k: k || (kind === 'arm' ? 1 : -1), toe: Number.isFinite(toe) ? toe : null };
  }
  function pose(s) {
    const [b, a1, f1, a2, f2] = s.trim().split(';'), t = b[0], v = b.slice(1).split(',').map(Number); let hip, ang, bend = 0, foot = null, arms = [a1, a2], legs = [f1, f2];
    if (t === 'H') { hip = [v[0], v[1]]; ang = v[2]; bend = v[3] || 0; }
    if (t === 'S') { ang = v[2]; const d = dir(ang); hip = [v[0] - TORSO * d[0], v[1] - TORSO * d[1]]; }
    if (t === 'L') { ang = v[2]; const d = dir(ang); hip = [v[0] + LEG * 2 * d[0], v[1] + LEG * 2 * d[1]]; foot = { x: v[0], y: v[1], k: v[3] || -1, toe: v[4] === undefined ? null : v[4] }; legs = [null, f2 || f1]; }
    /* Lines carry their own leg, so what follows is: hand, second hand, second leg */
    if (t === 'L') { arms = [a1, f1 || a2]; legs = [null, f2 || (f1 ? a2 : null)]; if (!f1 && a2) { arms = [a1, a2]; legs = [null, f2]; } }
    return { hip, ang, bend, arms: arms.map(x => limb(x, 'arm')), legs: [foot || limb(legs[0], 'leg'), limb(legs[1], 'leg')] };
  }
  /* Two bones from a root to a target */
  function reach(root, L, len) {
    if (L.a !== undefined) { const d = dir(L.a), e = dir(L.b), m = [root[0] + len * d[0], root[1] + len * d[1]]; return [root, m, [m[0] + len * e[0], m[1] + len * e[1]], e]; }
    let dx = L.x - root[0], dy = L.y - root[1], d = Math.hypot(dx, dy) || 1; const max = len * 2 - .05, c = Math.min(d, max); dx /= d; dy /= d; const end = [root[0] + dx * c, root[1] + dy * c], h = Math.sqrt(Math.max(0, len * len - c * c / 4)), m = [root[0] + dx * c / 2 - dy * h * L.k, root[1] + dy * c / 2 + dx * h * L.k];
    return [root, m, end, [(end[0] - m[0]) / len, (end[1] - m[1]) / len]];
  }
  const solve = p => {
    const d = dir(p.ang), sh = [p.hip[0] + TORSO * d[0], p.hip[1] + TORSO * d[1]], arms = p.arms.map(a => a && reach(sh, a, ARM).slice(0, 3)), legs = p.legs.map(l => { if (!l) return null; const r = reach(p.hip, l, LEG), e = r[3]; const t = l.a !== undefined ? [e[0] * 7, e[1] * 7] : l.toe !== null ? [9 * dir(l.toe)[0], 9 * dir(l.toe)[1]] : l.k < 0 ? [e[1] * 9, -e[0] * 9] : [-e[1] * 9, e[0] * 9]; return [...r.slice(0, 3), [r[2][0] + t[0], r[2][1] + t[1]]]; });
    return { hip: p.hip, sh, head: [sh[0] + d[0] * 15, sh[1] + d[1] * 15], mid: [(p.hip[0] + sh[0]) / 2 + d[1] * p.bend, (p.hip[1] + sh[1]) / 2 - d[0] * p.bend], bend: p.bend, arms, legs };
  };
  const P = a => a.map((x, i) => (i ? 'L' : 'M') + F(x[0]) + ' ' + F(x[1])).join('');
  const body = p => { const s = solve(p), l = (a, c) => a ? `<path class="${c}" d="${P(a)}"/>` : '';
    return l(s.arms[1], 'far') + l(s.legs[1], 'far') + l(s.legs[0], 'near') + `<path class="torso" d="M${F(s.hip[0])} ${F(s.hip[1])}Q${F(s.mid[0] + (s.mid[0] - (s.hip[0] + s.sh[0]) / 2))} ${F(s.mid[1] + (s.mid[1] - (s.hip[1] + s.sh[1]) / 2))} ${F(s.sh[0])} ${F(s.sh[1])}"/><circle class="head" cx="${F(s.head[0])}" cy="${F(s.head[1])}" r="9.500"/>` + l(s.arms[0], 'near arm'); };
  function props(m, p) {
    let o = ''; m.props.split('|').forEach(q => { const [k, r = ''] = q.trim().split(' '), v = r.split(','), n = v.map(Number);
      if (k === 'wall') o += `<path class="solid-p" d="M${n[0]} -50h${n[0] > 100 ? 80 : -80}v180h${n[0] > 100 ? -80 : 80}z"/>`;
      if (k === 'post') o += `<path class="solid-p" d="M${n[0]} -30h7v160h-7z"/>`;
      if (k === 'box') o += `<path class="solid-p" d="M${n[0]} ${n[1]}h${n[2]}v${130 - n[1]}h-${n[2]}z"/>`;
      if (k === 'bar') o += v.includes('long') ? `<path class="bar-p" d="M${n[0] - 48} ${n[1]}h96"/>` : '';
      if (k === 'dipbar') { o += `<path class="bar-p" d="M${n[0] - 30} ${n[1]}h60M${n[0] - 24} ${n[1]}V130M${n[0] + 24} ${n[1]}V130"/>`; }
      if (k === 'block') o += `<path class="solid-p" d="M${n[0] - 9} ${n[1]}h18v${130 - n[1]}h-18z"/>`;
      if (k === 'bag') { const h = solve(p).arms[0][2]; o += `<rect class="solid-p" x="${F(h[0] - 12)}" y="${F(h[1])}" width="24" height="22" rx="7"/>`; }
      if (v.includes('pack')) { const s = solve(p); o += `<circle class="solid-p" cx="${F(s.mid[0] - 13)}" cy="${F(s.mid[1] - 4)}" r="13"/>`; } });
    return o;
  }
  /* The bar seen from its end, drawn over the hands */
  const front = m => m.props.split('|').map(q => { const [k, r = ''] = q.trim().split(' '), v = r.split(','); return k === 'bar' && !v.includes('long') ? `<circle class="ring-p" cx="${v[0]}" cy="${v[1]}" r="4.5"/>` : ''; }).join('');
  const poses = m => cache[m.id] = cache[m.id] || m.poses.split('>').map(pose);
  const lerp = (a, b, t) => a + (b - a) * t;
  /* If a limb is given as angles in one pose and as a point in the next, both are treated as points */
  const point = (p, l, arm) => { if (l.a === undefined) return l; const s = solve({ ...p, arms: arm ? [l, null] : [null, null], legs: arm ? [null, null] : [l, null] }), e = (arm ? s.arms : s.legs)[0]; const r = e[0], m = e[1], n = e[2], c = (n[0] - r[0]) * (m[1] - r[1]) - (n[1] - r[1]) * (m[0] - r[0]); return { x: n[0], y: n[1], k: c >= 0 ? 1 : -1, toe: arm ? null : -Math.atan2(n[1] - m[1], n[0] - m[0]) / R }; };
  function mix(p, q, t) {
    const L = (a, b, arm) => { if (!a || !b) return a || b; if (a.a !== undefined && b.a !== undefined) return { a: lerp(a.a, b.a, t), b: lerp(a.b, b.b, t) }; a = point(p, a, arm); b = point(q, b, arm); return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), k: t < .5 ? a.k : b.k, toe: a.toe !== null && b.toe !== null ? lerp(a.toe, b.toe, t) : t < .5 ? a.toe : b.toe }; };
    return { hip: [lerp(p.hip[0], q.hip[0], t), lerp(p.hip[1], q.hip[1], t)], ang: lerp(p.ang, q.ang, t), bend: lerp(p.bend, q.bend, t), arms: [0, 1].map(i => L(p.arms[i], q.arms[i], true)), legs: [0, 1].map(i => L(p.legs[i], q.legs[i], false)) };
  }
  /* Frames the whole movement, so every figure fills its picture */
  const frames = {};
  function view(m) {
    if (frames[m.id]) return frames[m.id]; let x0 = 1e3, x1 = -1e3, y0 = 1e3, y1 = -1e3; const see = (x, y, r = 8) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
    poses(m).forEach(p => { const s = solve(p); see(s.head[0], s.head[1], 12); see(...s.hip, 10); [...s.arms, ...s.legs].forEach(l => l && l.forEach(q => see(q[0], q[1], 6))); });
    m.props.split('|').forEach(q => { const [k, r = ''] = q.trim().split(' '), n = r.split(',').map(Number); if (k === 'box' || k === 'block') { see(n[0], n[1], 6); see(n[0] + (n[2] || 9), n[1], 6); } if (k === 'bar' || k === 'dipbar') { see(n[0] - 26, n[1], 4); see(n[0] + 26, n[1], 4); } if (k === 'wall') see(n[0] + (n[0] > 100 ? 18 : -18), 100, 4); if (k === 'post') see(n[0] + 4, 60, 8); });
    if (y1 > 100) y1 = 140; const side = Math.max(x1 - x0, y1 - y0, 122) + 8, cx = (x0 + x1) / 2; return frames[m.id] = `${F(cx - side / 2)} ${F(y1 - side + (y1 < 140 ? (side - (y1 - y0)) / 2 : 3))} ${F(side)} ${F(side)}`;
  }
  const floor = '<path class="floor-p" d="M-40 134h280"/>';
  /* A still picture: the working position, with a trace of where it starts */
  const still = (m, ghost) => { const a = poses(m), k = m.loop ? 1 : a.length - 1, show = m.type === 'h' && a.length > 1 && !m.loop ? a.length - 1 : k; return `<svg class="fig" viewBox="${view(m)}" aria-hidden="true">${floor}${props(m, a[show])}${ghost && a.length > 1 ? `<g class="ghost-p">${body(a[0])}</g>` : ''}${body(a[show])}${front(m)}</svg>`; };
  const live = (m, cls = '') => `<svg class="fig live ${cls}" viewBox="${view(m)}" role="img" aria-label="${UI.esc(m.name)}" data-fig="${m.id}">${floor}${props(m, poses(m)[0])}<g>${body(poses(m)[0])}</g>${front(m)}</svg>`;
  /* One clock drives every moving figure that is on screen */
  let on = false, paused = false;
  const ease = x => x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
  function frame(now) {
    const L = document.querySelectorAll('.fig.live'); if (!L.length) { on = false; return; }
    if (!paused && !document.hidden) L.forEach(s => {
      const m = Moves.get(s.dataset.fig), a = poses(m), g = s.querySelector('g'); let p;
      if (a.length === 1) { const b = Math.sin(now / 900) * .7; p = { ...a[0], ang: a[0].ang + b * .4 }; }
      else if (m.loop) { const n = a.length - 1, x = now / 700 % n, i = Math.floor(x); p = mix(a[i], a[i + 1], x - i); }
      else { const n = a.length - 1, seg = m.path === 'mob' ? m.id === 'march' ? 420 : 1700 : 1150, hold = m.path === 'mob' && m.id !== 'march' ? 500 : m.id === 'march' ? 0 : 420, one = n * seg + hold, x = now % (one * 2), back = x >= one, y = Math.max(0, (back ? x - one : x) - hold), i = Math.min(n - 1, Math.floor(y / seg)), t = ease(Math.min(1, y / seg - i)); p = back ? mix(a[n - i], a[n - i - 1], t) : mix(a[i], a[i + 1], t); }
      g.innerHTML = body(p); if (m.props.includes('bag') || m.props.includes('pack')) { const b = s.querySelector('.solid-p'); b.outerHTML = props(m, p).match(/<(rect|circle) class="solid-p"[^>]*>/)[0]; }
    });
    requestAnimationFrame(frame);
  }
  function play() { if (UI.calm()) { document.querySelectorAll('.fig.live').forEach(s => { const m = Moves.get(s.dataset.fig); s.outerHTML = still(m, true); }); return; } if (!on) { on = true; requestAnimationFrame(frame); } }
  return { still, live, play, set paused(v) { paused = v; }, solve, poses };
})();
