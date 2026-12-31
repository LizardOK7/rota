/* Language. English text is the key, and js/sv.js holds the Swedish for each one. */
var LANG = (() => { const get = k => { try { return JSON.parse(localStorage.getItem('rota.' + k)); } catch { return null; } }; const l = get('lang'); if (l) return l;
  /* First visit: follow the device, then remember it. People who already used the app in English stay there. */
  const first = (get('look') || get('startedAt') ? 'en' : /^sv/i.test(navigator.language) ? 'sv' : 'en'); try { localStorage.setItem('rota.lang', JSON.stringify(first)); } catch {} return first; })();
var LOC = LANG === 'sv' ? 'sv-SE' : 'en-GB';
document.documentElement.lang = LANG;
function T(key, ...a) {
  const s = LANG === 'sv' ? SV[key] ?? (T.missing.add(key), key) : key;
  return a.length ? s.replace(/\{(\d)\}/g, (_, i) => a[i] ?? '') : s;
}
T.missing = new Set();
/* For text the person saved from a suggestion: translated if we know it, untouched if it's theirs */
T.known = k => LANG === 'sv' && SV[k] || k;
/* Portion names from the USDA list, translated piece by piece */
T.unit = l => LANG !== 'sv' || SV[l] ? T(l) : l.split(', ').map(p => SV_UNIT[p] || p.split(' ').map(w => SV_UNIT[w] || w).join(' ')).join(', ');
