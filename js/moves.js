/* The exercise library, ready to use in the chosen language. */
var Moves = (() => {
  const sv = LANG === 'sv', by = {};
  const list = MOVES.list.map(([id, path, type, lo, hi, equip, muscles, load, needs, en, s, how, howS, wrong, props, poses]) => by[id] = { id, path, type: type[0], side: type[1] === 's', lo, hi, equip, muscles, load, needs, name: sv ? s : en, how: sv ? howS : how, wrong: wrong[sv ? 1 : 0], props: props.replace('loop', ''), loop: props.includes('loop'), poses, hay: (en + ' ' + s).toLowerCase() });
  const paths = MOVES.paths.map(([id, en, s]) => ({ id, name: sv ? s : en, list: list.filter(m => m.path === id) }));
  const path = id => paths.find(p => p.id === id); paths.forEach(p => p.list.forEach((m, i) => m.level = i));
  return { list, paths, path, get: id => by[id] };
})();
