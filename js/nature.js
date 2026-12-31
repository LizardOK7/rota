/* The landscapes: one still drawing for each colour theme, plus the waterline and the falling leaves. */
var Nature = (() => {
  const N = v => +v.toFixed(1);
  /* The same "random" every time, so a landscape never jumps around */
  const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p = (c, d, x = '') => `<path class="${c}" d="${d}" ${x}/>`;
  const pine = (x, y, h, w = .3) => `M${N(x)} ${N(y - h)}l${N(h * w * .55)} ${N(h * .36)}h${N(-h * w * .22)}l${N(h * w * .5)} ${N(h * .3)}h${N(-h * w * .22)}l${N(h * w * .5)} ${N(h * .34)}h${N(-h * w * 2.22)}l${N(h * w * .5)} ${N(-h * .34)}h${N(-h * w * .22)}l${N(h * w * .5)} ${N(-h * .3)}h${N(-h * w * .22)}z`;
  const row = (r, n, x0, x1, y, h, jit, w) => Array.from({ length: n }, (_, i) => pine(x0 + (x1 - x0) * (i + r() * .6) / n, y(x0 + (x1 - x0) * i / n) + r() * 4, h * (1 - jit + r() * jit * 1.6), w)).join('');
  const dots = (r, n, f, c, size = 1.6) => Array.from({ length: n }, () => { const [x, y] = f(); return `<circle class="${c}" cx="${N(x)}" cy="${N(y)}" r="${N(size * (.7 + r() * .7))}"/>`; }).join('');
  const crown = (r, x, y, s) => Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.28; return `<circle cx="${N(x + Math.cos(a) * s * .55)}" cy="${N(y + Math.sin(a) * s * .42)}" r="${N(s * (.42 + r() * .14))}"/>`; }).join('') + `<circle cx="${x}" cy="${y}" r="${N(s * .6)}"/>`;
  const leafy = (x, y, h, tilt) => { const u = Math.sin(tilt) * h, v = -Math.cos(tilt) * h, nx = Math.cos(tilt) * h * .24, ny = Math.sin(tilt) * h * .24; return `M${N(x)} ${N(y)}C${N(x + u * .3 + nx)} ${N(y + v * .3 + ny)} ${N(x + u * .75 + nx)} ${N(y + v * .75 + ny)} ${N(x + u)} ${N(y + v)}C${N(x + u * .75 - nx)} ${N(y + v * .75 - ny)} ${N(x + u * .3 - nx)} ${N(y + v * .3 - ny)} ${N(x)} ${N(y)}z`; };

  const LAND = {
    /* Farmland: furrows running to a tree line, beet tops in front */
    beetroot() {
      const r = dice(11); let f = ''; for (let i = -9; i <= 9; i++) f += `M${200 + i * 7} 128Q${200 + i * 26} 170 ${200 + i * 74} 262`;
      const tops = [[22, 246, 1], [66, 254, .8], [338, 252, .85], [382, 244, 1.05]].map(([x, y, s]) => [-.75, -.4, -.05, .3, .68].map(t => leafy(x, y, 46 * s * (1 - Math.abs(t) * .22), t)).join('')).join('');
      return p('l1', 'M0 118C60 88 120 92 190 108s140-22 210-6V260H0z') + p('l2', row(r, 11, 4, 130, () => 124, 26, .4) + row(r, 9, 288, 398, () => 120, 30, .4)) + p('l2', 'M0 126C90 112 310 114 400 124V260H0z') + p('line', f) + p('l4', tops);
    },
    /* A pine forest floor with blueberry bushes */
    blueberry() {
      const r = dice(23), trunks = [18, 58, 92, 318, 352, 388].map((x, i) => `M${x} 0l${3 + i % 3} 262h${-12 - i % 3 * 2}L${x - 5} 0z`).join('');
      const bush = (x, y, s) => p('l3', [-1, -.6, -.2, .2, .6, 1].map((t, i) => leafy(x + t * 16 * s, y, (34 - Math.abs(t) * 6) * s, t * .8 + (i % 2 ? .12 : -.12))).join('')) + dots(r, 7, () => [x + (r() - .5) * 46 * s, y - 8 * s - r() * 22 * s], 'berry', 4 * s);
      return p('l1', row(r, 20, -6, 410, () => 150, 62, .45, .26)) + p('l1', 'M0 146h400v116H0z') + p('l2', trunks) + p('l2', 'M0 196C80 178 150 186 220 194s120-8 180-2V262H0z') + bush(40, 226, 1.1) + bush(112, 238, .8) + bush(300, 236, .85) + bush(366, 224, 1.15);
    },
    /* Steep mountains, still water and a cabin with a light on */
    fjord() {
      const lines = [[60, 190, 70], [250, 186, 90], [150, 206, 60], [300, 214, 74], [40, 226, 90], [210, 232, 60]].map(([x, y, w]) => `M${x} ${y}h${w}`).join('');
      return p('l1', 'M-10 150L52 58l26 36 40-62 44 72 30-34 48 52 50-88 42 62 30-40 60 94v10H-10z') + p('snow', 'M52 58l-15 22 10-4 6 7 7-6 8 3zM118 32l-18 28 11-5 7 8 8-8 11 6zM290 34l-20 35 13-7 8 9 8-9 14 8zM362 56l-13 18 9-3 6 6 7-5 6 2z') + p('l2', 'M-10 164c50-34 96-36 132-18s56 14 86 14 60-30 104-32 70 20 98 26v20H-10z') + p('l3', 'M-10 170h420v92H-10z') + p('glint', lines)
        + '<g><path class="l1" d="M316 170v-15h24v15z"/><path class="l2" d="M312 156l16-12 16 12z"/><path class="lamp" d="M325 160h6v6h-6z"/><path class="line" d="M300 172h52M306 172v7M320 172v7M334 172v7"/></g>';
    },
    /* Deep spruce forest, row behind row */
    spruce() {
      const r = dice(37);
      return p('l1', row(r, 17, -6, 408, x => 128 + Math.sin(x / 60) * 8, 62, .4, .27) + 'M0 122h400v140H0z') + p('mist', 'M0 128c80-10 140 6 210 0s130-8 190 0v22c-70 8-130-4-200 2s-140 2-200-4z') + p('l2', row(r, 13, -10, 412, x => 176 + Math.cos(x / 70) * 8, 84, .4, .28) + 'M0 168h400v94H0z') + p('l3', row(r, 4, -14, 96, () => 246, 112, .3, .3) + row(r, 4, 304, 420, () => 246, 118, .3, .3) + 'M0 236c60-8 130-4 200 0s140-4 200-2v30H0z');
    },
    /* Rowan trees heavy with berries on soft hills */
    rowan() {
      const r = dice(41), tree = (x, y, s) => `<path class="l3" d="M${x - 2.5 * s} ${y + 42 * s}l${1.5 * s} ${-44 * s}h${2 * s}l${1.5 * s} ${44 * s}z"/><g class="l3">${crown(r, x, y - 8 * s, 30 * s)}</g>` + Array.from({ length: 6 }, () => { const cx = x + (r() - .5) * 40 * s, cy = y - 8 * s + (r() - .5) * 28 * s; return dots(r, 5, () => [cx + (r() - .5) * 8 * s, cy + (r() - .5) * 6 * s], 'berry', 2.1 * s); }).join('');
      return p('l1', 'M0 134C70 96 130 104 196 122s130-28 204-6V262H0z') + p('l2', 'M0 164c80-30 160-22 230-8s120 0 170-10v116H0z') + tree(40, 116, 1.2) + tree(108, 136, .62) + tree(300, 128, .72) + tree(362, 110, 1.3) + p('l3', 'M0 214c90-18 180-10 260-4s100 0 140-6v58H0z');
    },
    /* Coffee highlands: terraces, a low sun and glossy leaves */
    espresso() {
      let t = ''; for (let i = 0; i < 6; i++) t += `M${6 + i * 6} ${176 + i * 13}q${70 - i * 4} ${-34 + i * 3} ${150 - i * 6} ${-4 + i * 2}M${394 - i * 6} ${170 + i * 14}q${-66 + i * 4} ${-34 + i * 3} ${-146 + i * 6} ${-2 + i * 2}`;
      const branch = (x, y, d) => p('l4', [0, 1, 2, 3].map(i => leafy(x + d * i * 15, y - i * 9, 34 - i * 4, d * (.35 + i * .16)) + leafy(x + d * i * 15, y - i * 9, 30 - i * 4, d * (1.75 + i * .06))).join('')) + [0, 1, 2].map(i => `<circle class="berry" cx="${x + d * (8 + i * 15)}" cy="${y - 2 - i * 9}" r="4"/><circle class="berry" cx="${x + d * (14 + i * 15)}" cy="${y + 2 - i * 9}" r="3.4"/>`).join('');
      return '<circle class="disc" cx="200" cy="112" r="38"/>' + p('l1', 'M0 142C40 96 74 70 108 92s54 50 92 30 66-66 104-54 62 48 96 58V262H0z') + p('l2', 'M0 166c60-26 120-26 180-2s150 8 220-14v112H0z') + p('line', t) + branch(8, 252, 1) + branch(392, 250, -1);
    },
    /* A moonlit coast with sea stacks */
    liquorice() {
      const r = dice(59);
      return dots(r, 26, () => [r() * 400, r() * 120], 'star', 1.1) + '<g><circle class="disc" cx="286" cy="78" r="30"/><circle class="l1" cx="276" cy="70" r="5"/><circle class="l1" cx="296" cy="86" r="7"/><circle class="l1" cx="290" cy="64" r="3"/></g>' + p('l1', 'M0 168l20-40 16 6 12-34 20 8 8 24 18 4 14 32zM318 168l10-30 14-4 8-28 16 2 10 34 12 2 12 24z') + p('l2', 'M0 166h400v96H0z') + p('glint', 'M262 174h48M270 182h34M254 191h62M272 200h30M258 210h56M276 220h22') + p('l3', 'M-6 262v-34l18-20 20 4 14-16 22 6 16 24 22 4 14 32zM282 262l16-26 24-2 14-26 24-4 16 20 30 6v32z');
    },
    /* A summer meadow of elderflower heads and grass */
    elderflower() {
      const r = dice(71); let g = ''; for (let i = 0; i < 90; i++) { const x = i * 4.6 + r() * 3, h = 20 + r() * 42, b = (r() - .5) * 16; g += `M${N(x)} 262q${N(b * .3)} ${N(-h * .6)} ${N(b)} ${N(-h)}`; }
      const head = (x, y, s, h) => { const s1 = `M${x} 262Q${x + 4 * s} ${y + h * .4} ${x} ${y + 14 * s}`, arms = [-1, -.5, 0, .5, 1].map(t => `M${x} ${y + 14 * s}Q${x + t * 10 * s} ${y + 4 * s} ${x + t * 24 * s} ${y + Math.abs(t) * 5 * s}`).join(''); return p('stem', s1 + arms) + dots(r, Math.round(34 * s), () => { const t = r() * 2 - 1; return [x + t * 27 * s, y + Math.abs(t) * 5 * s - r() * 7 * s]; }, 'bloom', 2.6 * s); };
      const fly = (x, y, s) => `<path class="berry" transform="translate(${x} ${y}) scale(${s})" d="M0 0C-3-8-12-9-11-2s7 6 11 2c4 4 12 5 11-2S3-8 0 0z"/>`;
      return p('l1', 'M0 146C90 112 170 128 240 134s110-16 160-8V262H0z') + p('l2', 'M0 178c90-22 190-14 260-8s100-4 140-8v100H0z') + p('blade', g) + head(30, 116, 1, 120) + head(74, 136, .62, 100) + head(328, 132, .72, 100) + head(372, 108, 1.1, 130) + fly(116, 122, .8) + fly(282, 114, 1);
    }
  };
  const cache = {};
  function scene(skin, small) {
    const k = LAND[skin] ? skin : LAND[document.documentElement.dataset.skin] ? document.documentElement.dataset.skin : 'beetroot';
    cache[k] = cache[k] || LAND[k]();
    const h = new Date().getHours(), night = !small && k !== 'liquorice' && (h < 6 || h >= 21), r = dice(83);
    return `<div class="scene" aria-hidden="true"${small ? '' : ' data-live'}>${night ? `<svg class="sky" viewBox="0 0 400 240">${dots(r, 24, () => [r() * 400, r() * 230], 'star', 1.1)}</svg>` : ''}<svg class="land" viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice">${cache[k]}</svg></div>`;
  }
  /* Swaps the drawing in place when the theme changes */
  const repaint = () => document.querySelectorAll('.scene[data-live]').forEach(e => { const d = document.createElement('div'); d.innerHTML = scene(); e.replaceWith(d.firstChild); });

  const shore = () => '<svg class="shore" viewBox="0 0 400 22" preserveAspectRatio="none" aria-hidden="true"><path class="s1" d="M0 11q25-11 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0V24H0z"/><path class="s2" d="M0 16q34-10 67 0t67 0 67 0 67 0 67 0 67 0V24H0z"/></svg>';
  /* How full the day is, as a level in the middle of the dial */
  const pond = (level, old) => `<clipPath id="pondclip"><circle cx="180" cy="180" r="90"/></clipPath><g clip-path="url(#pondclip)"><path class="pond" d="M80 0q25-7 50 0t50 0 50 0 50 0V220H80z" style="transform:translateY(${N(274 - old * 1.88)}px)" data-pond="${N(274 - level * 1.88)}"/></g>`;

  /* A few leaves, kept for the moments that deserve them */
  function leaves(n = 10) {
    if (UI.calm()) return; const box = document.createElement('div'); box.className = 'leaves'; box.setAttribute('aria-hidden', 'true'); const C = ['--p', '--c', '--f', '--act'];
    box.innerHTML = Array.from({ length: n }, (_, i) => `<svg viewBox="0 0 24 24" style="left:${(i * 61 + 7) % 94}%;color:var(${C[i % 4]});width:${16 + i % 3 * 6}px"><path d="M4 20C3 9 10 3 21 3c0 11-5 18-17 17z" fill="currentColor"/></svg>`).join(''); document.body.append(box);
    [...box.children].forEach((l, i) => { const s = i % 2 ? 1 : -1; l.animate([{ transform: `translate(0,-50px) rotate(${i * 40}deg)`, opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translate(${s * 46}px,${innerHeight * .8}px) rotate(${i * 40 + s * 150}deg)`, opacity: 0 }], { duration: 2200 + i % 4 * 300, delay: i * 70, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' }); });
    setTimeout(() => box.remove(), 4200);
  }
  return { scene, repaint, shore, pond, leaves, skins: Object.keys(LAND) };
})();
