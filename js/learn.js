/* Learn: hormones and myths with evidence labels and sources, plus everyday food tips. */
var Learn = (() => {
  const { $, esc, icon } = UI, sv = LANG === 'sv' ? 1 : 0, L = LIBRARY, x = a => a[sv]; let tab = 'horm', here = null;
  const src = k => k ? `<a class="src" href="${L.src[k][1]}" target="_blank" rel="noopener noreferrer">${esc(L.src[k][0])}</a>` : '';
  function topic(id, back) {
    const t = L.topics.find(y => y.id === id); here = back;
    UI.sheet(x(t.name), `<p class="intro">${x(t.what)}</p><h3>${T('What makes a difference')}</h3><ul class="facts">${t.help.map(([e, a, s]) => `<li>${Extras.badge(e)}<p>${x(a)}</p>${src(s)}</li>`).join('')}</ul><h3>${T('Myths')}</h3><ul class="facts myths">${t.myth.map(([e, m, a, s]) => `<li><p class="claim">${sv ? '”' : '“'}${x(m)}”</p><span class="ev ev-${e === 'w' ? 'w' : 's'}">${{ s: T('Strong evidence against this'), m: T('Moderate evidence against this'), w: T('Weak evidence for this') }[e]}</span><p>${x(a)}</p>${src(s)}</li>`).join('')}</ul><div class="care doc"><h3>${T('When to see a doctor')}</h3><p>${x(t.doc)}</p>${src(t.docsrc)}</div><p class="note">${T('This is general information and can’t tell you what’s wrong. Don’t start or stop hormones or medicine without a doctor.')}</p>`, null, back);
  }
  const horm = () => `<p class="lead lmax">${T('What each hormone does, what you can affect, and what only sounds good. Every claim shows how strong the evidence is.')}</p><div class="hgrid">${L.topics.map(t => `<button class="row" data-act="topic" data-v="${t.id}">${icon(t.icon === 'sun' ? 'lunch' : t.icon, 'cat')}<span><b>${x(t.name)}</b><small>${x(t.sub)}</small></span>${icon('right')}</button>`).join('')}</div>
    <details class="lmax"><summary>${T('What the labels mean')}</summary><ul class="facts">${[['s', T('Several good studies or a major guideline agree. It’s unlikely to change.')], ['m', T('Good signs, but the studies are few, short or partly disagree.')], ['w', T('Small or uncertain studies. Don’t spend much money or hope on it.')]].map(([k, t]) => `<li>${Extras.badge(k)}<p>${t}</p></li>`).join('')}</ul></details>`;
  /* A few tips name foods. Those are put together from what this person eats. */
  function fit([a, b, s]) {
    const p = Store.get('profile') || {}, ok = (fl, n) => Foods.allows(p, fl, n), and = l => l.join(', ').replace(/, ([^,]*)$/, ` ${T('and')} $1`);
    if (a[0] === 'Cheap protein exists') { const l = [['ev', T('eggs')], ['mv', T('cottage cheese')], ['f', T('tinned fish')], ['', T('lentils')], ['', T('beans')], ['s', T('tofu')], ['M', T('frozen chicken')]].filter(([f, n]) => ok(f, n)).map(x => x[1]); return [x(a), T('{0} usually give the most for the money.', and(l).replace(/^./, c => c.toUpperCase())), s]; }
    if (a[0] === 'Make fibre the easy choice' && !(ok('g') && ok('M'))) return [x(a), T('Swap one thing at a time: {0}. Go slowly and drink enough, so your stomach keeps up.', and([...(ok('g') ? [T('rye bread'), T('oats')] : [T('brown rice'), T('quinoa')]), ok('M') ? T('beans in the mince') : T('more beans in the stew')])), s];
    if (a[0] === 'Don’t train hard on empty' && !ok('g')) return [x(a), T('If you feel weak, try a banana or a couple of rice cakes an hour before.'), s];
    return [x(a), x(b), s];
  }
  const tips = () => `<div class="tipcols">${L.tips.map(([h, l]) => `<section><h2>${x(h)}</h2>${l.map(fit).map(([a, b, s]) => `<div class="tipx"><h3>${a}</h3><p>${b}</p>${src(s)}</div>`).join('')}</section>`).join('')}</div>`;
  Views.learn = () => `<div class="page learn"><header class="page-top"><h1>${T('Learn')}</h1></header><div class="ftabs" data-slide="ltabs" role="group" aria-label="${T('Learn section')}">${[['horm', 'leaf', T('Hormones')], ['tips', 'food', T('Food tips')]].map(([v, i, l]) => `<button data-act="l-tab" data-v="${v}" aria-pressed="${v === tab}">${icon(i, v === tab ? 'go' : '')}<span>${l}</span></button>`).join('')}</div>${tab === 'horm' ? horm() : tips()}</div>`;
  /* For the search: a match in a title, a claim or a tip */
  const find = q => { const has = s => Foods.plain(s).includes(q); return [...L.topics.filter(t => [...t.name, x(t.sub), x(t.what), ...t.myth.map(m => x(m[1]))].some(has)).map(t => [x(t.name), t.icon === 'sun' ? 'lunch' : t.icon, x(t.sub), () => topic(t.id)]), ...L.tips.flatMap(([, l]) => l).filter(t => has(x(t[0])) || has(x(t[1]))).map(t => [x(t[0]), 'food', T('Food tip'), () => UI.sheet(x(t[0]), `<p>${fit(t)[1]}</p>${src(t[2])}`)])]; };
  Object.assign(Act, { topic: b => topic(b.dataset.v), 'l-tab': b => { tab = b.dataset.v; Main.draw(); } });
  return { find, topic };
})();
